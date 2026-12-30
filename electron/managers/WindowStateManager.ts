import * as fs from 'fs';
import * as path from 'path';
import { app, BrowserWindow, screen } from 'electron';

export interface WindowState {
	width: number;
	height: number;
	x?: number;
	y?: number;
	isMaximized: boolean;
}

export interface DisplayWorkArea {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface WindowStateManagerOptions {
	filePath?: string;
	minWidth?: number;
	minHeight?: number;
	defaultWidth?: number;
	defaultHeight?: number;
	debounceMs?: number;
	getDisplays?: () => Array<{ workArea: DisplayWorkArea }>;
}

const MIN_VISIBLE_X = 100;
const MIN_VISIBLE_Y = 50;

export class WindowStateManager {
	private readonly filePath: string;
	private readonly minWidth: number;
	private readonly minHeight: number;
	private readonly defaultWidth: number;
	private readonly defaultHeight: number;
	private readonly debounceMs: number;
	private readonly getDisplays: () => Array<{ workArea: DisplayWorkArea }>;

	constructor(options: WindowStateManagerOptions = {}) {
		this.minWidth = options.minWidth ?? 1400;
		this.minHeight = options.minHeight ?? 800;
		this.defaultWidth = options.defaultWidth ?? 1400;
		this.defaultHeight = options.defaultHeight ?? 800;
		this.debounceMs = options.debounceMs ?? 250;
		this.filePath = options.filePath ?? path.join(app.getPath('userData'), 'window-state.json');
		this.getDisplays = options.getDisplays ?? (() => screen.getAllDisplays());
	}

	private getDefaultState(): WindowState {
		return {
			width: Math.max(this.minWidth, this.defaultWidth),
			height: Math.max(this.minHeight, this.defaultHeight),
			isMaximized: false,
		};
	}

	private isVisibleOnAnyDisplay(bounds: {
		x: number;
		y: number;
		width: number;
		height: number;
	}): boolean {
		let displays: Array<{ workArea: DisplayWorkArea }>;
		try {
			displays = this.getDisplays();
		} catch {
			return false;
		}
		if (!Array.isArray(displays) || displays.length === 0) {
			return false;
		}
		return displays.some(({ workArea }) => {
			const overlapX =
				Math.min(bounds.x + bounds.width, workArea.x + workArea.width) -
				Math.max(bounds.x, workArea.x);
			const overlapY =
				Math.min(bounds.y + bounds.height, workArea.y + workArea.height) -
				Math.max(bounds.y, workArea.y);
			return overlapX >= MIN_VISIBLE_X && overlapY >= MIN_VISIBLE_Y;
		});
	}

	public loadState(): WindowState {
		const fallback = this.getDefaultState();
		if (!fs.existsSync(this.filePath)) {
			return fallback;
		}

		let parsed: unknown;
		try {
			const raw = fs.readFileSync(this.filePath, 'utf-8');
			parsed = JSON.parse(raw);
		} catch {
			return fallback;
		}

		if (!parsed || typeof parsed !== 'object') {
			return fallback;
		}

		const data = parsed as Record<string, unknown>;
		const rawWidth = typeof data.width === 'number' && Number.isFinite(data.width) ? data.width : fallback.width;
		const rawHeight =
			typeof data.height === 'number' && Number.isFinite(data.height) ? data.height : fallback.height;

		const width = Math.max(this.minWidth, Math.round(rawWidth));
		const height = Math.max(this.minHeight, Math.round(rawHeight));
		const isMaximized = typeof data.isMaximized === 'boolean' ? data.isMaximized : false;

		const state: WindowState = {
			width,
			height,
			isMaximized,
		};

		if (
			typeof data.x === 'number' &&
			Number.isFinite(data.x) &&
			typeof data.y === 'number' &&
			Number.isFinite(data.y)
		) {
			const x = Math.round(data.x);
			const y = Math.round(data.y);
			if (this.isVisibleOnAnyDisplay({ x, y, width, height })) {
				state.x = x;
				state.y = y;
			}
		}

		return state;
	}

	public saveState(state: WindowState): void {
		try {
			const dir = path.dirname(this.filePath);
			fs.mkdirSync(dir, { recursive: true });
			const payload = JSON.stringify(state, null, '\t');
			const tmpPath = `${this.filePath}.${process.pid}.tmp`;
			fs.writeFileSync(tmpPath, payload, 'utf-8');
			fs.renameSync(tmpPath, this.filePath);
		} catch (error) {
			console.warn('Failed to save window state:', error);
		}
	}

	public track(win: BrowserWindow, initialState?: WindowState): void {
		const currentState: WindowState = { ...(initialState ?? this.loadState()) };
		let saveTimer: ReturnType<typeof setTimeout> | null = null;

		const clearTimer = (): void => {
			if (saveTimer !== null) {
				clearTimeout(saveTimer);
				saveTimer = null;
			}
		};

		const captureNormalBounds = (): void => {
			if (win.isDestroyed() || win.isMaximized() || win.isMinimized()) {
				return;
			}
			const bounds = win.getBounds();
			currentState.width = Math.max(this.minWidth, Math.round(bounds.width));
			currentState.height = Math.max(this.minHeight, Math.round(bounds.height));
			currentState.x = Math.round(bounds.x);
			currentState.y = Math.round(bounds.y);
		};

		const scheduleSave = (): void => {
			clearTimer();
			saveTimer = setTimeout(() => {
				saveTimer = null;
				this.saveState(currentState);
			}, this.debounceMs);
		};

		const handleBoundsChange = (): void => {
			if (win.isDestroyed() || win.isMaximized() || win.isMinimized()) {
				return;
			}
			captureNormalBounds();
			scheduleSave();
		};

		const handleMaximize = (): void => {
			currentState.isMaximized = true;
			scheduleSave();
		};

		const handleUnmaximize = (): void => {
			currentState.isMaximized = false;
			captureNormalBounds();
			scheduleSave();
		};

		const handleClose = (): void => {
			clearTimer();
			if (!win.isDestroyed()) {
				currentState.isMaximized = win.isMaximized();
				if (!win.isMaximized() && !win.isMinimized()) {
					captureNormalBounds();
				}
			}
			this.saveState(currentState);
		};

		win.on('resize', handleBoundsChange);
		win.on('move', handleBoundsChange);
		win.on('maximize', handleMaximize);
		win.on('unmaximize', handleUnmaximize);
		win.on('close', handleClose);
	}
}
