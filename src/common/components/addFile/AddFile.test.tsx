/* eslint-disable @typescript-eslint/no-explicit-any */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import AddFile from './AddFile';
import { useAddFileStore } from '../../globalStores/useAddFileStore';
import { useFolderStore } from '../../globalStores/useFolderStore';
import { useProjectStore } from '../../../Project/ProjectConfigGState';

vi.mock('react-i18next', () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const mockSelectFile = vi.fn();
const mockCopyExternalFile = vi.fn();

(window as any).api = {
	selectFile: mockSelectFile,
	copyExternalFile: mockCopyExternalFile,
};

describe('AddFile modal', () => {
	const project = { name: 'MyGame', path: '/proj' };
	const folder = { name: 'sprites', path: 'resources/sprites' };

	beforeEach(() => {
		vi.clearAllMocks();
		useAddFileStore.getState().open();
		useProjectStore.setState({ currentProject: project });
		useFolderStore.getState().setSelectedFolder(folder);
	});

	it('renders dedicated Add File title and current destination folder', () => {
		render(<AddFile />);
		expect(screen.getByText('addFileTitle')).toBeInTheDocument();
		expect(screen.getByText('resources/sprites')).toBeInTheDocument();
		expect(screen.getByText('add')).toBeDisabled();
	});

	it('picks any file from disk, auto-fills base name when empty, copies into open folder, and sets focus', async () => {
		mockSelectFile.mockResolvedValueOnce({ success: true, path: '/home/user/player_idle.png' });
		mockCopyExternalFile.mockResolvedValueOnce({
			success: true,
			relativePath: 'resources/sprites/hero.png',
			fileName: 'hero.png',
		});

		render(<AddFile />);

		fireEvent.click(screen.getByRole('button', { name: 'selectFile' }));

		await waitFor(() => {
			expect(mockSelectFile).toHaveBeenCalledWith(undefined, [
				{ name: 'All Files', extensions: ['*'] },
			]);
			expect(screen.getByLabelText('fileName')).toHaveValue('player_idle');
		});

		fireEvent.change(screen.getByLabelText('fileName'), { target: { value: 'hero' } });
		fireEvent.click(screen.getByRole('button', { name: 'add' }));

		await waitFor(() => {
			expect(mockCopyExternalFile).toHaveBeenCalledWith(
				'/home/user/player_idle.png',
				'resources/sprites',
				'hero',
				project
			);
			expect(useFolderStore.getState().focusedFilePath).toBe('hero.png');
			expect(useAddFileStore.getState().isOpen).toBe(false);
		});
	});

	it('does not overwrite an already typed name when picking a file', async () => {
		mockSelectFile.mockResolvedValueOnce({ success: true, path: '/home/user/original.png' });
		render(<AddFile />);

		fireEvent.change(screen.getByLabelText('fileName'), { target: { value: 'customName' } });
		fireEvent.click(screen.getByRole('button', { name: 'selectFile' }));

		await waitFor(() => {
			expect(screen.getByLabelText('sourceFile')).toHaveValue('/home/user/original.png');
		});
		expect(screen.getByLabelText('fileName')).toHaveValue('customName');
	});

	it('shows inline errors for FILE_EXISTS and SOURCE_NOT_FOUND without closing', async () => {
		mockCopyExternalFile.mockResolvedValueOnce({
			success: false,
			error: 'File already exists',
			errorCode: 'FILE_EXISTS',
		});

		render(<AddFile />);
		fireEvent.change(screen.getByLabelText('sourceFile'), { target: { value: '/tmp/a.png' } });
		fireEvent.change(screen.getByLabelText('fileName'), { target: { value: 'dup' } });
		fireEvent.click(screen.getByRole('button', { name: 'add' }));

		await waitFor(() => {
			expect(screen.getByText('fileAlreadyExists')).toBeInTheDocument();
		});
		expect(useAddFileStore.getState().isOpen).toBe(true);

		mockCopyExternalFile.mockResolvedValueOnce({
			success: false,
			error: 'Source file does not exist',
			errorCode: 'SOURCE_NOT_FOUND',
		});
		fireEvent.click(screen.getByRole('button', { name: 'add' }));

		await waitFor(() => {
			expect(screen.getByText('sourceFileNotFound')).toBeInTheDocument();
		});
	});
});
