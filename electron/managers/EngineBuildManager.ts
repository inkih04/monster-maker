import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawn } from 'child_process';
import { app, BrowserWindow } from 'electron';
import { ProjectData } from '../../global/types/projectData';
import { EngineLog, LogLevel } from '../../global/types/engineLog';
import { FileSystemService } from './FileSystemService';
import { EngineProcessManager } from './EngineProcessManager';

export interface EngineBuildResult {
	success: boolean;
	error?: string;
	backups?: {
		engineExe?: string;
		project?: string;
	};
}

export interface EngineBuildManagerOptions {
	engineDir?: string;
	buildDir?: string;
	engineExeDir?: string;
}

export function resolveEngineSourceDir(customDir?: string): string {
	if (customDir) {
		return customDir;
	}
	const envDir = process.env.MONSTER_MAKER_ENGINE_DIR?.trim();
	if (envDir) {
		return envDir;
	}
	if (!app.isPackaged || process.env.NODE_ENV === 'development') {
		return path.join(process.cwd(), 'engine');
	}
	return path.join(process.resourcesPath, 'engine');
}

export function isEngineSourceAvailable(customDir?: string): boolean {
	if (process.env.MONSTER_MAKER_DISABLE_ENGINE_BUILD === 'true') {
		return false;
	}
	return fs.existsSync(path.join(resolveEngineSourceDir(customDir), 'CMakeLists.txt'));
}

export function detectVcpkgToolchain(
	env: NodeJS.ProcessEnv = process.env,
	homeDir: string = os.homedir()
): string | null {
	const candidates: string[] = [];
	if (env.VCPKG_ROOT) {
		candidates.push(path.join(env.VCPKG_ROOT, 'scripts', 'buildsystems', 'vcpkg.cmake'));
	}
	candidates.push(path.join(homeDir, 'vcpkg', 'scripts', 'buildsystems', 'vcpkg.cmake'));
	candidates.push('/opt/vcpkg/scripts/buildsystems/vcpkg.cmake');

	for (const candidate of candidates) {
		if (fs.existsSync(candidate)) {
			return candidate;
		}
	}
	return null;
}

export class EngineBuildManager {
	private buildProcess: ReturnType<typeof spawn> | null = null;
	private mainWindow: BrowserWindow | null = null;

	constructor(
		private readonly fileSystemService: FileSystemService = new FileSystemService(),
		private readonly engineProcessManager?: EngineProcessManager,
		private readonly options?: EngineBuildManagerOptions
	) {}

	public setMainWindow(window: BrowserWindow | null): void {
		this.mainWindow = window;
	}

	public isBuilding(): boolean {
		return Boolean(this.buildProcess && !this.buildProcess.killed);
	}

	public cancelBuild(): boolean {
		if (!this.buildProcess || this.buildProcess.killed) {
			return false;
		}
		const killed = this.buildProcess.kill();
		if (killed) {
			this.buildProcess = null;
		}
		return killed;
	}

	private notifyMainWindow<T>(channel: string, data: T): void {
		if (!this.mainWindow) {
			console.warn('Main window not set, cannot send notification');
			return;
		}
		if (
			(typeof this.mainWindow.isDestroyed === 'function' && this.mainWindow.isDestroyed()) ||
			(typeof this.mainWindow.webContents?.isDestroyed === 'function' &&
				this.mainWindow.webContents.isDestroyed())
		) {
			return;
		}
		this.mainWindow.webContents.send(channel, data);
	}

	private emitLog(message: string, level: LogLevel = 'info'): void {
		const entry: EngineLog = {
			message,
			level,
			timestamp: Date.now(),
		};
		this.notifyMainWindow('engine-log', entry);
	}

	private getPlatformExecutableName():
		| { ok: true; name: string }
		| { ok: false; error: string } {
		switch (process.platform) {
			case 'darwin':
				return { ok: true, name: 'MonsterMakerEngineMac' };
			case 'linux':
				return { ok: true, name: 'MonsterMakerEngineLinux' };
			default:
				return { ok: false, error: `Unsupported platform: ${process.platform}` };
		}
	}

	public hasEngineSource(): boolean {
		return isEngineSourceAvailable(this.options?.engineDir);
	}

	private isPathWritable(targetDir: string): boolean {
		let current = path.resolve(targetDir);
		let previous = '';
		while (current !== previous) {
			if (fs.existsSync(current)) {
				try {
					fs.accessSync(current, fs.constants.W_OK);
					return true;
				} catch {
					return false;
				}
			}
			previous = current;
			current = path.dirname(current);
		}
		return false;
	}

	private getEngineDir(): string {
		return resolveEngineSourceDir(this.options?.engineDir);
	}

	private getBuildDir(): string {
		if (this.options?.buildDir) {
			return this.options.buildDir;
		}
		const engineDir = this.getEngineDir();
		if (!app.isPackaged || process.env.NODE_ENV === 'development' || this.isPathWritable(engineDir)) {
			return path.join(engineDir, 'cmake-build-debug');
		}
		return path.join(app.getPath('userData'), 'engine-build');
	}

