import * as fs from 'fs';
import * as path from 'path';
import { spawn } from 'child_process';
import { BrowserWindow } from 'electron';
import { ProjectData } from '../../global/types/projectData';
import { EngineLog, LogLevel } from '../../global/types/engineLog';
import { FileSystemService } from './FileSystemService';
import { resolveContainedPath } from './pathSecurity';

export class EngineProcessManager {
	private engineProcess: ReturnType<typeof spawn> | null = null;
	private mainWindow: BrowserWindow | null = null;

	constructor(private readonly fileSystemService: FileSystemService = new FileSystemService()) {}

	public setMainWindow(window: BrowserWindow | null): void {
		this.mainWindow = window;
	}

	public isRunning(): boolean {
		return Boolean(this.engineProcess && !this.engineProcess.killed);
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

	private parseLogLine(raw: string): EngineLog | null {
		const trimmed = raw.trim();

		if (trimmed.length === 0) {
			return null;
		}

		const timestamp = Date.now();

		if (trimmed.startsWith('[ENGINE][ERROR]')) {
			const message = trimmed.slice('[ENGINE][ERROR]'.length).trim();
			return { message, level: 'error' as LogLevel, timestamp };
		}

		if (trimmed.startsWith('[ENGINE][WARN]')) {
			const message = trimmed.slice('[ENGINE][WARN]'.length).trim();
			return { message, level: 'warn' as LogLevel, timestamp };
		}

		if (trimmed.startsWith('[ENGINE]')) {
			const message = trimmed.slice('[ENGINE]'.length).trim();
			return { message, level: 'info' as LogLevel, timestamp };
		}

		return { message: trimmed, level: 'lua' as LogLevel, timestamp };
	}

	private pipeEngineLogs(child: ReturnType<typeof spawn>): void {
		let stdoutBuffer = '';
		let stderrBuffer = '';

		const emitLine = (line: string): void => {
			const engineLog = this.parseLogLine(line);
			if (engineLog) {
				this.notifyMainWindow('engine-log', engineLog);
			}
		};

		const handleChunk = (buffer: string, chunk: Buffer | string): string => {
			const accumulated = buffer + chunk.toString();
			const lines = accumulated.split(/\r?\n/);
			const incomplete = lines.pop() ?? '';
			lines.forEach(emitLine);
			return incomplete;
		};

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
	}

	public runEngine(pd: ProjectData, mapPath?: string): { success: boolean; error?: string } {
		try {
			if (this.engineProcess && !this.engineProcess.killed) {
				return { success: false, error: 'Engine is already running' };
			}

			const projectPath = this.fileSystemService.getProjectPath(pd);

			if (!this.fileSystemService.exists(projectPath)) {
				return { success: false, error: 'Engine directory does not exist' };
			}

			const platform = process.platform;
			let executableName: string;

			switch (platform) {
				case 'darwin':
					executableName = 'MonsterMakerEngineMac';
					break;
				case 'linux':
					executableName = 'MonsterMakerEngineLinux';
					break;
				default:
					return { success: false, error: `Unsupported platform: ${platform}` };
			}

			const executablePath = path.join(projectPath, executableName);

			if (!this.fileSystemService.exists(executablePath)) {
				return { success: false, error: `Executable not found: ${executablePath}` };
			}

			try {
				fs.chmodSync(executablePath, '755');
			} catch (chmodError) {
				console.warn(`Could not set executable permissions on ${executablePath}:`, chmodError);
			}

			const args: string[] = [];
			if (mapPath) {
				const resolvedMap = resolveContainedPath(projectPath, mapPath, { allowRoot: false });
				if (!resolvedMap.ok) {
					return { success: false, error: resolvedMap.error };
				}
				args.push(mapPath);
			}

			const child = spawn(executablePath, args, {
				cwd: projectPath,
				detached: false,
				stdio: ['pipe', 'pipe', 'pipe'],
			});

			this.engineProcess = child;
			this.pipeEngineLogs(child);

			child.on('exit', (code, signal) => {
				console.log(`Engine exited with code ${code} and signal ${signal}`);
				this.engineProcess = null;
				this.notifyMainWindow('engine-exited', {});
			});

			child.on('error', (error) => {
				console.error(`Engine process error: ${error}`);
				this.engineProcess = null;
				this.notifyMainWindow('engine-exited', {});
			});

			console.log(`Engine started: ${executablePath}`, mapPath ? `with map: ${mapPath}` : '');
			return { success: true };
		} catch (error) {
			console.error(`Error running engine: ${error}`);
			this.engineProcess = null;
			return { success: false, error: String(error) };
		}
	}

	public sendEngineCommand(command: 'PAUSE' | 'RESUME'): { success: boolean; error?: string } {
		if (!this.engineProcess || this.engineProcess.killed) {
			return { success: false, error: 'No engine process is running' };
		}
		if (!this.engineProcess.stdin) {
			return { success: false, error: 'Engine stdin is not available' };
		}
		try {
			this.engineProcess.stdin.write(command + '\n');
			return { success: true };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	public stopEngine(): { success: boolean; error?: string } {
		try {
			if (!this.engineProcess || this.engineProcess.killed) {
				return { success: false, error: 'No engine process is running' };
			}
			const killed = this.engineProcess.kill();

			if (killed) {
				console.log('Engine process killed successfully');
				this.engineProcess = null;
				return { success: true };
			} else {
				return { success: false, error: 'Failed to kill engine process' };
			}
		} catch (error) {
			console.error(`Error stopping engine: ${error}`);
			return { success: false, error: String(error) };
		}
	}
}
