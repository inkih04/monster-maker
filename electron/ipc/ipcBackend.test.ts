import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as zlib from 'node:zlib';
import type { BrowserWindow } from 'electron';
import type { ProjectData } from '../../global/types/projectData';
import type FolderNode from '../../global/types/folderNode';
import { DEFAULT_ENGINE_CONFIG, type GameConfig } from '../../global/types/engineConfig';
import type { TileSetConfig } from '../../global/types/tileSetConfig';

type IpcHandler = (...args: unknown[]) => unknown;

class MockChildProcess extends EventEmitter {
	public stdout = new EventEmitter();
	public stderr = new EventEmitter();
	public stdin: { write: ReturnType<typeof vi.fn> } | null = { write: vi.fn() };
	public killed = false;
	public kill = vi.fn(() => {
		this.killed = true;
		return true;
	});
}

class MockWatcher extends EventEmitter {
	public close = vi.fn();
}

const mocks = vi.hoisted(() => ({
	handlers: new Map<string, IpcHandler>(),
	userDataDir: '',
	showOpenDialog: vi.fn(),
	showSaveDialog: vi.fn(),
	spawn: vi.fn(),
	chokidarWatch: vi.fn(),
	jimpRead: vi.fn(),
}));

vi.mock('electron', () => ({
	app: {
		isPackaged: true,
		getPath: vi.fn(() => mocks.userDataDir),
	},
	ipcMain: {
		handle: vi.fn((channel: string, handler: IpcHandler) => {
			mocks.handlers.set(channel, handler);
		}),
	},
	dialog: {
		showOpenDialog: mocks.showOpenDialog,
		showSaveDialog: mocks.showSaveDialog,
	},
}));

vi.mock('chokidar', () => ({
	default: {
		watch: mocks.chokidarWatch,
	},
}));

vi.mock('child_process', () => ({
	spawn: mocks.spawn,
}));

vi.mock('jimp', () => ({
	Jimp: {
		read: mocks.jimpRead,
	},
}));

const REQUIRED_PROJECT_PATHS = [
	'resources',
	path.join('resources', 'ui'),
	path.join('resources', 'data'),
	path.join('resources', 'fonts'),
	path.join('resources', 'dialogues'),
	path.join('resources', '.locals'),
	path.join('resources', 'shaders'),
	path.join('resources', 'maps'),
	path.join('resources', 'maps', 'data'),
	path.join('resources', 'maps', 'tilesets'),
	path.join('resources', 'sprites'),
	path.join('resources', 'scripts'),
	path.join('resources', 'music'),
];

function createValidProject(baseDir: string, name: string): ProjectData {
	const projectDir = path.join(baseDir, name);
	for (const rel of REQUIRED_PROJECT_PATHS) {
		fs.mkdirSync(path.join(projectDir, rel), { recursive: true });
	}
	return { name, path: baseDir };
}

function invoke<T = unknown>(channel: string, ...args: unknown[]): Promise<T> {
	const handler = mocks.handlers.get(channel);
	if (!handler) {
		throw new Error(`IPC handler not registered for channel: ${channel}`);
	}
	return Promise.resolve(handler({}, ...args) as T);
}

