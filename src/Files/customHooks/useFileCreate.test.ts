/* eslint-disable @typescript-eslint/no-explicit-any */
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useFileCreate } from './useFileCreate';
import { useProjectStore } from '../../Project/ProjectConfigGState';
import { useFolderStore } from '../../common/globalStores/useFolderStore';
import { useEngineConfigStore } from '../../Tagger/useEngineConfigStore';
import { useNotify } from '../../common/components/toast/ToastContext';

vi.mock('react-i18next', () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('../../Project/ProjectConfigGState', () => ({ useProjectStore: vi.fn() }));
vi.mock('../../common/globalStores/useFolderStore', () => ({ useFolderStore: vi.fn() }));
vi.mock('../../Tagger/useEngineConfigStore', () => ({ useEngineConfigStore: vi.fn() }));
vi.mock('../../common/components/toast/ToastContext', () => ({ useNotify: vi.fn() }));

let inlineCallback: ((fileType: 'map' | 'prefab' | 'script' | 'ui' | 'dialog' | 'data') => void) | null =
	null;

const mockSaveFile = vi.fn();
const mockOnCreateFileInline = vi.fn((cb) => {
	inlineCallback = cb;
	return () => {
		inlineCallback = null;
	};
});

(window as any).api = {
	saveFile: mockSaveFile,
	onCreateFileInline: mockOnCreateFileInline,
};

describe('useFileCreate', () => {
	const mockNotify = vi.fn();
	const mockSaveTags = vi.fn();
	const project = { name: 'MyGame', path: '/proj', defaultTilesize: 32 };

	beforeEach(() => {
		vi.clearAllMocks();
		inlineCallback = null;
		(useNotify as any).mockReturnValue({ notify: mockNotify });
		(useProjectStore as any).mockImplementation((selector: any) =>
			selector({ currentProject: project })
		);
		(useFolderStore as any).mockImplementation((selector: any) =>
			selector({ selectedFolder: { name: 'scripts', path: 'resources/scripts' } })
		);
		(useEngineConfigStore as any).mockImplementation((selector: any) =>
			selector({
				tags: { existing: 'resources/scripts/existing.lua' },
				saveTags: mockSaveTags,
			})
		);
		mockSaveFile.mockResolvedValue({ success: true });
	});

	it('creates a .lua script via unified saveFile and registers its tag', async () => {
		const { result } = renderHook(() => useFileCreate());

		act(() => {
			inlineCallback?.('script');
		});
		act(() => {
			result.current.setNewFileName('hero');
		});

		await act(async () => {
			await result.current.handleCreateKeyDown({
				key: 'Enter',
				preventDefault: vi.fn(),
			} as any);
		});

		expect(mockSaveFile).toHaveBeenCalledWith(
			'resources/scripts/hero.lua',
			expect.any(String),
			project,
			{ createDirs: true }
		);
		expect(mockSaveTags).toHaveBeenCalledWith(project, {
			existing: 'resources/scripts/existing.lua',
			hero: 'resources/scripts/hero.lua',
		});
		expect(result.current.creatingFileType).toBeNull();
	});

	it('creates a .map file with project default tilesize', async () => {
		(useFolderStore as any).mockImplementation((selector: any) =>
			selector({ selectedFolder: { name: 'data', path: 'resources/maps/data' } })
		);
		const { result } = renderHook(() => useFileCreate());

		act(() => {
			inlineCallback?.('map');
		});
		act(() => {
			result.current.setNewFileName('town.map');
		});

		await act(async () => {
			await result.current.handleCreateKeyDown({
				key: 'Enter',
				preventDefault: vi.fn(),
			} as any);
		});

		expect(mockSaveFile).toHaveBeenCalledWith(
			'resources/maps/data/town.map',
			expect.stringContaining('"tileSize": 32'),
			project,
			{ createDirs: true }
		);
		expect(mockSaveTags).toHaveBeenCalledWith(project, {
			existing: 'resources/scripts/existing.lua',
			town: 'resources/maps/data/town.map',
		});
	});

	it('creates a .ui descriptor along with hidden HTML and CSS files and registers its tag', async () => {
		(useFolderStore as any).mockImplementation((selector: any) =>
			selector({ selectedFolder: { name: 'ui', path: 'resources/ui' } })
		);
		const { result } = renderHook(() => useFileCreate());

		act(() => {
			inlineCallback?.('ui');
		});
		act(() => {
			result.current.setNewFileName('menu');
		});

		await act(async () => {
			await result.current.handleCreateKeyDown({
				key: 'Enter',
				preventDefault: vi.fn(),
			} as any);
		});

		expect(mockSaveFile).toHaveBeenCalledTimes(3);
		expect(mockSaveFile).toHaveBeenNthCalledWith(
			1,
			'resources/ui/menu.ui',
			expect.stringContaining('resources/ui/.menu/menu_HTML.rmli'),
			project,
			{ createDirs: true }
		);
		expect(mockSaveFile).toHaveBeenNthCalledWith(
			2,
			'resources/ui/.menu/menu_HTML.rmli',
			expect.any(String),
			project,
			{ createDirs: true }
		);
		expect(mockSaveFile).toHaveBeenNthCalledWith(
			3,
			'resources/ui/.menu/menu_CSS.css',
			expect.any(String),
			project,
			{ createDirs: true }
		);
		expect(mockSaveTags).toHaveBeenCalledWith(project, {
			existing: 'resources/scripts/existing.lua',
			menu: 'resources/ui/menu.ui',
		});
	});

	it('notifies error and does not register tag when saving fails', async () => {
		mockSaveFile.mockResolvedValueOnce({ success: false, error: 'Disk full' });
		const { result } = renderHook(() => useFileCreate());

		act(() => {
			inlineCallback?.('script');
		});
		act(() => {
			result.current.setNewFileName('broken');
		});

		await act(async () => {
			await result.current.handleCreateKeyDown({
				key: 'Enter',
				preventDefault: vi.fn(),
			} as any);
		});

		expect(mockNotify).toHaveBeenCalledWith('engine.notifications.error_title', 'Disk full', 'error');
		expect(mockSaveTags).not.toHaveBeenCalled();
	});
});
