import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { BrowserWindow } from 'electron';
import type { ProjectData } from '../../global/types/projectData';
import type FolderNode from '../../global/types/folderNode';

class MockWatcher extends EventEmitter {
	public close = vi.fn();
}

const mocks = vi.hoisted(() => ({
	watch: vi.fn(),
}));

vi.mock('chokidar', () => ({
	default: { watch: mocks.watch },
}));

import { ProjectWatcherManager } from '../managers/ProjectWatcherManager';
import { FileSystemService } from '../managers/FileSystemService';
import { FileSystemWatcher } from '../managers/FileSystemWatcher';

describe('ProjectWatcherManager', () => {
	let tempDir: string;
	let pd: ProjectData;
	let projectDir: string;
	let mockSend: ReturnType<typeof vi.fn>;
	let watcherInstances: MockWatcher[];
	let manager: ProjectWatcherManager;

	beforeEach(() => {
		tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-watcher-'));
		pd = { name: 'WatchTest', path: tempDir };
		projectDir = path.join(tempDir, pd.name);
		fs.mkdirSync(path.join(projectDir, 'resources', 'scripts'), { recursive: true });
		fs.writeFileSync(path.join(projectDir, 'resources', 'scripts', 'main.lua'), 'x');

		watcherInstances = [];
		mocks.watch.mockReset();
		mocks.watch.mockImplementation(() => {
			const w = new MockWatcher();
			watcherInstances.push(w);
			return w;
		});

		mockSend = vi.fn();
		const fsWatcher = new FileSystemWatcher();
		manager = new ProjectWatcherManager(new FileSystemService(), fsWatcher);
		manager.setMainWindow({ webContents: { send: mockSend } } as unknown as BrowserWindow);
	});

	afterEach(() => {
		fs.rmSync(tempDir, { recursive: true, force: true });
	});

	it('ignores missing directories without registering watchers', () => {
		manager.startWatching({ name: 'Missing', path: tempDir });
		manager.startWatchingFiles(pd, { name: 'Missing', path: 'nope' });
		expect(mocks.watch).not.toHaveBeenCalled();
	});

	it('ignores folder paths escaping the project directory', () => {
		const outsideDir = path.join(tempDir, 'Outside');
		fs.mkdirSync(outsideDir, { recursive: true });
		manager.startWatchingFiles(pd, { name: 'Outside', path: '../Outside' });
		expect(mocks.watch).not.toHaveBeenCalled();
	});

	it('watches directory structure and stops cleanly', () => {
		manager.startWatching(pd);
		expect(watcherInstances).toHaveLength(1);

		watcherInstances[0].emit('addDir');
		watcherInstances[0].emit('unlinkDir');
		expect(
			mockSend.mock.calls.filter(([ch]) => ch === 'directory-structure-changed')
		).toHaveLength(2);

		manager.stopWatching();
		expect(watcherInstances[0].close).toHaveBeenCalledTimes(1);
	});

	it('watches folder files and notifies only when relativeFilePath dirname matches', () => {
		const folder: FolderNode = { name: 'scripts', path: 'resources/scripts' };
		manager.startWatchingFiles(pd, folder);
		expect(watcherInstances).toHaveLength(1);

		manager.notifyFilesChangedIfWatched('resources/other/file.lua');
		expect(mockSend).not.toHaveBeenCalled();

		manager.notifyFilesChangedIfWatched('resources/scripts/main.lua');
		expect(mockSend).toHaveBeenCalledWith('files-changed', ['main.lua']);

		mockSend.mockClear();
		watcherInstances[0].emit('change');
		expect(mockSend).toHaveBeenCalledWith('files-changed', ['main.lua']);

		manager.stopWatchingFiles();
		expect(watcherInstances[0].close).toHaveBeenCalledTimes(1);

		mockSend.mockClear();
		manager.notifyFilesChangedIfWatched('resources/scripts/main.lua');
		expect(mockSend).not.toHaveBeenCalled();
	});

	it('skips notifications without throwing when mainWindow or webContents is destroyed', () => {
		const destroyedSend = vi.fn();
		manager.setMainWindow({
			isDestroyed: () => true,
			webContents: { send: destroyedSend, isDestroyed: () => false },
		} as unknown as BrowserWindow);

		manager.startWatching(pd);
		expect(() => watcherInstances[0].emit('addDir')).not.toThrow();
		expect(destroyedSend).not.toHaveBeenCalled();

		manager.setMainWindow({
			isDestroyed: () => false,
			webContents: { send: destroyedSend, isDestroyed: () => true },
		} as unknown as BrowserWindow);
		expect(() => watcherInstances[0].emit('unlinkDir')).not.toThrow();
		expect(destroyedSend).not.toHaveBeenCalled();
	});
});
