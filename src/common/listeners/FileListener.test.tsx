/* eslint-disable @typescript-eslint/no-explicit-any */
import { render, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FileListener } from './FileListener';
import { useFileToBeCreatedStore } from '../globalStores/useFileToBeCreated';
import { useMapStore } from '../../Map/MapGState';
import { useProjectStore } from '../../Project/ProjectConfigGState';
import { useFolderStore } from '../globalStores/useFolderStore';
import { useTileSetStore } from '../../Tileset/TileSetGState';
import { useEngineStore } from '../../ToolBar/EngineGState';
import { useCodeEditorStore } from '../../CodeEditor/CodeEditorGState';
import { useNotify } from '../components/toast/ToastContext';
import { useAddFileStore } from '../globalStores/useAddFileStore';

vi.mock('react-i18next', () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../globalStores/useFileToBeCreated', () => ({ useFileToBeCreatedStore: vi.fn() }));
vi.mock('../../Map/MapGState', () => ({ useMapStore: vi.fn() }));
vi.mock('../../Project/ProjectConfigGState', () => ({ useProjectStore: vi.fn() }));
vi.mock('../globalStores/useFolderStore', () => ({ useFolderStore: vi.fn() }));
vi.mock('../../Tileset/TileSetGState', () => ({ useTileSetStore: vi.fn() }));
vi.mock('../../ToolBar/EngineGState', () => ({ useEngineStore: vi.fn() }));
vi.mock('../../CodeEditor/CodeEditorGState', () => ({ useCodeEditorStore: vi.fn() }));
vi.mock('../components/toast/ToastContext', () => ({ useNotify: vi.fn() }));

let onSaveCallback: (() => Promise<void> | void) | null = null;
let onAddNewFileCallback: (() => void) | null = null;
let onCompileEngineCallback: (() => void) | null = null;
let onBuildFinishedCallback: ((result: { success: boolean; error?: string }) => void) | null = null;
const noopUnsub = () => () => {};
const mockSaveFile = vi.fn();
const mockCompileEngine = vi.fn();

(window as any).api = {
	saveFile: mockSaveFile,
	compileEngine: mockCompileEngine,
	onExportMapRequest: noopUnsub,
	onCompressMapsRequest: noopUnsub,
	onDecompressMapsRequest: noopUnsub,
	onCreateNewFile: noopUnsub,
	onCompileEngineRequest: vi.fn((cb: () => void) => {
		onCompileEngineCallback = cb;
		return () => {
			onCompileEngineCallback = null;
		};
	}),
	onEngineBuildFinished: vi.fn((cb: (result: { success: boolean; error?: string }) => void) => {
		onBuildFinishedCallback = cb;
		return () => {
			onBuildFinishedCallback = null;
		};
	}),
	onAddNewFile: vi.fn((cb: () => void) => {
		onAddNewFileCallback = cb;
		return () => {
			onAddNewFileCallback = null;
		};
	}),
	onCloseProject: noopUnsub,
	onSaveFile: vi.fn((cb: () => Promise<void> | void) => {
		onSaveCallback = cb;
		return () => {
			onSaveCallback = null;
		};
	}),
};

describe('FileListener onSaveFile (baseline)', () => {
	const project = { name: 'MyGame', path: '/proj', defaultTilesize: 16 };
	const mockSetIsDirty = vi.fn();
	const mockMarkSaved = vi.fn();
	const mockMarkUiSaved = vi.fn();
	const mockSetOpen = vi.fn();
	const mockSetExtension = vi.fn();
	const mockSetContent = vi.fn();

	const mockStartCompiling = vi.fn();
	const mockFinishCompiling = vi.fn();
	const mockNotify = vi.fn();
	const engineState: any = {
		editorMode: 'map',
		codeEditorMode: null,
		isCompiling: false,
		isRunning: false,
		startCompiling: mockStartCompiling,
		finishCompiling: mockFinishCompiling,
		reset: vi.fn(),
	};
	const codeState: any = {
		openFile: null,
		openUiFile: null,
		markSaved: mockMarkSaved,
		markUiSaved: mockMarkUiSaved,
	};

	beforeEach(() => {
		vi.clearAllMocks();
		onSaveCallback = null;
		onAddNewFileCallback = null;
		onCompileEngineCallback = null;
		onBuildFinishedCallback = null;
		useAddFileStore.getState().close();
		engineState.editorMode = 'map';
		engineState.codeEditorMode = null;
		engineState.isCompiling = false;
		engineState.isRunning = false;
		codeState.openFile = null;
		codeState.openUiFile = null;

		(useNotify as any).mockReturnValue({ notify: mockNotify });
		mockCompileEngine.mockResolvedValue({ success: true });
		(useProjectStore as any).mockImplementation((sel: any) =>
			sel({ currentProject: project, reset: vi.fn() })
		);
		(useFolderStore as any).mockImplementation((sel: any) => sel({ reset: vi.fn() }));
		(useFolderStore as any).getState = vi.fn(() => ({
			selectedFolder: { name: 'scripts', path: 'resources/scripts' },
		}));
		(useTileSetStore as any).mockImplementation((sel: any) => sel({ reset: vi.fn() }));
		(useFileToBeCreatedStore as any).mockImplementation((sel: any) =>
			sel({ setOpen: mockSetOpen, setExtension: mockSetExtension, setContent: mockSetContent })
		);
		(useMapStore as any).mockImplementation((sel: any) =>
			sel({
				mapRelativePath: 'resources/maps/data/town.map',
				exportToEngineFormat: () => '{"map":1}',
				setIsDirty: mockSetIsDirty,
				reset: vi.fn(),
			})
		);
		(useEngineStore as any).mockImplementation((sel: any) => sel(engineState));
		(useEngineStore as any).getState = vi.fn(() => engineState);
		(useCodeEditorStore as any).getState = vi.fn(() => codeState);
		mockSaveFile.mockResolvedValue({ success: true });
	});

	it('saves active map in map mode and clears dirty flag', async () => {
		render(<FileListener />);

		await act(async () => {
			await onSaveCallback?.();
		});

		expect(mockSaveFile).toHaveBeenCalledWith('resources/maps/data/town.map', '{"map":1}', project);
		expect(mockSetIsDirty).toHaveBeenCalledWith(false);
	});

	it('saves single and json files in code editor mode', async () => {
		engineState.editorMode = 'code';
		engineState.codeEditorMode = 'single';
		codeState.openFile = { relativePath: 'resources/scripts/a.lua', content: 'print(1)' };

		render(<FileListener />);
		await act(async () => {
			await onSaveCallback?.();
		});
		expect(mockSaveFile).toHaveBeenCalledWith('resources/scripts/a.lua', 'print(1)', project);
		expect(mockMarkSaved).toHaveBeenCalledTimes(1);

		mockSaveFile.mockClear();
		engineState.codeEditorMode = 'json';
		codeState.openFile = { relativePath: 'resources/data/items.data', content: '{}' };
		await act(async () => {
			await onSaveCallback?.();
		});
		expect(mockSaveFile).toHaveBeenCalledWith('resources/data/items.data', '{}', project);
		expect(mockMarkSaved).toHaveBeenCalledTimes(2);
	});

	it('saves html, css, and .ui descriptor in duo mode', async () => {
		engineState.editorMode = 'code';
		engineState.codeEditorMode = 'duo';
		codeState.openUiFile = {
			rmliPath: 'resources/ui/menu.ui',
			htmlPath: 'resources/ui/.menu/menu_HTML.rmli',
			cssPath: 'resources/ui/.menu/menu_CSS.css',
			htmlContent: '<rml/>',
			cssContent: 'body {}',
			scriptPath: null,
		};

		render(<FileListener />);
		await act(async () => {
			await onSaveCallback?.();
		});

		expect(mockSaveFile).toHaveBeenCalledWith(
			'resources/ui/.menu/menu_HTML.rmli',
			'<rml/>',
			project
		);
		expect(mockSaveFile).toHaveBeenCalledWith(
			'resources/ui/.menu/menu_CSS.css',
			'body {}',
			project
		);
		expect(mockSaveFile).toHaveBeenCalledWith(
			'resources/ui/menu.ui',
			expect.stringContaining('"htmlPath": "resources/ui/.menu/menu_HTML.rmli"'),
			project
		);
		expect(mockMarkUiSaved).toHaveBeenCalledTimes(1);
	});

	it('opens AddFile store (and not CreateFile store) on add-new-file event', () => {
		render(<FileListener />);

		act(() => {
			onAddNewFileCallback?.();
		});

		expect(useAddFileStore.getState().isOpen).toBe(true);
		expect(mockSetOpen).not.toHaveBeenCalled();
	});

	it('opens build terminal, triggers compileEngine, and handles build completion notification', async () => {
		vi.useFakeTimers();
		try {
			render(<FileListener />);

			act(() => {
				onCompileEngineCallback?.();
			});

			expect(mockStartCompiling).toHaveBeenCalledTimes(1);
			expect(mockNotify).toHaveBeenCalledWith(
				'engine.notifications.title',
				'engine.notifications.compile_start',
				'success'
			);

			await act(async () => {
				vi.runOnlyPendingTimers();
			});
			expect(mockCompileEngine).toHaveBeenCalledWith(project);

			act(() => {
				onBuildFinishedCallback?.({ success: true });
			});
			expect(mockFinishCompiling).toHaveBeenCalledWith(true);
			expect(mockNotify).toHaveBeenCalledWith(
				'engine.notifications.title',
				'engine.notifications.compile_success',
				'success',
				4000
			);
		} finally {
			vi.useRealTimers();
		}
	});
});
