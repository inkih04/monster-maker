import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { BrowserWindow } from 'electron';
import type { ProjectData } from '../../global/types/projectData';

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

const mocks = vi.hoisted(() => ({
	spawn: vi.fn(),
}));

vi.mock('child_process', () => ({
	spawn: mocks.spawn,
}));

import { EngineProcessManager } from '../managers/EngineProcessManager';
import { FileSystemService } from '../managers/FileSystemService';

describe('EngineProcessManager', () => {
	let tempDir: string;
	let pd: ProjectData;
	let exePath: string;
	let mockSend: ReturnType<typeof vi.fn>;
	let manager: EngineProcessManager;
	let originalPlatform: PropertyDescriptor | undefined;

	beforeEach(() => {
		tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-engine-proc-'));
		pd = { name: 'ProcGame', path: tempDir };
		const projectDir = path.join(tempDir, pd.name);
		fs.mkdirSync(projectDir, { recursive: true });
		exePath = path.join(projectDir, 'MonsterMakerEngineLinux');
		fs.writeFileSync(exePath, 'bin');

		mocks.spawn.mockReset();
		mockSend = vi.fn();
		manager = new EngineProcessManager(new FileSystemService());
		manager.setMainWindow({ webContents: { send: mockSend } } as unknown as BrowserWindow);

		originalPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
		Object.defineProperty(process, 'platform', { value: 'linux', configurable: true });
	});

	afterEach(() => {
		if (originalPlatform) {
			Object.defineProperty(process, 'platform', originalPlatform);
		}
		fs.rmSync(tempDir, { recursive: true, force: true });
		vi.restoreAllMocks();
	});

	it('rejects missing directory, missing executable, and unsupported platform', () => {
		expect(manager.runEngine({ name: 'Missing', path: tempDir })).toEqual({
			success: false,
			error: 'Engine directory does not exist',
		});

		fs.unlinkSync(exePath);
		expect(manager.runEngine(pd).success).toBe(false);

		Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });
		expect(manager.runEngine(pd)).toEqual({
			success: false,
			error: 'Unsupported platform: win32',
		});
	});

	it('rejects mapPath escaping the project directory', () => {
		expect(manager.runEngine(pd, '../../outside.map')).toEqual({
			success: false,
			error: 'Path escapes project directory',
		});
		expect(mocks.spawn).not.toHaveBeenCalled();
	});

	it('selects macOS executable on darwin', () => {
		Object.defineProperty(process, 'platform', { value: 'darwin', configurable: true });
		const macExe = path.join(tempDir, pd.name, 'MonsterMakerEngineMac');
		fs.writeFileSync(macExe, 'bin');
		mocks.spawn.mockReturnValue(new MockChildProcess());

		expect(manager.runEngine(pd)).toEqual({ success: true });
		expect(mocks.spawn).toHaveBeenCalledWith(macExe, [], expect.any(Object));
	});

	it('streams chunked logs across stdout and stderr and handles end flush', () => {
		const child = new MockChildProcess();
		mocks.spawn.mockReturnValue(child);
		expect(manager.runEngine(pd, 'maps/a.map')).toEqual({ success: true });

		child.stdout.emit('data', Buffer.from('[ENGINE] Hello '));
		child.stdout.emit('data', Buffer.from('world\n[ENGINE][WARN] Careful\r\n\n'));
		child.stderr.emit('data', Buffer.from('[ENGINE][ERROR] Bad\nplain lua'));
		child.stderr.emit('end');

		const logs = mockSend.mock.calls
			.filter(([ch]) => ch === 'engine-log')
			.map(([, payload]) => ({ level: payload.level, message: payload.message }));

		expect(logs).toEqual([
			{ level: 'info', message: 'Hello world' },
			{ level: 'warn', message: 'Careful' },
			{ level: 'error', message: 'Bad' },
			{ level: 'lua', message: 'plain lua' },
		]);
	});

	it('prevents concurrent run, sends commands, handles kill failure, and emits engine-exited', () => {
		const child = new MockChildProcess();
		mocks.spawn.mockReturnValue(child);
		expect(manager.runEngine(pd)).toEqual({ success: true });
		expect(manager.runEngine(pd)).toEqual({
			success: false,
			error: 'Engine is already running',
		});

		expect(manager.sendEngineCommand('PAUSE')).toEqual({ success: true });
		expect(child.stdin?.write).toHaveBeenCalledWith('PAUSE\n');

		child.kill.mockReturnValueOnce(false);
		expect(manager.stopEngine()).toEqual({
			success: false,
			error: 'Failed to kill engine process',
		});

		child.emit('exit', 0, null);
		expect(mockSend).toHaveBeenCalledWith('engine-exited', {});
		expect(manager.stopEngine()).toEqual({
			success: false,
			error: 'No engine process is running',
		});
	});

	it('warns without throwing when mainWindow is not set', () => {
		const orphanManager = new EngineProcessManager(new FileSystemService());
		const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const child = new MockChildProcess();
		mocks.spawn.mockReturnValue(child);

		expect(orphanManager.runEngine(pd)).toEqual({ success: true });
		child.stdout.emit('data', Buffer.from('[ENGINE] hi\n'));
		expect(warnSpy).toHaveBeenCalled();
	});

	it('skips notifications without throwing when mainWindow or webContents is destroyed', () => {
		const destroyedSend = vi.fn();
		manager.setMainWindow({
			isDestroyed: () => true,
			webContents: { send: destroyedSend, isDestroyed: () => false },
		} as unknown as BrowserWindow);

		const child = new MockChildProcess();
		mocks.spawn.mockReturnValue(child);
		expect(manager.runEngine(pd)).toEqual({ success: true });
		expect(() => child.stdout.emit('data', Buffer.from('[ENGINE] late log\n'))).not.toThrow();
		expect(destroyedSend).not.toHaveBeenCalled();
	});
});
