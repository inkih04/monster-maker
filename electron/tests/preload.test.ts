import { describe, it, expect, vi, beforeEach } from 'vitest';

type ExposedApi = Record<string, (...args: unknown[]) => unknown>;
type Listener = (...args: unknown[]) => void;

const mocks = vi.hoisted(() => {
	const listeners = new Map<string, Set<Listener>>();
	return {
		emit(channel: string, ...args: unknown[]) {
			for (const listener of listeners.get(channel) ?? []) {
				listener(...args);
			}
		},
		clearAll() {
			listeners.clear();
		},
		exposedApi: null as ExposedApi | null,
		ipcRenderer: {
			on: vi.fn((channel: string, listener: Listener) => {
				let set = listeners.get(channel);
				if (!set) {
					set = new Set();
					listeners.set(channel, set);
				}
				set.add(listener);
			}),
			removeListener: vi.fn((channel: string, listener: Listener) => {
				listeners.get(channel)?.delete(listener);
			}),
			removeAllListeners: vi.fn((channel?: string) => {
				if (channel) {
					listeners.delete(channel);
				} else {
					listeners.clear();
				}
			}),
			invoke: vi.fn(),
			send: vi.fn(),
		},
		contextBridge: {
			exposeInMainWorld: vi.fn((_name: string, api: ExposedApi) => {
				mocks.exposedApi = api;
			}),
		},
	};
});

vi.mock('electron', () => ({
	ipcRenderer: mocks.ipcRenderer,
	contextBridge: mocks.contextBridge,
}));

describe('preload subscription isolation', () => {
	beforeEach(async () => {
		vi.resetModules();
		mocks.clearAll();
		mocks.ipcRenderer.on.mockClear();
		mocks.ipcRenderer.removeListener.mockClear();
		mocks.ipcRenderer.removeAllListeners.mockClear();
		mocks.contextBridge.exposeInMainWorld.mockClear();
		mocks.exposedApi = null;
		await import('../preload');
	});

	it('removes only the unsubscribed listener without affecting sibling subscribers', () => {
		const api = mocks.exposedApi!;
		expect(api).toBeTruthy();

		const cases: Array<{
			method: string;
			channel: string;
			payload: unknown[];
		}> = [
			{ method: 'onFilesChanged', channel: 'files-changed', payload: [['a.lua']] },
			{ method: 'onSaveFile', channel: 'save-file', payload: [] },
			{
				method: 'onDirectoryStructureChanged',
				channel: 'directory-structure-changed',
				payload: [[{ name: 'resources', path: 'resources' }]],
			},
			{ method: 'onLanguageChange', channel: 'change-language', payload: ['es'] },
			{ method: 'onThemeChange', channel: 'change-theme', payload: ['dark'] },
			{ method: 'onCompileEngineRequest', channel: 'compile-engine-request', payload: [] },
			{
				method: 'onEngineLog',
				channel: 'engine-log',
				payload: [{ message: 'ok', level: 'info', timestamp: 1 }],
			},
			{
				method: 'onFileAction',
				channel: 'file-action',
				payload: ['open', { name: 'a.lua', path: 'resources/scripts/a.lua', type: 'script' }],
			},
			{
				method: 'onFolderAction',
				channel: 'folder-action',
				payload: ['create-folder', { name: 'scripts', path: 'resources/scripts' }],
			},
		];

		for (const { method, channel, payload } of cases) {
			const sub1 = vi.fn();
			const sub2 = vi.fn();

			const unsub1 = api[method](sub1) as () => void;
			const unsub2 = api[method](sub2) as () => void;

			mocks.emit(channel, {}, ...payload);
			expect(sub1).toHaveBeenCalledTimes(1);
			expect(sub1).toHaveBeenCalledWith(...payload);
			expect(sub2).toHaveBeenCalledTimes(1);
			expect(sub2).toHaveBeenCalledWith(...payload);

			unsub1();
			sub1.mockClear();
			sub2.mockClear();

			mocks.emit(channel, {}, ...payload);
			expect(sub1).not.toHaveBeenCalled();
			expect(sub2).toHaveBeenCalledTimes(1);
			expect(sub2).toHaveBeenCalledWith(...payload);

			unsub2();
			expect(mocks.ipcRenderer.removeAllListeners).not.toHaveBeenCalled();
		}
	});
});