	private getEngineExeDir(): string {
		if (this.options?.engineExeDir) {
			return this.options.engineExeDir;
		}
		const candidate = path.join(this.getEngineDir(), 'exe');
		if (!app.isPackaged || process.env.NODE_ENV === 'development' || this.isPathWritable(candidate)) {
			return candidate;
		}
		return path.join(app.getPath('userData'), 'engine', 'exe');
	}

	private getCachedSourceDir(cachePath: string): string | null {
		if (!fs.existsSync(cachePath)) {
			return null;
		}
		try {
			const content = fs.readFileSync(cachePath, 'utf-8');
			const match = content.match(/^CMAKE_HOME_DIRECTORY:INTERNAL=(.+)$/m);
			if (!match) {
				return null;
			}
			return path.resolve(match[1].trim());
		} catch {
			return null;
		}
	}

	private isBuildDirConfigured(buildDir: string, engineDir: string): boolean {
		const hasGeneratorFile =
			fs.existsSync(path.join(buildDir, 'Makefile')) ||
			fs.existsSync(path.join(buildDir, 'build.ninja'));
		if (!hasGeneratorFile) {
			return false;
		}
		const cachedSource = this.getCachedSourceDir(path.join(buildDir, 'CMakeCache.txt'));
		if (!cachedSource) {
			return false;
		}
		return cachedSource === path.resolve(engineDir);
	}

	private cleanStaleCmakeCache(buildDir: string): void {
		const cacheFile = path.join(buildDir, 'CMakeCache.txt');
		const cmakeFilesDir = path.join(buildDir, 'CMakeFiles');
		if (fs.existsSync(cacheFile)) {
			fs.rmSync(cacheFile, { force: true });
		}
		if (fs.existsSync(cmakeFilesDir)) {
			fs.rmSync(cmakeFilesDir, { recursive: true, force: true });
		}
	}

	private detectVcpkgToolchain(): string | null {
		return detectVcpkgToolchain();
	}

	public formatDateSuffix(date: Date = new Date()): string {
		const pad = (n: number) => String(n).padStart(2, '0');
		return (
			`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_` +
			`${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`
		);
	}

	private parseBuildLogLine(raw: string): EngineLog | null {
		const trimmed = raw.trim();
		if (trimmed.length === 0) {
			return null;
		}

		let level: LogLevel = 'info';
		if (/\b(fatal error|error):|CMake Error|undefined reference/i.test(trimmed)) {
			level = 'error';
		} else if (/\bwarning:|CMake Warning/i.test(trimmed)) {
			level = 'warn';
		}

		return {
			message: trimmed,
			level,
			timestamp: Date.now(),
		};
	}

	private runStep(
		command: string,
		args: string[],
		cwd: string
	): Promise<{ code: number | null; error?: string }> {
		return new Promise((resolve) => {
			let stdoutBuffer = '';
			let stderrBuffer = '';
			let settled = false;

			const finish = (result: { code: number | null; error?: string }) => {
				if (settled) return;
				settled = true;
				this.buildProcess = null;
				resolve(result);
			};

			const emitLine = (line: string): void => {
				const parsed = this.parseBuildLogLine(line);
				if (parsed) {
					this.notifyMainWindow('engine-log', parsed);
				}
			};

			const handleChunk = (buffer: string, chunk: Buffer | string): string => {
				const accumulated = buffer + chunk.toString();
				const lines = accumulated.split(/\r?\n/);
				const incomplete = lines.pop() ?? '';
				lines.forEach(emitLine);
				return incomplete;
			};

			let child: ReturnType<typeof spawn>;
			try {
				child = spawn(command, args, {
					cwd,
					stdio: ['ignore', 'pipe', 'pipe'],
				});
			} catch (error) {
				finish({ code: null, error: String(error) });
				return;
			}

			this.buildProcess = child;

			child.stdout?.on('data', (chunk: Buffer) => {
				stdoutBuffer = handleChunk(stdoutBuffer, chunk);
			});

			child.stdout?.on('end', () => {
				if (stdoutBuffer.length > 0) {
					emitLine(stdoutBuffer);
					stdoutBuffer = '';
				}
			});

			child.stderr?.on('data', (chunk: Buffer) => {
				stderrBuffer = handleChunk(stderrBuffer, chunk);
			});

			child.stderr?.on('end', () => {
				if (stderrBuffer.length > 0) {
					emitLine(stderrBuffer);
					stderrBuffer = '';
				}
			});

			child.on('error', (error) => {
				this.emitLog(`Build process error: ${String(error)}`, 'error');
				finish({ code: null, error: String(error) });
			});

			child.on('close', (code) => {
				if (stdoutBuffer.length > 0) {
					emitLine(stdoutBuffer);
					stdoutBuffer = '';
				}
				if (stderrBuffer.length > 0) {
					emitLine(stderrBuffer);
					stderrBuffer = '';
				}
				finish({ code });
			});
		});
	}

