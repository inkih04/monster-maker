/* eslint-disable @typescript-eslint/no-explicit-any */
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useFileRename } from './useFileRename';
import { useProjectStore } from '../../Project/ProjectConfigGState';
import { useFolderStore } from '../../common/globalStores/useFolderStore';
import { useNotify } from '../../common/components/toast/ToastContext';
import type { FileItem } from '../../../global/types/fileItem';

vi.mock('react-i18next', () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../../Project/ProjectConfigGState', () => ({ useProjectStore: vi.fn() }));
vi.mock('../../common/globalStores/useFolderStore', () => ({ useFolderStore: vi.fn() }));
vi.mock('../../common/components/toast/ToastContext', () => ({ useNotify: vi.fn() }));

const mockRenameFile = vi.fn();
(window as any).api = {
	renameFile: mockRenameFile,
};

describe('useFileRename (baseline)', () => {
	const mockNotify = vi.fn();
	const project = { name: 'MyGame', path: '/proj' };

	beforeEach(() => {
		vi.clearAllMocks();
		(useNotify as any).mockReturnValue({ notify: mockNotify });
		(useProjectStore as any).mockImplementation((selector: any) =>
			selector({ currentProject: project })
		);
		(useFolderStore as any).mockImplementation((selector: any) =>
			selector({ selectedFolder: { name: 'scripts', path: 'resources/scripts' } })
		);
		mockRenameFile.mockResolvedValue({ success: true });
	});

	it('renames a file on Enter and resets renaming state', async () => {
		const file: FileItem = { name: 'hero', path: 'hero.lua', type: 'script' };
		const { result } = renderHook(() => useFileRename());

		act(() => {
			result.current.startRename(file);
		});
		act(() => {
			result.current.setNewFileName('villain');
		});

		await act(async () => {
			await result.current.handleRenameKeyDown(
				{ key: 'Enter', preventDefault: vi.fn() } as any,
				file
			);
		});

		expect(mockRenameFile).toHaveBeenCalledWith('resources/scripts/hero.lua', 'villain', project);
		expect(result.current.renamingFile).toBeNull();
		expect(result.current.newFileName).toBe('');
		expect(mockNotify).not.toHaveBeenCalled();
	});

	it('shows warning toast when renaming a tilemap', async () => {
		const file: FileItem = { name: 'town', path: 'town.map', type: 'tilemap' };
		const { result } = renderHook(() => useFileRename());

		act(() => {
			result.current.startRename(file);
		});
		act(() => {
			result.current.setNewFileName('city');
		});

		await act(async () => {
			await result.current.handleRenameKeyDown(
				{ key: 'Enter', preventDefault: vi.fn() } as any,
				file
			);
		});

		expect(mockNotify).toHaveBeenCalledWith(
			'engine.notifications.warning_title',
			'engine.notifications.rename_map_warning',
			'error',
			2000
		);
		expect(mockRenameFile).toHaveBeenCalledWith('resources/scripts/town.map', 'city', project);
	});

	it('cancels rename on Escape without calling API', async () => {
		const file: FileItem = { name: 'hero', path: 'hero.lua', type: 'script' };
		const { result } = renderHook(() => useFileRename());

		act(() => {
			result.current.startRename(file);
		});
		await act(async () => {
			await result.current.handleRenameKeyDown(
				{ key: 'Escape', preventDefault: vi.fn() } as any,
				file
			);
		});

		expect(mockRenameFile).not.toHaveBeenCalled();
		expect(result.current.renamingFile).toBeNull();
	});
});
