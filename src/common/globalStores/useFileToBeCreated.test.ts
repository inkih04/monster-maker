/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useFileToBeCreatedStore } from './useFileToBeCreated';
import { useProjectStore } from '../../Project/ProjectConfigGState';

const mockSaveFile = vi.fn();
const mockToRelativePath = vi.fn();

(window as any).api = {
	saveFile: mockSaveFile,
	toRelativePath: mockToRelativePath,
};

describe('useFileToBeCreatedStore', () => {
	const project = { name: 'MyGame', path: '/proj', defaultTilesize: 16 };

	beforeEach(() => {
		vi.clearAllMocks();
		useProjectStore.setState({ currentProject: project });
		useFileToBeCreatedStore.getState().reset();
		mockToRelativePath.mockResolvedValue({ success: true, path: 'resources/ui' });
	});

	it('should have correct default state', () => {
		const state = useFileToBeCreatedStore.getState();
		expect(state.isOpen).toBe(false);
		expect(state.extension).toBe(null);
		expect(state.content).toBe(null);
		expect(state.lastFilePath).toBe(null);
	});

	it('should update content', () => {
		useFileToBeCreatedStore.getState().setContent('test content');
		expect(useFileToBeCreatedStore.getState().content).toBe('test content');
	});

	it('should reset state', () => {
		const store = useFileToBeCreatedStore.getState();
		store.setExtension('.ts');
		store.setContent('data');
		store.setOpen(true);

		store.reset();

		const state = useFileToBeCreatedStore.getState();
		expect(state.extension).toBe(null);
		expect(state.content).toBe(null);
	});

	describe('createFile execution', () => {
		it('should call saveFile with relative path and createDirs for standard files', async () => {
			mockToRelativePath.mockResolvedValue({ success: true, path: 'resources/data' });
			mockSaveFile.mockResolvedValue({ success: true });

			const store = useFileToBeCreatedStore.getState();
			store.setExtension('.txt');
			store.setContent('Hello World');

			const result = await store.createFile('test', '/proj/MyGame/resources/data');

			expect(mockToRelativePath).toHaveBeenCalledWith('/proj/MyGame/resources/data', project);
			expect(mockSaveFile).toHaveBeenCalledWith('resources/data/test.txt', 'Hello World', project, {
				createDirs: true,
			});
			expect(result.success).toBe(true);
			expect(useFileToBeCreatedStore.getState().extension).toBe(null);
		});

		it('should handle .ui file logic and asset creation via saveFile with createDirs', async () => {
			mockSaveFile.mockResolvedValue({ success: true });

			const store = useFileToBeCreatedStore.getState();
			store.setExtension('.ui');
			store.setContent('ID: __UI_NAME__');

			const result = await store.createFile('MyUI', '/proj/MyGame/resources/ui');

			expect(mockSaveFile).toHaveBeenNthCalledWith(
				1,
				'resources/ui/MyUI.ui',
				'ID: MyUI',
				project,
				{ createDirs: true }
			);
			expect(mockSaveFile).toHaveBeenNthCalledWith(
				2,
				'resources/ui/.MyUI/MyUI_HTML.rmli',
				expect.any(String),
				project,
				{ createDirs: true }
			);
			expect(mockSaveFile).toHaveBeenNthCalledWith(
				3,
				'resources/ui/.MyUI/MyUI_CSS.css',
				expect.any(String),
				project,
				{ createDirs: true }
			);
			expect(result.success).toBe(true);
		});

		it('should fail if selected folder is outside current project', async () => {
			mockToRelativePath.mockResolvedValue({
				success: false,
				error: 'Path is outside project directory',
			});

			const store = useFileToBeCreatedStore.getState();
			store.setExtension('.map');
			const result = await store.createFile('outside', '/other/dir');

			expect(result).toEqual({ success: false, error: 'Path is outside project directory' });
			expect(mockSaveFile).not.toHaveBeenCalled();
		});

		it('should not reset store if api call fails', async () => {
			mockSaveFile.mockResolvedValue({ success: false, error: 'Write error' });

			const store = useFileToBeCreatedStore.getState();
			store.setExtension('.json');

			const result = await store.createFile('data', '/proj/MyGame/resources/data');

			expect(result.success).toBe(false);
			expect(useFileToBeCreatedStore.getState().extension).toBe('.json');
		});
	});
});
