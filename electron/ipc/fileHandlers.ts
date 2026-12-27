import { ipcMain } from 'electron';
import type { ProjectData } from '../../global/types/projectData';
import type FolderNode from '../../global/types/folderNode';
import { ProjectFileManager } from '../managers/ProjectFileManager';
import { ProjectWatcherManager } from '../managers/ProjectWatcherManager';

export function setupFileHandlers(
	fileManager: ProjectFileManager,
	watcherManager: ProjectWatcherManager
): void {
	ipcMain.handle(
		'config:deleteFile',
		async (_event, fileRelativePath: string, folderPath: string, pd: ProjectData) => {
			try {
				const success = fileManager.deleteFile(fileRelativePath, folderPath, pd);
				if (success) {
					return { success: true };
				} else {
					return { success: false, error: 'File does not exist or could not be deleted' };
				}
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle(
		'config:deleteFileFullPath',
		async (_event, completePath: string, pd: ProjectData) => {
			try {
				const success = fileManager.deleteFileFullPath(completePath, pd);
				if (success) {
					return { success: true };
				} else {
					return { success: false, error: 'File does not exist or could not be deleted' };
				}
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle('config:deleteFolder', async (_event, folderNode: FolderNode, pd: ProjectData) => {
		try {
			const result = fileManager.deleteFolder(folderNode, pd);
			return result;
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle('config:toRelativePath', (_event, absolutePath: string) => {
		return fileManager.toRelativePath(absolutePath);
	});

	ipcMain.handle('config:pathUnion', async (_event, path1: string, path2: string) => {
		return fileManager.pathUnion(path1, path2);
	});

	ipcMain.handle('config:getDirectoryStructure', async (_event, pd: ProjectData) => {
		try {
			const structure = fileManager.getDirectoryStructure(pd);
			return { success: true, structure };
		} catch (error) {
			return { success: false, error: String(error), structure: [] };
		}
	});

	ipcMain.handle('config:startWatching', async (_event, pd: ProjectData) => {
		try {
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
		async (
			_event,
			oldFileRelativePath: string,
			newFileName: string,
			folderPath: string,
			pd: ProjectData
		) => {
			try {
				const success = fileManager.renameFile(oldFileRelativePath, newFileName, folderPath, pd);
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

	ipcMain.handle(
		'config:getFile',
		async (_event, fileRelativePath: string, folderPath: string, pd: ProjectData) => {
			try {
				const result = fileManager.getFile(fileRelativePath, folderPath, pd);
				return result;
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle('config:getFileFullPath', async (_event, completePath: string) => {
		try {
			const result = fileManager.getFileFullPath(completePath);
			return result;
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle(
		'config:saveFile',
		async (_event, fileRelativePath: string, content: string, pd: ProjectData) => {
			try {
				const result = fileManager.saveFile(fileRelativePath, content, pd);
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
		'config:saveFileCompletePath',
		async (_event, name: string, completePath: string, content: string) => {
			try {
				const result = fileManager.saveFileCompletePath(name, completePath, content);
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
		'config:createFolder',
		async (_event, folderNode: FolderNode, newFolderName: string, pd: ProjectData) => {
			try {
				const result = fileManager.createFolder(folderNode, newFolderName, pd);
				return result;
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);
}
