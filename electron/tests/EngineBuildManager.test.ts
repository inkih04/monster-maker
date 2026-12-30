import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { BrowserWindow } from 'electron';
import type { ProjectData } from '../../global/types/projectData';

class MockBuildProcess extends EventEmitter {
	public stdout = new EventEmitter();
	public stderr = new EventEmitter();
	public killed = false;
	public kill = vi.fn(() => {
		this.killed = true;
		return true;
	});
}

const mocks = vi.hoisted(() => ({
	spawn: vi.fn(),
	appState: {
		isPackaged: false,
		userDataDir: '',
	},
}));

vi.mock('electron', () => ({
	app: {
		get isPackaged() {
			return mocks.appState.isPackaged;
		},
		getPath: vi.fn(() => mocks.appState.userDataDir),
	},
}));

vi.mock('child_process', () => ({
	spawn: mocks.spawn,
}));

import { EngineBuildManager, isEngineSourceAvailable } from '../managers/EngineBuildManager';
import { FileSystemService } from '../managers/FileSystemService';
import type { EngineProcessManager } from '../managers/EngineProcessManager';

describe('EngineBuildManager', () => {
	let tempRoot: string;
	let engineDir: string;
	let buildDir: string;
	let engineExeDir: string;
	let projectsRoot: string;
	let projectDir: string;
	let pd: ProjectData;
	let mockSend: ReturnType<typeof vi.fn>;
	let mockIsRunning: ReturnType<typeof vi.fn>;
	let manager: EngineBuildManager;
	let originalPlatform: PropertyDescriptor | undefined;
	let originalResourcesPath: PropertyDescriptor | undefined;
	let originalNodeEnv: string | undefined;
	let originalEngineDirEnv: string | undefined;
	let originalDisableBuildEnv: string | undefined;

	const writeValidCmakeCache = (targetBuildDir: string, targetEngineDir: string): void => {
		fs.writeFileSync(path.join(targetBuildDir, 'Makefile'), '# configured');
		fs.writeFileSync(
			path.join(targetBuildDir, 'CMakeCache.txt'),
			`CMAKE_HOME_DIRECTORY:INTERNAL=${path.resolve(targetEngineDir)}\n`
		);
	};

	beforeEach(() => {
		tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-engine-build-'));
		engineDir = path.join(tempRoot, 'engine');
		buildDir = path.join(engineDir, 'cmake-build-debug');
		engineExeDir = path.join(engineDir, 'exe');
		projectsRoot = path.join(tempRoot, 'projects');
		pd = { name: 'MyGame', path: projectsRoot };
		projectDir = path.join(projectsRoot, pd.name);

		mocks.appState.isPackaged = false;
		mocks.appState.userDataDir = path.join(tempRoot, 'userData');
		fs.mkdirSync(mocks.appState.userDataDir, { recursive: true });
		fs.mkdirSync(buildDir, { recursive: true });
		fs.mkdirSync(engineExeDir, { recursive: true });
		fs.mkdirSync(projectDir, { recursive: true });
		fs.writeFileSync(path.join(engineDir, 'CMakeLists.txt'), 'project(MonsterMakerEngine)');

		mocks.spawn.mockReset();
		mockSend = vi.fn();
		mockIsRunning = vi.fn(() => false);

		const mockProcessManager = {
			isRunning: mockIsRunning,
		} as unknown as EngineProcessManager;

		manager = new EngineBuildManager(new FileSystemService(), mockProcessManager, {
			engineDir,
			buildDir,
			engineExeDir,
		});
		manager.setMainWindow({ webContents: { send: mockSend } } as unknown as BrowserWindow);

		originalPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
		originalResourcesPath = Object.getOwnPropertyDescriptor(process, 'resourcesPath');
		originalNodeEnv = process.env.NODE_ENV;
		originalEngineDirEnv = process.env.MONSTER_MAKER_ENGINE_DIR;
		originalDisableBuildEnv = process.env.MONSTER_MAKER_DISABLE_ENGINE_BUILD;
		Object.defineProperty(process, 'platform', { value: 'linux', configurable: true });
	});

	afterEach(() => {
		if (originalPlatform) {
			Object.defineProperty(process, 'platform', originalPlatform);
		}
		if (originalResourcesPath) {
			Object.defineProperty(process, 'resourcesPath', originalResourcesPath);
		}
		if (originalNodeEnv === undefined) {
			delete process.env.NODE_ENV;
		} else {
			process.env.NODE_ENV = originalNodeEnv;
		}
		if (originalEngineDirEnv === undefined) {
			delete process.env.MONSTER_MAKER_ENGINE_DIR;
		} else {
			process.env.MONSTER_MAKER_ENGINE_DIR = originalEngineDirEnv;
		}
		if (originalDisableBuildEnv === undefined) {
			delete process.env.MONSTER_MAKER_DISABLE_ENGINE_BUILD;
		} else {
			process.env.MONSTER_MAKER_DISABLE_ENGINE_BUILD = originalDisableBuildEnv;
		}
		fs.rmSync(tempRoot, { recursive: true, force: true });
		vi.restoreAllMocks();
	});

	it('compiles with existing valid CMakeCache.txt and Makefile, streams logs, rotates backups, and updates binaries', async () => {
		writeValidCmakeCache(buildDir, engineDir);
		fs.writeFileSync(path.join(engineExeDir, 'MonsterMakerEngineLinux'), 'old-exe-bin');
		fs.writeFileSync(path.join(projectDir, 'MonsterMakerEngineLinux'), 'old-proj-bin');

		const buildChild = new MockBuildProcess();
		mocks.spawn.mockImplementationOnce(() => {
			setImmediate(() => {
				buildChild.stdout.emit('data', Buffer.from('[50%] Building main.cpp\n'));
				buildChild.stderr.emit('data', Buffer.from('warning: unused var\nerror: mock info\n'));
				fs.writeFileSync(path.join(buildDir, 'MonsterMakerEngine'), 'new-compiled-bin');
				buildChild.emit('close', 0);
			});
			return buildChild;
		});

		const result = await manager.compileEngine(pd);

		expect(result.success).toBe(true);
		expect(result.backups?.engineExe).toMatch(/^MonsterMakerEngineLinux_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/);
		expect(result.backups?.project).toMatch(/^MonsterMakerEngineLinux_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/);

		expect(mocks.spawn).toHaveBeenCalledTimes(1);
		expect(mocks.spawn).toHaveBeenCalledWith(
			'cmake',
			['--build', buildDir, '--target', 'MonsterMakerEngine', '--parallel'],
			expect.objectContaining({ cwd: engineDir })
		);

		// Verify new binaries copied
		expect(fs.readFileSync(path.join(engineExeDir, 'MonsterMakerEngineLinux'), 'utf-8')).toBe(
			'new-compiled-bin'
		);
		expect(fs.readFileSync(path.join(projectDir, 'MonsterMakerEngineLinux'), 'utf-8')).toBe(
			'new-compiled-bin'
		);

		// Verify backups preserve previous binaries
		expect(fs.readFileSync(path.join(engineExeDir, result.backups!.engineExe!), 'utf-8')).toBe(
			'old-exe-bin'
		);
		expect(fs.readFileSync(path.join(projectDir, result.backups!.project!), 'utf-8')).toBe(
			'old-proj-bin'
		);

		const logCalls = mockSend.mock.calls.filter(([ch]) => ch === 'engine-log');
		expect(logCalls.some(([, log]) => log.level === 'warn' && log.message.includes('warning:'))).toBe(
			true
		);
		expect(logCalls.some(([, log]) => log.level === 'error' && log.message.includes('error:'))).toBe(
			true
		);
		expect(mockSend).toHaveBeenCalledWith('engine-build-finished', result);
	});

	it('configures CMake first when Makefile and build.ninja do not exist', async () => {
		const cfgChild = new MockBuildProcess();
		const buildChild = new MockBuildProcess();

		mocks.spawn
			.mockImplementationOnce(() => {
				setImmediate(() => cfgChild.emit('close', 0));
				return cfgChild;
			})
			.mockImplementationOnce(() => {
				setImmediate(() => {
					fs.writeFileSync(path.join(buildDir, 'MonsterMakerEngine'), 'fresh-bin');
					buildChild.emit('close', 0);
				});
				return buildChild;
			});

		const result = await manager.compileEngine(null);

		expect(result.success).toBe(true);
		expect(mocks.spawn).toHaveBeenCalledTimes(2);
		expect(mocks.spawn.mock.calls[0][1]).toEqual(
			expect.arrayContaining(['-S', engineDir, '-B', buildDir, '-DCMAKE_BUILD_TYPE=Debug'])
		);
		expect(fs.readFileSync(path.join(engineExeDir, 'MonsterMakerEngineLinux'), 'utf-8')).toBe(
			'fresh-bin'
		);
	});

	it('reconfigures CMake when Makefile exists without CMakeCache.txt while preserving vcpkg_installed', async () => {
		fs.writeFileSync(path.join(buildDir, 'Makefile'), '# stale makefile');
		fs.mkdirSync(path.join(buildDir, 'CMakeFiles'), { recursive: true });
		fs.writeFileSync(path.join(buildDir, 'CMakeFiles', 'dummy'), 'stale');
		fs.mkdirSync(path.join(buildDir, 'vcpkg_installed'), { recursive: true });
		fs.writeFileSync(path.join(buildDir, 'vcpkg_installed', 'keep.txt'), 'cached-pkg');

		const cfgChild = new MockBuildProcess();
		const buildChild = new MockBuildProcess();

		mocks.spawn
			.mockImplementationOnce(() => {
				setImmediate(() => cfgChild.emit('close', 0));
				return cfgChild;
			})
			.mockImplementationOnce(() => {
				setImmediate(() => {
					fs.writeFileSync(path.join(buildDir, 'MonsterMakerEngine'), 'reconfigured-bin');
					buildChild.emit('close', 0);
				});
				return buildChild;
			});

		const result = await manager.compileEngine(null);

		expect(result.success).toBe(true);
		expect(mocks.spawn).toHaveBeenCalledTimes(2);
		expect(mocks.spawn.mock.calls[0][1]).toEqual(
			expect.arrayContaining(['-S', engineDir, '-B', buildDir, '-DCMAKE_BUILD_TYPE=Debug'])
		);
		expect(mocks.spawn.mock.calls[1][1]).toEqual([
			'--build',
			buildDir,
			'--target',
			'MonsterMakerEngine',
			'--parallel',
		]);
		expect(fs.existsSync(path.join(buildDir, 'CMakeFiles', 'dummy'))).toBe(false);
		expect(fs.readFileSync(path.join(buildDir, 'vcpkg_installed', 'keep.txt'), 'utf-8')).toBe(
			'cached-pkg'
		);
		expect(fs.readFileSync(path.join(engineExeDir, 'MonsterMakerEngineLinux'), 'utf-8')).toBe(
			'reconfigured-bin'
		);
	});

	it('cleans stale CMakeCache.txt and reconfigures when CMAKE_HOME_DIRECTORY points elsewhere', async () => {
		fs.writeFileSync(path.join(buildDir, 'Makefile'), '# stale');
		fs.writeFileSync(
			path.join(buildDir, 'CMakeCache.txt'),
			'CMAKE_HOME_DIRECTORY:INTERNAL=/some/other/path\n'
		);

		const cfgChild = new MockBuildProcess();
		const buildChild = new MockBuildProcess();
		let cacheExistedDuringConfigure = true;

		mocks.spawn
			.mockImplementationOnce(() => {
				cacheExistedDuringConfigure = fs.existsSync(path.join(buildDir, 'CMakeCache.txt'));
				setImmediate(() => cfgChild.emit('close', 0));
				return cfgChild;
			})
			.mockImplementationOnce(() => {
				setImmediate(() => {
					fs.writeFileSync(path.join(buildDir, 'MonsterMakerEngine'), 'clean-cache-bin');
					buildChild.emit('close', 0);
				});
				return buildChild;
			});

		const result = await manager.compileEngine(null);

		expect(result.success).toBe(true);
		expect(cacheExistedDuringConfigure).toBe(false);
		expect(mocks.spawn).toHaveBeenCalledTimes(2);
		expect(mocks.spawn.mock.calls[0][1]).toEqual(
			expect.arrayContaining(['-S', engineDir, '-B', buildDir, '-DCMAKE_BUILD_TYPE=Debug'])
		);
	});

	it('detects engine source availability for SDK vs standard builds and env override', () => {
		expect(isEngineSourceAvailable(engineDir)).toBe(true);
		expect(manager.hasEngineSource()).toBe(true);

		process.env.MONSTER_MAKER_DISABLE_ENGINE_BUILD = 'true';
		expect(isEngineSourceAvailable(engineDir)).toBe(false);
		expect(manager.hasEngineSource()).toBe(false);
		delete process.env.MONSTER_MAKER_DISABLE_ENGINE_BUILD;

		fs.unlinkSync(path.join(engineDir, 'CMakeLists.txt'));
		expect(isEngineSourceAvailable(engineDir)).toBe(false);
		expect(manager.hasEngineSource()).toBe(false);
	});

	it('uses writable userData dirs when packaged resourcesPath is read-only', async () => {
		const roResourcesPath = path.join(tempRoot, 'ro-resources');
		const roEngineDir = path.join(roResourcesPath, 'engine');
		const roEngineExeDir = path.join(roEngineDir, 'exe');
		fs.mkdirSync(roEngineExeDir, { recursive: true });
		fs.writeFileSync(path.join(roEngineDir, 'CMakeLists.txt'), 'project(MonsterMakerEngine)');

		mocks.appState.isPackaged = true;
		process.env.NODE_ENV = 'production';
		Object.defineProperty(process, 'resourcesPath', {
			value: roResourcesPath,
			configurable: true,
		});

		const packagedManager = new EngineBuildManager(new FileSystemService());
		packagedManager.setMainWindow({ webContents: { send: mockSend } } as unknown as BrowserWindow);

		const expectedBuildDir = path.join(mocks.appState.userDataDir, 'engine-build');
		const expectedExeDir = path.join(mocks.appState.userDataDir, 'engine', 'exe');

		fs.chmodSync(roEngineExeDir, 0o555);
		fs.chmodSync(roEngineDir, 0o555);

		try {
			const cfgChild = new MockBuildProcess();
			const buildChild = new MockBuildProcess();

			mocks.spawn
				.mockImplementationOnce(() => {
					setImmediate(() => cfgChild.emit('close', 0));
					return cfgChild;
				})
				.mockImplementationOnce(() => {
					setImmediate(() => {
						fs.mkdirSync(expectedBuildDir, { recursive: true });
						fs.writeFileSync(path.join(expectedBuildDir, 'MonsterMakerEngine'), 'sdk-bin');
						buildChild.emit('close', 0);
					});
					return buildChild;
				});

			const result = await packagedManager.compileEngine(null);

			expect(result.success).toBe(true);
			expect(mocks.spawn).toHaveBeenCalledTimes(2);
			expect(mocks.spawn.mock.calls[0][1]).toEqual(
				expect.arrayContaining(['-S', roEngineDir, '-B', expectedBuildDir])
			);
			expect(fs.readFileSync(path.join(expectedExeDir, 'MonsterMakerEngineLinux'), 'utf-8')).toBe(
				'sdk-bin'
			);
		} finally {
			fs.chmodSync(roEngineDir, 0o755);
			fs.chmodSync(roEngineExeDir, 0o755);
		}
	});

	it('leaves existing executables untouched when compilation fails', async () => {
		writeValidCmakeCache(buildDir, engineDir);
		fs.writeFileSync(path.join(engineExeDir, 'MonsterMakerEngineLinux'), 'safe-exe');
		fs.writeFileSync(path.join(projectDir, 'MonsterMakerEngineLinux'), 'safe-proj');

		const buildChild = new MockBuildProcess();
		mocks.spawn.mockImplementationOnce(() => {
			setImmediate(() => {
				buildChild.stderr.emit('data', Buffer.from('fatal error: syntax error\n'));
				buildChild.emit('close', 2);
			});
			return buildChild;
		});

		const result = await manager.compileEngine(pd);

		expect(result.success).toBe(false);
		expect(result.error).toContain('exit code 2');
		expect(fs.readdirSync(engineExeDir)).toEqual(['MonsterMakerEngineLinux']);
		expect(fs.readFileSync(path.join(engineExeDir, 'MonsterMakerEngineLinux'), 'utf-8')).toBe(
			'safe-exe'
		);
		expect(fs.readdirSync(projectDir)).toEqual(['MonsterMakerEngineLinux']);
		expect(fs.readFileSync(path.join(projectDir, 'MonsterMakerEngineLinux'), 'utf-8')).toBe(
			'safe-proj'
		);
		expect(mockSend).toHaveBeenCalledWith('engine-build-finished', result);
	});

	it('handles backup filename collisions by appending numeric suffix', async () => {
		writeValidCmakeCache(buildDir, engineDir);
		fs.writeFileSync(path.join(engineExeDir, 'MonsterMakerEngineLinux'), 'current-bin');

		const fixedDate = new Date(2026, 11, 28, 13, 15, 0);
		vi.spyOn(manager, 'formatDateSuffix').mockReturnValue('2026-12-28_13-15-00');
		expect(fixedDate.getFullYear()).toBe(2026);
		fs.writeFileSync(
			path.join(engineExeDir, 'MonsterMakerEngineLinux_2026-12-28_13-15-00'),
			'earlier-backup'
		);

		const buildChild = new MockBuildProcess();
		mocks.spawn.mockImplementationOnce(() => {
			setImmediate(() => {
				fs.writeFileSync(path.join(buildDir, 'MonsterMakerEngine'), 'newest-bin');
				buildChild.emit('close', 0);
			});
			return buildChild;
		});

		const result = await manager.compileEngine(null);
		expect(result.success).toBe(true);
		expect(result.backups?.engineExe).toBe('MonsterMakerEngineLinux_2026-12-28_13-15-00_1');
	});

	it('blocks compilation when engine is running or CMakeLists.txt is missing', async () => {
		mockIsRunning.mockReturnValueOnce(true);
		expect(await manager.compileEngine(pd)).toEqual({
			success: false,
			error: 'Stop the engine before compiling',
		});

		fs.unlinkSync(path.join(engineDir, 'CMakeLists.txt'));
		const missingRes = await manager.compileEngine(pd);
		expect(missingRes.success).toBe(false);
		expect(missingRes.error).toContain('CMakeLists.txt not found');
	});

	it('cancels an active build process and returns false when idle', async () => {
		expect(manager.cancelBuild()).toBe(false);
		expect(manager.isBuilding()).toBe(false);

		writeValidCmakeCache(buildDir, engineDir);
		const buildChild = new MockBuildProcess();
		mocks.spawn.mockReturnValueOnce(buildChild);

		const buildPromise = manager.compileEngine(null);
		expect(manager.isBuilding()).toBe(true);
		expect(manager.cancelBuild()).toBe(true);
		expect(buildChild.kill).toHaveBeenCalledTimes(1);
		expect(manager.isBuilding()).toBe(false);

		buildChild.emit('close', null);
		const result = await buildPromise;
		expect(result.success).toBe(false);
	});
});
