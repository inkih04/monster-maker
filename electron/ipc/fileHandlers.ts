import { ipcMain } from 'electron';
import type { ProjectData } from '../../global/types/projectData';
import type FolderNode from '../../global/types/folderNode';
import { ProjectFileManager, type SaveFileOptions } from '../managers/ProjectFileManager';
import { ProjectWatcherManager } from '../managers/ProjectWatcherManager';

export function setupFileHandlers(
	fileManager: ProjectFileManager,
	watcherManager: ProjectWatcherManager,
	onProjectAccess?: (pd: ProjectData) => void
): void {
	ipcMain.handle('config:deleteFile', async (_event, relativePath: string, pd: ProjectData) => {
		try {
			const success = fileManager.deleteFile(relativePath, pd);
			if (success) {
				return { success: true };
			} else {
				return { success: false, error: 'File does not exist or could not be deleted' };
			}
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle('config:deleteFolder', async (_event, folderNode: FolderNode, pd: ProjectData) => {
		try {
			return fileManager.deleteFolder(folderNode, pd);
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle('config:toRelativePath', (_event, absolutePath: string, pd?: ProjectData) => {
		return fileManager.toRelativePath(absolutePath, pd);
	});

	ipcMain.handle('config:pathUnion', async (_event, path1: string, path2: string) => {
		return fileManager.pathUnion(path1, path2);
	});

	ipcMain.handle('config:getDirectoryStructure', async (_event, pd: ProjectData) => {
		try {
			const structure = fileManager.getDirectoryStructure(pd);
			onProjectAccess?.(pd);
			return { success: true, structure };
		} catch (error) {
			return { success: false, error: String(error), structure: [] };
		}
	});

	ipcMain.handle('config:startWatching', async (_event, pd: ProjectData) => {
		try {
			onProjectAccess?.(pd);
			watcherManager.startWatching(pd);
			return { success: true };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle('config:stopWatching', async () => {
		try {
			watcherManager.stopWatching();
			return { success: true };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle('config:getFilesInFolder', async (_event, pd: ProjectData, folder: FolderNode) => {
		try {
			const files = fileManager.getFilesInFolder(pd, folder);
			return { success: true, files };
		} catch (error) {
			return { success: false, error: String(error), files: [] };
		}
	});

	ipcMain.handle(
		'config:startWatchingFiles',
		async (_event, pd: ProjectData, folder: FolderNode) => {
			try {
				watcherManager.startWatchingFiles(pd, folder);
				return { success: true };
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle('config:stopWatchingFiles', async () => {
		try {
			watcherManager.stopWatchingFiles();
			return { success: true };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle(
		'config:renameFile',
		async (_event, relativePath: string, newFileName: string, pd: ProjectData) => {
			try {
				const success = fileManager.renameFile(relativePath, newFileName, pd);
				if (success) {
					return { success: true };
				} else {
					return { success: false, error: 'File does not exist or could not be renamed' };
				}
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle('config:getFile', async (_event, relativePath: string, pd: ProjectData) => {
		try {
			return fileManager.getFile(relativePath, pd);
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle(
		'config:saveFile',
		async (
			_event,
			relativePath: string,
			content: string,
			pd: ProjectData,
			options?: SaveFileOptions
		) => {
			try {
				const result = fileManager.saveFile(relativePath, content, pd, options);
				if (result.success) {
					return { success: true };
				} else {
					return { success: false, error: result.error };
				}
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle(
		'config:copyExternalFile',
		async (
			_event,
			sourceAbsolutePath: string,
			destFolderRelativePath: string,
			newFileName: string,
			pd: ProjectData
		) => {
			try {
				return fileManager.copyExternalFile(
					sourceAbsolutePath,
					destFolderRelativePath,
					newFileName,
					pd
				);
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle(
		'config:createFolder',
		async (_event, folderNode: FolderNode, newFolderName: string, pd: ProjectData) => {
			try {
				return fileManager.createFolder(folderNode, newFolderName, pd);
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);
}