describe('Electron Backend IPC Contract Tests (all 39 channels)', () => {
	let tempRoot: string;
	let projectsRoot: string;
	let mockSend: ReturnType<typeof vi.fn>;
	let mockWindow: BrowserWindow;
	let watcherInstances: MockWatcher[];
	let originalPlatform: PropertyDescriptor | undefined;
	let originalResourcesPath: PropertyDescriptor | undefined;
	let originalNodeEnv: string | undefined;

	beforeEach(async () => {
		tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-ipc-test-'));
		mocks.userDataDir = path.join(tempRoot, 'userData');
		projectsRoot = path.join(tempRoot, 'projects');
		fs.mkdirSync(mocks.userDataDir, { recursive: true });
		fs.mkdirSync(projectsRoot, { recursive: true });

		mocks.handlers.clear();
		mocks.showOpenDialog.mockReset();
		mocks.showSaveDialog.mockReset();
		mocks.spawn.mockReset();
		mocks.chokidarWatch.mockReset();
		mocks.jimpRead.mockReset();

		watcherInstances = [];
		mocks.chokidarWatch.mockImplementation(() => {
			const watcher = new MockWatcher();
			watcherInstances.push(watcher);
			return watcher;
		});

		mockSend = vi.fn();
		mockWindow = {
			webContents: { send: mockSend },
		} as unknown as BrowserWindow;

		originalPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
		originalResourcesPath = Object.getOwnPropertyDescriptor(process, 'resourcesPath');
		originalNodeEnv = process.env.NODE_ENV;

		Object.defineProperty(process, 'resourcesPath', {
			value: path.join(tempRoot, 'resources'),
			configurable: true,
		});
		process.env.NODE_ENV = 'test';

		vi.resetModules();
		const { setupIpcHandlers } = await import('./index');
		setupIpcHandlers(mockWindow);
	});

	afterEach(() => {
		if (originalPlatform) {
			Object.defineProperty(process, 'platform', originalPlatform);
		}
		if (originalResourcesPath) {
			Object.defineProperty(process, 'resourcesPath', originalResourcesPath);
		}
		process.env.NODE_ENV = originalNodeEnv;
		fs.rmSync(tempRoot, { recursive: true, force: true });
		vi.restoreAllMocks();
	});

	it('registers all 39 expected IPC channels', () => {
		const expectedChannels = [
			'config:getAll',
			'config:add',
			'config:open',
			'config:remove',
			'config:deleteFile',
			'config:deleteFolder',
			'config:toRelativePath',
			'config:pathUnion',
			'config:selectFile',
			'config:selectFolder',
			'config:getDirectoryStructure',
			'config:startWatching',
			'config:stopWatching',
			'validate-project-path',
			'config:getFilesInFolder',
			'config:startWatchingFiles',
			'config:stopWatchingFiles',
			'config:renameFile',
			'config:getFile',
			'config:saveFile',
			'config:copyExternalFile',
			'config:createFolder',
			'config:runEngine',
			'config:stopEngine',
			'config:compileEngine',
			'config:getEngineConfig',
			'config:updateShaders',
			'config:updateTags',
			'config:updateGameConfig',
			'config:splitTileset',
			'config:saveLocalFile',
			'config:compressAllMaps',
			'config:decompressAllMaps',
			'config:sendEngineCommand',
			'config:importLocalFile',
			'config:saveLanguage',
			'config:getLanguage',
			'export-map',
			'save-image',
		];

		expect(mocks.handlers.size).toBe(39);
		for (const channel of expectedChannels) {
			expect(mocks.handlers.has(channel)).toBe(true);
		}
	});

	describe('Project config & lifecycle', () => {
		it('initializes projects.json as empty array and returns valid projects while cleaning invalid ones', async () => {
			expect(await invoke<ProjectData[]>('config:getAll')).toEqual([]);

			const configPath = path.join(mocks.userDataDir, 'projects.json');
			expect(fs.existsSync(configPath)).toBe(true);

			const valid = createValidProject(projectsRoot, 'ValidGame');
			const invalid: ProjectData = { name: 'MissingGame', path: projectsRoot };
			fs.writeFileSync(configPath, JSON.stringify({ projects: [valid, invalid] }), 'utf-8');

			const projects = await invoke<ProjectData[]>('config:getAll');
			expect(projects).toEqual([valid]);

			const persisted = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
			expect(persisted.projects).toEqual([valid]);
		});

		it('creates a project directory with required folders, copies engine/shaders, ensures .engineConfig.json, assigns color, and rejects duplicates', async () => {
			const engineSrc = path.join(tempRoot, 'resources', 'engine', 'exe');
			const shaderSrc = path.join(tempRoot, 'resources', 'engine', 'shaders');
			fs.mkdirSync(engineSrc, { recursive: true });
			fs.mkdirSync(shaderSrc, { recursive: true });
			fs.writeFileSync(path.join(engineSrc, 'MonsterMakerEngineLinux'), 'bin');
			fs.writeFileSync(path.join(shaderSrc, 'default.frag'), 'shader');

			const pd: ProjectData = { name: 'NewGame', path: projectsRoot };
			const addRes = await invoke<{ success: boolean; error?: string }>('config:add', pd);
			expect(addRes).toEqual({ success: true });

			const projectDir = path.join(projectsRoot, 'NewGame');
			for (const rel of REQUIRED_PROJECT_PATHS) {
				expect(fs.existsSync(path.join(projectDir, rel))).toBe(true);
			}
			expect(fs.existsSync(path.join(projectDir, 'MonsterMakerEngineLinux'))).toBe(true);
			expect(fs.existsSync(path.join(projectDir, 'resources', 'shaders', 'default.frag'))).toBe(
				true
			);
			expect(fs.existsSync(path.join(projectDir, '.engineConfig.json'))).toBe(true);

			const saved = await invoke<ProjectData[]>('config:getAll');
			expect(saved).toHaveLength(1);
			expect(saved[0].name).toBe('NewGame');
			expect(saved[0].color).toMatch(/^#[0-9A-F]{6}$/i);

			const dupRes = await invoke<{ success: boolean; error?: string }>('config:add', pd);
			expect(dupRes).toEqual({
				success: false,
				error: 'File with that name already exists',
			});
		});

		it('opens a valid project, adds it to config, ensures .engineConfig.json, and rejects invalid project', async () => {
			const invalid: ProjectData = { name: 'Broken', path: projectsRoot };
			expect(await invoke('config:open', invalid)).toEqual({ success: false });

			const valid = createValidProject(projectsRoot, 'OpenMe');
			expect(await invoke('config:open', valid)).toEqual({ success: true });
			expect(fs.existsSync(path.join(projectsRoot, 'OpenMe', '.engineConfig.json'))).toBe(true);

			const all = await invoke<ProjectData[]>('config:getAll');
			expect(all.map((p) => p.name)).toContain('OpenMe');
		});

		it('removes a project by name and validates project paths', async () => {
			const valid = createValidProject(projectsRoot, 'Removable');
			expect(await invoke<boolean>('validate-project-path', valid)).toBe(true);
			expect(
				await invoke<boolean>('validate-project-path', { name: 'Nope', path: projectsRoot })
			).toBe(false);

			await invoke('config:open', valid);
			expect(await invoke('config:remove', valid)).toEqual({ success: true });
			expect(await invoke<ProjectData[]>('config:getAll')).toEqual([]);
		});

		it('saves and retrieves editor language', async () => {
			expect(await invoke('config:getLanguage')).toBeUndefined();
			expect(await invoke('config:saveLanguage', 'es')).toEqual({ success: true, error: '' });
			expect(await invoke('config:getLanguage')).toBe('es');
		});
	});

	describe('Engine config (.engineConfig.json)', () => {
		it('returns default config when missing and updates shaders, tags, and gameConfig without clobbering', async () => {
			const pd = createValidProject(projectsRoot, 'CfgGame');

			const initial = await invoke<{ success: boolean; config?: typeof DEFAULT_ENGINE_CONFIG }>(
				'config:getEngineConfig',
				pd
			);
			expect(initial).toEqual({ success: true, config: DEFAULT_ENGINE_CONFIG });

			const shaders = { default: 0, water: 1, bloom: 2 };
			expect(await invoke('config:updateShaders', pd, shaders)).toEqual({ success: true });

			const tags = { player: 'Player', npc: 'NPC' };
			expect(await invoke('config:updateTags', pd, tags)).toEqual({ success: true });

			const gameConfig: GameConfig = {
				...DEFAULT_ENGINE_CONFIG.gameConfig,
				gameName: 'Custom Monster Game',
				virtualWidth: 640,
			};
			expect(await invoke('config:updateGameConfig', pd, gameConfig)).toEqual({ success: true });

			const updated = await invoke<{ success: boolean; config?: typeof DEFAULT_ENGINE_CONFIG }>(
				'config:getEngineConfig',
				pd
			);
			expect(updated).toEqual({
				success: true,
				config: { shaders, tags, gameConfig },
			});
		});
	});

	describe('Engine process lifecycle', () => {
		it('handles missing dir, missing executable, and unsupported platform', async () => {
			const missingPd: ProjectData = { name: 'DoesNotExist', path: projectsRoot };
			expect(await invoke('config:runEngine', missingPd)).toEqual({
				success: false,
				error: 'Engine directory does not exist',
			});

			const pd = createValidProject(projectsRoot, 'NoExe');
			Object.defineProperty(process, 'platform', { value: 'linux', configurable: true });
			const resNoExe = await invoke<{ success: boolean; error?: string }>('config:runEngine', pd);
			expect(resNoExe.success).toBe(false);
			expect(resNoExe.error).toContain('Executable not found');

			Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });
			expect(await invoke('config:runEngine', pd)).toEqual({
				success: false,
				error: 'Unsupported platform: win32',
			});
		});

		it('spawns engine, blocks duplicate run, parses chunked stdout/stderr logs, sends commands, handles exit/error, and stops', async () => {
			Object.defineProperty(process, 'platform', { value: 'linux', configurable: true });
			const pd = createValidProject(projectsRoot, 'RunGame');
			const exePath = path.join(projectsRoot, 'RunGame', 'MonsterMakerEngineLinux');
			fs.writeFileSync(exePath, 'binary');

			const child = new MockChildProcess();
			mocks.spawn.mockReturnValue(child);

			expect(await invoke('config:sendEngineCommand', 'PAUSE')).toEqual({
				success: false,
				error: 'No engine process is running',
			});
			expect(await invoke('config:stopEngine')).toEqual({
				success: false,
				error: 'No engine process is running',
			});

			const runRes = await invoke('config:runEngine', pd, 'resources/maps/data/start.map');
			expect(runRes).toEqual({ success: true });
			expect(mocks.spawn).toHaveBeenCalledWith(exePath, ['resources/maps/data/start.map'], {
				cwd: path.join(projectsRoot, 'RunGame'),
				detached: false,
				stdio: ['pipe', 'pipe', 'pipe'],
			});

			expect(await invoke('config:runEngine', pd)).toEqual({
				success: false,
				error: 'Engine is already running',
			});

			child.stdout.emit('data', Buffer.from('[ENGINE] Booting\n[ENGINE][WARN] Low mem\n   \n'));
			child.stdout.emit('data', Buffer.from('[ENGINE][ERROR] Crash'));
			child.stdout.emit('end');
			child.stderr.emit('data', Buffer.from('lua trace\n'));
			child.stderr.emit('end');

			const logCalls = mockSend.mock.calls.filter(([ch]) => ch === 'engine-log');
			expect(logCalls.map(([, payload]) => ({ level: payload.level, message: payload.message }))).toEqual([
				{ level: 'info', message: 'Booting' },
				{ level: 'warn', message: 'Low mem' },
				{ level: 'error', message: 'Crash' },
				{ level: 'lua', message: 'lua trace' },
			]);

			expect(await invoke('config:sendEngineCommand', 'PAUSE')).toEqual({ success: true });
			expect(await invoke('config:sendEngineCommand', 'RESUME')).toEqual({ success: true });
			expect(child.stdin?.write).toHaveBeenCalledWith('PAUSE\n');
			expect(child.stdin?.write).toHaveBeenCalledWith('RESUME\n');

			const savedStdin = child.stdin;
			child.stdin = null;
			expect(await invoke('config:sendEngineCommand', 'PAUSE')).toEqual({
				success: false,
				error: 'Engine stdin is not available',
			});
			child.stdin = savedStdin;

			expect(await invoke('config:stopEngine')).toEqual({ success: true });
			expect(child.kill).toHaveBeenCalledTimes(1);

			// Also verify exit and error events emit 'engine-exited'
			const child2 = new MockChildProcess();
			mocks.spawn.mockReturnValue(child2);
			expect(await invoke('config:runEngine', pd)).toEqual({ success: true });
			child2.emit('exit', 0, null);
			expect(mockSend).toHaveBeenCalledWith('engine-exited', {});

			const child3 = new MockChildProcess();
			mocks.spawn.mockReturnValue(child3);
			expect(await invoke('config:runEngine', pd)).toEqual({ success: true });
			child3.emit('error', new Error('boom'));
			expect(mockSend).toHaveBeenCalledWith('engine-exited', {});
		});
	});

	describe('Files, folders, paths, and watchers', () => {
		it('saves, reads, renames, and deletes plain, compressed, and createDirs files while rejecting traversal', async () => {
			const pd = createValidProject(projectsRoot, 'FileGame');
			const projectDir = path.join(projectsRoot, 'FileGame');

			// Missing parent dir without createDirs
			const badSave = await invoke<{ success: boolean; error?: string }>(
				'config:saveFile',
				'resources/missing/a.txt',
				'hi',
				pd
			);
			expect(badSave.success).toBe(false);
			expect(badSave.error).toContain('Directory does not exist');

			// Missing parent dir with createDirs
			expect(
				await invoke('config:saveFile', 'resources/ui/.menu/menu_HTML.rmli', '<rml/>', pd, {
					createDirs: true,
				})
			).toEqual({ success: true });
			expect(await invoke('config:getFile', 'resources/ui/.menu/menu_HTML.rmli', pd)).toEqual({
				success: true,
				content: { relativePath: 'resources/ui/.menu/menu_HTML.rmli', content: '<rml/>' },
			});

			// Path traversal rejected
			expect(await invoke('config:getFile', '../../outside.txt', pd)).toEqual({
				success: false,
				error: 'Path escapes project directory',
			});
			expect(
				await invoke('config:saveFile', '../../outside.txt', 'bad', pd, { createDirs: true })
			).toEqual({
				success: false,
				error: 'Path escapes project directory',
			});

			// Plain save & read
			expect(await invoke('config:saveFile', 'resources/scripts/hero.lua', 'print(1)', pd)).toEqual(
				{ success: true }
			);
			expect(await invoke('config:getFile', 'resources/scripts/hero.lua', pd)).toEqual({
				success: true,
				content: {
					relativePath: 'resources/scripts/hero.lua',
					content: 'print(1)',
				},
			});

			// Missing & directory errors
			expect(await invoke('config:getFile', 'resources/scripts/nope.lua', pd)).toEqual({
				success: false,
				error: 'File does not exist',
			});
			expect(await invoke('config:getFile', 'resources/scripts', pd)).toEqual({
				success: false,
				error: 'Path is a directory',
			});

			// Compressed save preserves compression
			const mapPath = path.join(projectDir, 'resources', 'maps', 'data', 'town.map');
			fs.writeFileSync(mapPath, zlib.deflateSync(Buffer.from('{"v":1}', 'utf-8')));
			expect(
				await invoke('config:saveFile', 'resources/maps/data/town.map', '{"v":2}', pd)
			).toEqual({ success: true });
			expect(fs.readFileSync(mapPath)[0]).toBe(0x78);
			expect(await invoke('config:getFile', 'resources/maps/data/town.map', pd)).toEqual({
				success: true,
				content: {
					relativePath: 'resources/maps/data/town.map',
					content: '{"v":2}',
				},
			});

			// Rename preserving extension & collision guard
			expect(await invoke('config:renameFile', 'resources/scripts/hero.lua', 'villain', pd)).toEqual({
				success: true,
			});
			expect(fs.existsSync(path.join(projectDir, 'resources', 'scripts', 'villain.lua'))).toBe(true);
			expect(await invoke('config:renameFile', 'resources/scripts/missing.lua', 'x', pd)).toEqual({
				success: false,
				error: 'File does not exist or could not be renamed',
			});

			// Delete
			expect(await invoke('config:deleteFile', 'resources/scripts/villain.lua', pd)).toEqual({
				success: true,
			});
			expect(await invoke('config:deleteFile', 'resources/scripts/villain.lua', pd)).toEqual({
				success: false,
				error: 'File does not exist or could not be deleted',
			});
		});

		it('creates/deletes folders, protects essential folders, lists structure/files, and handles path helpers', async () => {
			const pd = createValidProject(projectsRoot, 'FolderGame');
			const projectDir = path.join(projectsRoot, 'FolderGame');
			fs.mkdirSync(path.join(projectDir, 'exe'), { recursive: true });
			fs.writeFileSync(path.join(projectDir, 'resources', 'scripts', '.hidden'), 'x');
			fs.writeFileSync(path.join(projectDir, 'resources', 'scripts', 'a.lua'), 'a');

			const resFolder: FolderNode = { name: 'resources', path: 'resources' };
			expect(await invoke('config:createFolder', resFolder, 'custom', pd)).toEqual({
				success: true,
			});

			const structure = await invoke<{ success: boolean; structure: FolderNode[] }>(
				'config:getDirectoryStructure',
				pd
			);
			expect(structure.success).toBe(true);
			expect(structure.structure.map((f) => f.name)).not.toContain('exe');
			expect(structure.structure.map((f) => f.name)).toContain('resources');

			const scriptsFolder: FolderNode = { name: 'scripts', path: path.join('resources', 'scripts') };
			expect(await invoke('config:getFilesInFolder', pd, scriptsFolder)).toEqual({
				success: true,
				files: ['a.lua'],
			});

			expect(
				await invoke('config:deleteFolder', { name: 'resources', path: 'resources' }, pd)
			).toMatchObject({ success: false, errorCode: 'ESSENTIAL_FOLDER' });
			expect(
				await invoke('config:deleteFolder', { name: 'maps', path: 'resources/maps' }, pd)
			).toMatchObject({ success: false, errorCode: 'ESSENTIAL_FOLDER' });
			expect(
				await invoke('config:deleteFolder', { name: 'custom', path: 'resources/custom' }, pd)
			).toEqual({ success: true });

			expect(await invoke('config:pathUnion', 'resources', 'scripts')).toBe(
				path.join('resources', 'scripts')
			);
			expect(await invoke('config:toRelativePath', 'C:\\proj\\resources\\maps\\a.map')).toEqual({
				success: true,
				path: 'resources/maps/a.map',
			});
			expect(await invoke('config:toRelativePath', '/tmp/no-marker/file.txt')).toEqual({
				success: false,
				error: 'Path does not contain resources/',
			});
			expect(
				await invoke('config:toRelativePath', path.join(projectDir, 'resources', 'scripts'), pd)
			).toEqual({
				success: true,
				path: 'resources/scripts',
			});
			expect(await invoke('config:toRelativePath', path.join(tempRoot, 'outside'), pd)).toEqual({
				success: false,
				error: 'Path is outside project directory',
			});
		});

		it('watches directory structure and subfolder files and notifies mainWindow on mutations', async () => {
			const pd = createValidProject(projectsRoot, 'WatchGame');
			const folder: FolderNode = { name: 'scripts', path: 'resources/scripts' };
			const projectDir = path.join(projectsRoot, 'WatchGame');
			fs.writeFileSync(path.join(projectDir, 'resources', 'scripts', 'a.lua'), 'a');
			fs.writeFileSync(path.join(projectDir, 'resources', 'scripts', 'b.lua'), 'b');

			expect(await invoke('config:startWatching', pd)).toEqual({ success: true });
			expect(watcherInstances).toHaveLength(1);
			watcherInstances[0].emit('addDir');
			expect(mockSend).toHaveBeenCalledWith('directory-structure-changed', expect.any(Array));

			expect(await invoke('config:stopWatching')).toEqual({ success: true });
			expect(watcherInstances[0].close).toHaveBeenCalledTimes(1);

			mockSend.mockClear();
			expect(await invoke('config:startWatchingFiles', pd, folder)).toEqual({ success: true });
			expect(watcherInstances).toHaveLength(2);
			watcherInstances[1].emit('add');
			watcherInstances[1].emit('change');
			watcherInstances[1].emit('unlink');
			expect(mockSend.mock.calls.filter(([ch]) => ch === 'files-changed').length).toBe(3);

			// Delete inside watched subfolder triggers files-changed
			mockSend.mockClear();
			expect(await invoke('config:deleteFile', 'resources/scripts/a.lua', pd)).toEqual({
				success: true,
			});
			expect(mockSend).toHaveBeenCalledWith('files-changed', expect.arrayContaining(['b.lua']));

			// Rename inside watched subfolder triggers files-changed
			mockSend.mockClear();
			expect(await invoke('config:renameFile', 'resources/scripts/b.lua', 'c', pd)).toEqual({
				success: true,
			});
			expect(mockSend).toHaveBeenCalledWith('files-changed', expect.arrayContaining(['c.lua']));

			// Delete renamed file inside watched subfolder triggers files-changed
			mockSend.mockClear();
			expect(await invoke('config:deleteFile', 'resources/scripts/c.lua', pd)).toEqual({
				success: true,
			});
			expect(mockSend).toHaveBeenCalledWith('files-changed', expect.any(Array));

			// copyExternalFile copies file into watched subfolder and emits files-changed
			const externalSrc = path.join(tempRoot, 'imported.lua');
			fs.writeFileSync(externalSrc, 'return 42', 'utf-8');
			mockSend.mockClear();
			expect(
				await invoke('config:copyExternalFile', externalSrc, 'resources/scripts', 'copied', pd)
			).toEqual({
				success: true,
				relativePath: 'resources/scripts/copied.lua',
				fileName: 'copied.lua',
			});
			expect(mockSend).toHaveBeenCalledWith('files-changed', expect.arrayContaining(['copied.lua']));

			expect(await invoke('config:stopWatchingFiles')).toEqual({ success: true });
			expect(watcherInstances[1].close).toHaveBeenCalledTimes(1);
		});
	});

	describe('Maps, tilesets, and dialogs', () => {
		it('compresses and decompresses all .map files accurately', async () => {
			const pd = createValidProject(projectsRoot, 'MapGame');
			const mapsDir = path.join(projectsRoot, 'MapGame', 'resources', 'maps', 'data');
			const m1 = path.join(mapsDir, 'one.map');
			const m2 = path.join(mapsDir, 'two.map');
			fs.writeFileSync(m1, '{"map":1}', 'utf-8');
			fs.writeFileSync(m2, zlib.deflateSync(Buffer.from('{"map":2}', 'utf-8')));

			expect(await invoke('config:compressAllMaps', pd)).toEqual({ success: true, count: 1 });
			expect(fs.readFileSync(m1)[0]).toBe(0x78);
			expect(fs.readFileSync(m2)[0]).toBe(0x78);

			expect(await invoke('config:decompressAllMaps', pd)).toEqual({ success: true, count: 2 });
			expect(fs.readFileSync(m1, 'utf-8')).toBe('{"map":1}');
			expect(fs.readFileSync(m2, 'utf-8')).toBe('{"map":2}');
		});

		it('splits tilesets when oversized, leaves small ones unchanged, and rejects out-of-project paths', async () => {
			const pd = createValidProject(projectsRoot, 'TilesetProj');
			const tilesetDir = path.join(projectsRoot, pd.name, 'resources', 'maps', 'tilesets');
			const imagePath = path.join(tilesetDir, 'big.png');
			const configPath = path.join(tilesetDir, 'big.json');
			const baseConfig: TileSetConfig = { tileSizeX: 16, tileSizeY: 16 };

			// Without an active project, splitTileset must refuse
			expect(await invoke('config:splitTileset', imagePath, configPath, baseConfig, 128)).toEqual({
				success: false,
				error: 'No active project directory',
			});

			// Open project so active project root is set
			expect(await invoke('config:open', pd)).toEqual({ success: true });

			// Reject paths outside the active project root
			const outsideImage = path.join(tempRoot, 'outside.png');
			const outsideConfig = path.join(tempRoot, 'outside.json');
			expect(
				await invoke('config:splitTileset', outsideImage, outsideConfig, baseConfig, 128)
			).toEqual({
				success: false,
				error: 'Path escapes project directory',
			});

			mocks.jimpRead.mockResolvedValueOnce({ width: 64, height: 64 });
			expect(await invoke('config:splitTileset', imagePath, configPath, baseConfig, 128)).toEqual({
				success: true,
				config: baseConfig,
			});

			mocks.jimpRead.mockResolvedValueOnce({
				width: 64,
				height: 32,
				clone: () => ({
					crop: vi.fn(),
					getBuffer: vi.fn().mockResolvedValue(Buffer.from('png')),
				}),
			});
			const splitRes = await invoke<{ success: boolean; config?: TileSetConfig }>(
				'config:splitTileset',
				imagePath,
				configPath,
				baseConfig,
				32
			);
			expect(splitRes.success).toBe(true);
			expect(splitRes.config?.subImages).toHaveLength(2);
			expect(fs.existsSync(configPath)).toBe(true);
		});

		it('handles selectFile, selectFolder, saveLocalFile, importLocalFile, export-map, and save-image dialogs', async () => {
			// selectFile
			mocks.showOpenDialog.mockResolvedValueOnce({ canceled: true, filePaths: [] });
			expect(await invoke('config:selectFile')).toEqual({ success: false, error: 'Canceled' });
			mocks.showOpenDialog.mockResolvedValueOnce({ canceled: false, filePaths: ['/a/b.lua'] });
			expect(await invoke('config:selectFile')).toEqual({ success: true, path: '/a/b.lua' });

			// selectFolder
			mocks.showOpenDialog.mockResolvedValueOnce({ canceled: true, filePaths: [] });
			expect(await invoke('config:selectFolder')).toEqual({ success: false, error: 'Canceled' });
			mocks.showOpenDialog.mockResolvedValueOnce({
				canceled: false,
				filePaths: ['/some/dir/MyGame'],
			});
			expect(await invoke('config:selectFolder')).toEqual({
				success: true,
				path: '/some/dir/MyGame',
				suggestedName: 'MyGame',
			});

			// saveLocalFile & importLocalFile
			const localPath = path.join(tempRoot, 'es.local');
			mocks.showSaveDialog.mockResolvedValueOnce({ canceled: true });
			expect(await invoke('config:saveLocalFile', 'es.local', '{"hi":"hola"}')).toEqual({
				success: false,
				error: 'Canceled',
			});
			mocks.showSaveDialog.mockResolvedValueOnce({ canceled: false, filePath: localPath });
			expect(await invoke('config:saveLocalFile', 'es.local', '{"hi":"hola"}')).toEqual({
				success: true,
			});
			expect(fs.readFileSync(localPath, 'utf-8')).toBe('{"hi":"hola"}');

			mocks.showOpenDialog.mockResolvedValueOnce({ canceled: true, filePaths: [] });
			expect(await invoke('config:importLocalFile')).toEqual({
				success: false,
				error: 'Canceled',
			});
			mocks.showOpenDialog.mockResolvedValueOnce({ canceled: false, filePaths: [localPath] });
			expect(await invoke('config:importLocalFile')).toEqual({
				success: true,
				content: '{"hi":"hola"}',
			});

			// export-map
			const exportPath = path.join(tempRoot, 'out.json');
			mocks.showSaveDialog.mockResolvedValueOnce({ canceled: true });
			expect(await invoke('export-map', '{"a":1}')).toEqual({
				success: false,
				error: 'Cancelado',
			});
			mocks.showSaveDialog.mockResolvedValueOnce({ canceled: false, filePath: exportPath });
			expect(await invoke('export-map', '{"a":1}')).toEqual({ success: true, path: exportPath });
			expect(fs.readFileSync(exportPath, 'utf-8')).toBe('{"a":1}');

			// save-image
			const imgPath = path.join(tempRoot, 'out.png');
			mocks.showSaveDialog.mockResolvedValueOnce({ filePath: undefined });
			expect(await invoke('save-image', 'data:image/png;base64,aGVsbG8=')).toEqual({
				success: false,
			});
			mocks.showSaveDialog.mockResolvedValueOnce({ filePath: imgPath });
			expect(await invoke('save-image', 'data:image/png;base64,aGVsbG8=')).toEqual({
				success: true,
				path: imgPath,
			});
			expect(fs.readFileSync(imgPath).toString('utf-8')).toBe('hello');
		});

		it('supports registering handlers without a window and re-attaching windows cleanly', async () => {
			mocks.handlers.clear();
			const { setupIpcHandlers, attachMainWindow } = await import('./index');
			const managers = setupIpcHandlers();
			const pd = createValidProject(projectsRoot, 'ReattachProj');

			const send1 = vi.fn();
			const send2 = vi.fn();
			const win1 = { webContents: { send: send1 } } as unknown as BrowserWindow;
			const win2 = { webContents: { send: send2 } } as unknown as BrowserWindow;

			attachMainWindow(managers, win1);
			expect(await invoke('config:startWatching', pd)).toEqual({ success: true });
			watcherInstances[watcherInstances.length - 1].emit('addDir');
			expect(send1).toHaveBeenCalledWith('directory-structure-changed', expect.any(Array));
			expect(send2).not.toHaveBeenCalled();

			send1.mockClear();
			attachMainWindow(managers, win2);
			watcherInstances[watcherInstances.length - 1].emit('unlinkDir');
			expect(send1).not.toHaveBeenCalled();
			expect(send2).toHaveBeenCalledWith('directory-structure-changed', expect.any(Array));

			send2.mockClear();
			const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
			attachMainWindow(managers, null);
			watcherInstances[watcherInstances.length - 1].emit('addDir');
			expect(send2).not.toHaveBeenCalled();
			expect(warnSpy).toHaveBeenCalled();
			warnSpy.mockRestore();
		});
	});
});
