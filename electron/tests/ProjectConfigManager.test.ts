import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { ProjectData } from '../../global/types/projectData';

const mocks = vi.hoisted(() => ({
	userDataDir: '',
}));

vi.mock('electron', () => ({
	app: {
		isPackaged: true,
		getPath: vi.fn(() => mocks.userDataDir),
	},
}));

import { ProjectConfigManager } from '../managers/ProjectConfigManager';
import { FileSystemService } from '../managers/FileSystemService';
import { EngineConfigManager } from '../managers/EngineConfigManager';

describe('ProjectConfigManager', () => {
	let tempRoot: string;
	let projectsRoot: string;
	let originalResourcesPath: PropertyDescriptor | undefined;
	let originalNodeEnv: string | undefined;
	let fsService: FileSystemService;
	let engineConfigManager: EngineConfigManager;
	let manager: ProjectConfigManager;

	const createValidProject = (name: string): ProjectData => {
		const pd: ProjectData = { name, path: projectsRoot };
		fsService.createDirectories(fsService.getProjectPath(pd), fsService.getRequiredProjectPaths());
		return pd;
	};

	beforeEach(() => {
		tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-proj-cfg-'));
		mocks.userDataDir = path.join(tempRoot, 'userData');
		projectsRoot = path.join(tempRoot, 'projects');
		fs.mkdirSync(mocks.userDataDir, { recursive: true });
		fs.mkdirSync(projectsRoot, { recursive: true });

		originalResourcesPath = Object.getOwnPropertyDescriptor(process, 'resourcesPath');
		originalNodeEnv = process.env.NODE_ENV;
		Object.defineProperty(process, 'resourcesPath', {
			value: path.join(tempRoot, 'resources'),
			configurable: true,
		});
		process.env.NODE_ENV = 'test';

		fsService = new FileSystemService();
		engineConfigManager = new EngineConfigManager(fsService);
		manager = new ProjectConfigManager(fsService, engineConfigManager);
	});

	afterEach(() => {
		if (originalResourcesPath) {
			Object.defineProperty(process, 'resourcesPath', originalResourcesPath);
		}
		process.env.NODE_ENV = originalNodeEnv;
		fs.rmSync(tempRoot, { recursive: true, force: true });
	});

	it('creates default projects.json and cleans up invalid entries on loadConfig', () => {
		expect(manager.loadConfig()).toEqual({ projects: [] });

		const valid = createValidProject('Alpha');
		const invalid: ProjectData = { name: 'Ghost', path: projectsRoot };
		const configFile = path.join(mocks.userDataDir, 'projects.json');
		fs.writeFileSync(configFile, JSON.stringify({ projects: [valid, invalid] }), 'utf-8');

		expect(manager.loadConfig()).toEqual({ projects: [valid] });
		expect(JSON.parse(fs.readFileSync(configFile, 'utf-8')).projects).toEqual([valid]);
	});

	it('validates, creates, opens, removes projects and persists language', () => {
		const pd: ProjectData = { name: 'Beta', path: projectsRoot };
		expect(manager.validateProjectPath(pd)).toBe(false);
		expect(manager.openProjectDirectory(pd)).toBe(false);

		expect(manager.createProjectDirectory(pd)).toBe(true);
		expect(manager.createProjectDirectory(pd)).toBe(false);
		expect(manager.validateProjectPath(pd)).toBe(true);
		expect(fs.existsSync(path.join(projectsRoot, 'Beta', '.engineConfig.json'))).toBe(true);

		const gamma = createValidProject('Gamma');
		expect(manager.openProjectDirectory(gamma)).toBe(true);
		expect(manager.loadConfig().projects.map((p) => p.name)).toEqual(['Beta', 'Gamma']);

		manager.removeProject(pd);
		expect(manager.loadConfig().projects.map((p) => p.name)).toEqual(['Gamma']);

		expect(manager.getLanguage()).toBeUndefined();
		manager.saveLanguage('en');
		expect(manager.getLanguage()).toBe('en');
	});

	it('resolves engine and shader source paths based on NODE_ENV', () => {
		process.env.NODE_ENV = 'development';
		expect(manager.getEngineSourcePath()).toBe(path.join(process.cwd(), 'engine', 'exe'));
		expect(manager.getShaderSourcePath()).toBe(path.join(process.cwd(), 'engine', 'shaders'));

		process.env.NODE_ENV = 'production';
		expect(manager.getEngineSourcePath()).toBe(path.join(tempRoot, 'resources', 'engine', 'exe'));
		expect(manager.getShaderSourcePath()).toBe(
			path.join(tempRoot, 'resources', 'engine', 'shaders')
		);
		expect(manager.getDefaultResourcesPath()).toBe(path.join(tempRoot, 'resources', 'default'));
	});

	it('prefers userData/engine/exe in packaged mode only when an active non-backup binary exists', () => {
		process.env.NODE_ENV = 'production';
		const bundledExeDir = path.join(tempRoot, 'resources', 'engine', 'exe');
		const userExeDir = path.join(mocks.userDataDir, 'engine', 'exe');
		fs.mkdirSync(userExeDir, { recursive: true });

		// Only dated backup file -> fall back to bundled resources
		fs.writeFileSync(
			path.join(userExeDir, 'MonsterMakerEngineLinux_2026-12-28_13-00-00'),
			'old-backup'
		);
		expect(manager.getEngineSourcePath()).toBe(bundledExeDir);

		// Active compiled binary present -> prefer userData/engine/exe
		fs.writeFileSync(path.join(userExeDir, 'MonsterMakerEngineLinux'), 'custom-compiled');
		expect(manager.getEngineSourcePath()).toBe(userExeDir);
	});

	it('copies default template recursively including nested and hidden folders on createProjectDirectory', () => {
		const defaultDir = path.join(tempRoot, 'resources', 'default');
		fs.mkdirSync(path.join(defaultDir, 'maps', 'data'), { recursive: true });
		fs.mkdirSync(path.join(defaultDir, 'ui', '.menu'), { recursive: true });
		fs.writeFileSync(path.join(defaultDir, 'maps', 'data', 'map.map'), 'map-bytes');
		fs.writeFileSync(path.join(defaultDir, 'ui', '.menu', 'menu_HTML.rmli'), '<rml/>');

		process.env.NODE_ENV = 'production';
		const pd: ProjectData = { name: 'TemplateGame', path: projectsRoot };
		expect(manager.createProjectDirectory(pd)).toBe(true);

		expect(
			fs.readFileSync(
				path.join(projectsRoot, 'TemplateGame', 'resources', 'maps', 'data', 'map.map'),
				'utf-8'
			)
		).toBe('map-bytes');
		expect(
			fs.readFileSync(
				path.join(projectsRoot, 'TemplateGame', 'resources', 'ui', '.menu', 'menu_HTML.rmli'),
				'utf-8'
			)
		).toBe('<rml/>');
	});

	it('skips dated backup executables in engine/exe when creating a new project', () => {
		const engineExeDir = path.join(tempRoot, 'resources', 'engine', 'exe');
		fs.mkdirSync(engineExeDir, { recursive: true });
		fs.writeFileSync(path.join(engineExeDir, 'MonsterMakerEngineLinux'), 'current-bin');
		fs.writeFileSync(
			path.join(engineExeDir, 'MonsterMakerEngineLinux_2026-12-28_13-00-00'),
			'backup-bin'
		);

		process.env.NODE_ENV = 'production';
		const pd: ProjectData = { name: 'CleanExeGame', path: projectsRoot };
		expect(manager.createProjectDirectory(pd)).toBe(true);

		expect(fs.existsSync(path.join(projectsRoot, 'CleanExeGame', 'MonsterMakerEngineLinux'))).toBe(
			true
		);
		expect(
			fs.existsSync(
				path.join(projectsRoot, 'CleanExeGame', 'MonsterMakerEngineLinux_2026-12-28_13-00-00')
			)
		).toBe(false);
	});

	it('honors MONSTER_MAKER_CONFIG_PATH env var to isolate projects.json', () => {
		const customConfig = path.join(tempRoot, 'isolated', 'projects.json');
		fs.mkdirSync(path.dirname(customConfig), { recursive: true });
		const prev = process.env.MONSTER_MAKER_CONFIG_PATH;
		process.env.MONSTER_MAKER_CONFIG_PATH = customConfig;

		try {
			const isolatedManager = new ProjectConfigManager(fsService, engineConfigManager);
			expect(isolatedManager.loadConfig()).toEqual({ projects: [] });
			expect(fs.existsSync(customConfig)).toBe(true);
		} finally {
			if (prev === undefined) {
				delete process.env.MONSTER_MAKER_CONFIG_PATH;
			} else {
				process.env.MONSTER_MAKER_CONFIG_PATH = prev;
			}
		}
	});

	it('tracks active project root safely and rejects invalid project names', () => {
		expect(manager.getAllowedProjectRoots()).toEqual([]);

		// Reject traversal project names
		expect(manager.createProjectDirectory({ name: '../evil', path: projectsRoot })).toBe(false);
		expect(manager.openProjectDirectory({ name: '../evil', path: projectsRoot })).toBe(false);
		expect(manager.getAllowedProjectRoots()).toEqual([]);

		// Creating or opening sets active project root
		const pd: ProjectData = { name: 'ActiveGame', path: projectsRoot };
		expect(manager.createProjectDirectory(pd)).toBe(true);
		expect(manager.getAllowedProjectRoots()).toEqual([path.join(projectsRoot, 'ActiveGame')]);

		// Clearing active project clears allowed roots
		manager.setActiveProject(null);
		expect(manager.getAllowedProjectRoots()).toEqual([]);

		// Opening re-sets active project root; removing clears it
		expect(manager.openProjectDirectory(pd)).toBe(true);
		expect(manager.getAllowedProjectRoots()).toEqual([path.join(projectsRoot, 'ActiveGame')]);
		manager.removeProject(pd);
		expect(manager.getAllowedProjectRoots()).toEqual([]);
	});
});
