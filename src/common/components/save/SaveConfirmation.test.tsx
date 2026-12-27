/* eslint-disable @typescript-eslint/no-explicit-any */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import SaveConfirmation from './SaveConfirmation';
import { useMapStore } from '../../../Map/MapGState';
import { useProjectStore } from '../../../Project/ProjectConfigGState';
import { useFileToBeCreatedStore } from '../../globalStores/useFileToBeCreated';
import { useEngineStore } from '../../../ToolBar/EngineGState';
import { useCodeEditorStore } from '../../../CodeEditor/CodeEditorGState';

vi.mock('react-i18next', () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../../../Map/MapGState', () => ({ useMapStore: vi.fn() }));
vi.mock('../../../Project/ProjectConfigGState', () => ({ useProjectStore: vi.fn() }));
vi.mock('../../globalStores/useFileToBeCreated', () => ({ useFileToBeCreatedStore: vi.fn() }));
vi.mock('../../../ToolBar/EngineGState', () => ({ useEngineStore: vi.fn() }));
vi.mock('../../../CodeEditor/CodeEditorGState', () => ({ useCodeEditorStore: vi.fn() }));

const mockSaveFile = vi.fn();

(window as any).api = {
	saveFile: mockSaveFile,
};

describe('SaveConfirmation (baseline)', () => {
	const project = { name: 'MyGame', path: '/proj' };
	const mockOnConfirm = vi.fn();
	const mockOnOpenChange = vi.fn();
	const mockMarkSaved = vi.fn();
	const mockMarkUiSaved = vi.fn();
	const mockSetOpen = vi.fn();
	const mockSetExtension = vi.fn();
	const mockSetContent = vi.fn();
	const mockSetOnOpenChange = vi.fn();
	const mockReset = vi.fn();

	const setupStores = ({
		editorMode = 'map',
		codeEditorMode = null,
		mapRelativePath = 'resources/maps/data/town.map',
		openFile = null,
		openUiFile = null,
	}: {
		editorMode?: string;
		codeEditorMode?: string | null;
		mapRelativePath?: string | null;
		openFile?: any;
		openUiFile?: any;
	}) => {
		(useProjectStore as any).mockImplementation((sel: any) => sel({ currentProject: project }));
		(useMapStore as any).mockImplementation((sel: any) =>
			sel({ mapRelativePath, exportToEngineFormat: () => '{"map":true}' })
		);
		(useEngineStore as any).mockImplementation((sel: any) =>
			sel({ editorMode, codeEditorMode })
		);
		(useCodeEditorStore as any).mockImplementation((sel: any) =>
			sel({
				openFile,
				openUiFile,
				markSaved: mockMarkSaved,
				markUiSaved: mockMarkUiSaved,
			})
		);
		(useFileToBeCreatedStore as any).mockImplementation((sel: any) =>
			sel({
				setOpen: mockSetOpen,
				setExtension: mockSetExtension,
				setContent: mockSetContent,
				setOnOpenChange: mockSetOnOpenChange,
				reset: mockReset,
			})
		);
	};

	beforeEach(() => {
		vi.clearAllMocks();
		mockSaveFile.mockResolvedValue({ success: true });
	});

	it('saves existing map via window.api.saveFile', async () => {
		setupStores({ editorMode: 'map', mapRelativePath: 'resources/maps/data/town.map' });
		render(<SaveConfirmation open={true} onOpenChange={mockOnOpenChange} onConfirm={mockOnConfirm} />);

		fireEvent.click(screen.getByText('saveConfirm'));

		await waitFor(() => {
			expect(mockSaveFile).toHaveBeenCalledWith(
				'resources/maps/data/town.map',
				'{"map":true}',
				project
			);
			expect(mockOnConfirm).toHaveBeenCalled();
			expect(mockOnOpenChange).toHaveBeenCalledWith(false);
		});
	});

	it('opens CreateFile dialog when map has no relative path yet', async () => {
		setupStores({ editorMode: 'map', mapRelativePath: null });
		render(<SaveConfirmation open={true} onOpenChange={mockOnOpenChange} onConfirm={mockOnConfirm} />);

		fireEvent.click(screen.getByText('saveConfirm'));

		await waitFor(() => {
			expect(mockReset).toHaveBeenCalled();
			expect(mockSetExtension).toHaveBeenCalledWith('.map');
			expect(mockSetContent).toHaveBeenCalledWith('{"map":true}');
			expect(mockSetOpen).toHaveBeenCalledWith(true);
			expect(mockOnOpenChange).toHaveBeenCalledWith(false);
		});
	});

	it('saves single code file via window.api.saveFile', async () => {
		setupStores({
			editorMode: 'code',
			codeEditorMode: 'single',
			openFile: { relativePath: 'resources/scripts/hero.lua', content: 'return 1' },
		});
		render(<SaveConfirmation open={true} onOpenChange={mockOnOpenChange} onConfirm={mockOnConfirm} />);

		fireEvent.click(screen.getByText('saveConfirm'));

		await waitFor(() => {
			expect(mockSaveFile).toHaveBeenCalledWith('resources/scripts/hero.lua', 'return 1', project);
			expect(mockMarkSaved).toHaveBeenCalled();
			expect(mockOnConfirm).toHaveBeenCalled();
		});
	});

	it('saves duo (.ui) html and css files via window.api.saveFile with currentProject', async () => {
		setupStores({
			editorMode: 'code',
			codeEditorMode: 'duo',
			openUiFile: {
				rmliPath: 'resources/ui/menu.ui',
				htmlPath: 'resources/ui/.menu/menu_HTML.rmli',
				cssPath: 'resources/ui/.menu/menu_CSS.css',
				htmlContent: '<rml/>',
				cssContent: 'body {}',
			},
		});
		render(<SaveConfirmation open={true} onOpenChange={mockOnOpenChange} onConfirm={mockOnConfirm} />);

		fireEvent.click(screen.getByText('saveConfirm'));

		await waitFor(() => {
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
			expect(mockMarkUiSaved).toHaveBeenCalled();
			expect(mockOnConfirm).toHaveBeenCalled();
		});
	});
});
