import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { BrowserWindow } from 'electron';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({
	app: {
		getPath: () => '/tmp/mock-userdata',
	},
	screen: {
		getAllDisplays: () => [{ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }],
	},
}));

import { WindowStateManager, type DisplayWorkArea } from '../managers/WindowStateManager';

type WindowListener = () => void;

function createMockWindow(initial: {
	bounds: { x: number; y: number; width: number; height: number };
	maximized?: boolean;
	minimized?: boolean;
}) {
	const listeners = new Map<string, WindowListener[]>();
	let bounds = { ...initial.bounds };
	let maximized = initial.maximized ?? false;
	let minimized = initial.minimized ?? false;
	let destroyed = false;

	const win = {
		on(event: string, listener: WindowListener) {
			const list = listeners.get(event) ?? [];
			list.push(listener);
			listeners.set(event, list);
			return win;
		},
		isDestroyed: () => destroyed,
		isMaximized: () => maximized,
		isMinimized: () => minimized,
		getBounds: () => ({ ...bounds }),
	};

	return {
		win: win as unknown as BrowserWindow,
		emit(event: string) {
			for (const listener of listeners.get(event) ?? []) {
				listener();
			}
		},
		setBounds(next: { x: number; y: number; width: number; height: number }) {
			bounds = { ...next };
		},
		setMaximized(next: boolean) {
			maximized = next;
		},
		setMinimized(next: boolean) {
			minimized = next;
		},
		setDestroyed(next: boolean) {
			destroyed = next;
		},
	};
}

describe('WindowStateManager', () => {
	let tempDir: string;
	let stateFile: string;
	const singleDisplay = (): Array<{ workArea: DisplayWorkArea }> => [
		{ workArea: { x: 0, y: 0, width: 1920, height: 1080 } },
	];

	beforeEach(() => {
		tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-winstate-'));
		stateFile = path.join(tempDir, 'window-state.json');
	});

	afterEach(() => {
		vi.useRealTimers();
		fs.rmSync(tempDir, { recursive: true, force: true });
	});

	it('returns defaults when state file is missing', () => {
		const manager = new WindowStateManager({
			filePath: stateFile,
			getDisplays: singleDisplay,
		});

		expect(manager.loadState()).toEqual({
			width: 1400,
			height: 800,
			isMaximized: false,
		});
	});

	it('returns defaults when state file contains corrupt JSON', () => {
		fs.writeFileSync(stateFile, '{ not valid json', 'utf-8');
		const manager = new WindowStateManager({
			filePath: stateFile,
			getDisplays: singleDisplay,
		});

		expect(manager.loadState()).toEqual({
			width: 1400,
			height: 800,
			isMaximized: false,
		});
	});

	it('saves and restores valid bounds and maximized state', () => {
		const manager = new WindowStateManager({
			filePath: stateFile,
			getDisplays: singleDisplay,
		});

		manager.saveState({
			width: 1600,
			height: 900,
			x: 120,
			y: 80,
			isMaximized: true,
		});

		expect(manager.loadState()).toEqual({
			width: 1600,
			height: 900,
			x: 120,
			y: 80,
			isMaximized: true,
		});
	});

	it('clamps dimensions below minWidth and minHeight', () => {
		fs.writeFileSync(
			stateFile,
			JSON.stringify({ width: 500, height: 300, x: 50, y: 50, isMaximized: false }),
			'utf-8'
		);

		const manager = new WindowStateManager({
			filePath: stateFile,
			minWidth: 1400,
			minHeight: 800,
			getDisplays: singleDisplay,
		});

		expect(manager.loadState()).toEqual({
			width: 1400,
			height: 800,
			x: 50,
			y: 50,
			isMaximized: false,
		});
	});

	it('drops x and y when saved position is off-screen on all displays', () => {
		fs.writeFileSync(
			stateFile,
			JSON.stringify({ width: 1440, height: 900, x: 3000, y: 100, isMaximized: false }),
			'utf-8'
		);

		const manager = new WindowStateManager({
			filePath: stateFile,
			getDisplays: singleDisplay,
		});

		const loaded = manager.loadState();
		expect(loaded).toEqual({
			width: 1440,
			height: 900,
			isMaximized: false,
		});
		expect(loaded.x).toBeUndefined();
		expect(loaded.y).toBeUndefined();
	});

	it('tracks resize/move with debounce, preserves normal bounds while maximized, and flushes on close', () => {
		vi.useFakeTimers();
		const manager = new WindowStateManager({
			filePath: stateFile,
			debounceMs: 250,
			getDisplays: singleDisplay,
		});

		const mock = createMockWindow({
			bounds: { x: 100, y: 60, width: 1500, height: 850 },
		});

		manager.track(mock.win, { width: 1400, height: 800, isMaximized: false });

		mock.setBounds({ x: 140, y: 90, width: 1620, height: 920 });
		mock.emit('resize');
		expect(fs.existsSync(stateFile)).toBe(false);

		vi.advanceTimersByTime(250);
		expect(manager.loadState()).toEqual({
			width: 1620,
			height: 920,
			x: 140,
			y: 90,
			isMaximized: false,
		});

		mock.setMaximized(true);
		mock.setBounds({ x: 0, y: 0, width: 1920, height: 1080 });
		mock.emit('maximize');
		mock.emit('resize');
		mock.emit('close');

		expect(manager.loadState()).toEqual({
			width: 1620,
			height: 920,
			x: 140,
			y: 90,
			isMaximized: true,
		});
	});
});