	private replaceExecutableWithBackup(
		targetDir: string,
		executableName: string,
		builtBinaryPath: string,
		suffix: string
	): string | undefined {
		if (!fs.existsSync(targetDir)) {
			fs.mkdirSync(targetDir, { recursive: true });
		}

		const destPath = path.join(targetDir, executableName);
		let backupName: string | undefined;

		if (fs.existsSync(destPath)) {
			backupName = `${executableName}_${suffix}`;
			let counter = 1;
			while (fs.existsSync(path.join(targetDir, backupName))) {
				backupName = `${executableName}_${suffix}_${counter}`;
				counter++;
			}
			fs.renameSync(destPath, path.join(targetDir, backupName));
		}

		fs.copyFileSync(builtBinaryPath, destPath);
		fs.chmodSync(destPath, 0o755);

		return backupName;
	}

	private failBuild(error: string): EngineBuildResult {
		this.emitLog(error, 'error');
		const result: EngineBuildResult = { success: false, error };
		this.notifyMainWindow('engine-build-finished', result);
		return result;
	}

	public async compileEngine(pd: ProjectData | null): Promise<EngineBuildResult> {
		if (this.isBuilding()) {
			return { success: false, error: 'Engine build is already in progress' };
		}

		if (this.engineProcessManager?.isRunning()) {
			return this.failBuild('Stop the engine before compiling');
		}

		const platformInfo = this.getPlatformExecutableName();
		if (!platformInfo.ok) {
			return this.failBuild(platformInfo.error);
		}
		const executableName = platformInfo.name;

		const engineDir = this.getEngineDir();
		const buildDir = this.getBuildDir();
		const engineExeDir = this.getEngineExeDir();

		const cmakeListsPath = path.join(engineDir, 'CMakeLists.txt');
		if (!this.fileSystemService.exists(cmakeListsPath)) {
			return this.failBuild(`CMakeLists.txt not found at: ${cmakeListsPath}`);
		}

		try {
			if (!this.isBuildDirConfigured(buildDir, engineDir)) {
				if (fs.existsSync(buildDir)) {
					this.cleanStaleCmakeCache(buildDir);
				}
				this.emitLog(`Configuring CMake from ${engineDir} into ${buildDir}...`, 'info');
				const configureArgs = ['-S', engineDir, '-B', buildDir, '-DCMAKE_BUILD_TYPE=Debug'];
				const toolchain = this.detectVcpkgToolchain();
				if (toolchain) {
					configureArgs.push(`-DCMAKE_TOOLCHAIN_FILE=${toolchain}`);
					this.emitLog(`Using vcpkg toolchain: ${toolchain}`, 'info');
				}
				const cfgResult = await this.runStep('cmake', configureArgs, engineDir);
				if (cfgResult.error || cfgResult.code !== 0) {
					return this.failBuild(
						cfgResult.error ?? `CMake configuration failed with exit code ${cfgResult.code}`
					);
				}
			}

			this.emitLog('Compiling target MonsterMakerEngine...', 'info');
			const buildResult = await this.runStep(
				'cmake',
				['--build', buildDir, '--target', 'MonsterMakerEngine', '--parallel'],
				engineDir
			);

			if (buildResult.error || buildResult.code !== 0) {
				return this.failBuild(
					buildResult.error ?? `Engine compilation failed with exit code ${buildResult.code}`
				);
			}

			let builtBinaryPath = path.join(buildDir, 'MonsterMakerEngine');
			if (!fs.existsSync(builtBinaryPath)) {
				const exeFallback = path.join(buildDir, 'MonsterMakerEngine.exe');
				if (fs.existsSync(exeFallback)) {
					builtBinaryPath = exeFallback;
				} else {
					return this.failBuild(`Compiled binary not found at: ${builtBinaryPath}`);
				}
			}

			const suffix = this.formatDateSuffix();
			const backups: { engineExe?: string; project?: string } = {};

			const engineExeBackup = this.replaceExecutableWithBackup(
				engineExeDir,
				executableName,
				builtBinaryPath,
				suffix
			);
			if (engineExeBackup) {
				backups.engineExe = engineExeBackup;
				this.emitLog(
					`Backed up previous executable to ${path.join(engineExeDir, engineExeBackup)}`,
					'info'
				);
			}
			this.emitLog(`Updated executable: ${path.join(engineExeDir, executableName)}`, 'info');

			if (pd) {
				const projectPath = this.fileSystemService.getProjectPath(pd);
				if (this.fileSystemService.exists(projectPath)) {
					const projectBackup = this.replaceExecutableWithBackup(
						projectPath,
						executableName,
						builtBinaryPath,
						suffix
					);
					if (projectBackup) {
						backups.project = projectBackup;
						this.emitLog(`Backed up previous project executable to ${projectBackup}`, 'info');
					}
					this.emitLog(`Updated project executable: ${path.join(projectPath, executableName)}`, 'info');
				}
			}

			this.emitLog('Engine compilation completed successfully.', 'info');
			const result: EngineBuildResult = { success: true, backups };
			this.notifyMainWindow('engine-build-finished', result);
			return result;
		} catch (error) {
			return this.failBuild(String(error));
		}
	}
}
