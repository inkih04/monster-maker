import { ipcMain } from 'electron';
import type { ProjectData } from '../../global/types/projectData';
import { ProjectConfigManager } from '../managers/ProjectConfigManager';

export function setupProjectConfigHandlers(projectConfigManager: ProjectConfigManager): void {
	ipcMain.handle('config:getAll', () => {
		try {
			return projectConfigManager.loadConfig().projects;
		} catch (error) {
			console.error('Error getting projects:', error);
			return [];
		}
	});

	ipcMain.handle('config:add', async (_event, pd: ProjectData) => {
		try {
			const directoryHasBeenCreated: boolean = projectConfigManager.createProjectDirectory(pd);
			if (directoryHasBeenCreated) {
				return { success: true };
			} else {
				return { success: false, error: String('File with that name already exists') };
			}
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle('config:open', async (_event, pd: ProjectData) => {
		try {
			const directoryHasBeenOpened: boolean = projectConfigManager.openProjectDirectory(pd);
			if (directoryHasBeenOpened) {
				return { success: true };
			} else {
				return { success: false };
			}
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle('config:remove', async (_event, pd: ProjectData) => {
		try {
			projectConfigManager.removeProject(pd);
			return { success: true };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle('validate-project-path', async (_event, projectData: ProjectData) => {
		return projectConfigManager.validateProjectPath(projectData);
	});

	ipcMain.handle('config:saveLanguage', (_event, lng: string) => {
		try {
			projectConfigManager.saveLanguage(lng);
			return { success: true, error: '' };
		} catch (error) {
			console.error('Error saving language:', error);
			return { success: false, error: 'Error saving language:' };
		}
	});

	ipcMain.handle('config:getLanguage', () => {
		try {
			return projectConfigManager.getLanguage();
		} catch (error) {
			console.error('Error getting language:', error);
			return undefined;
		}
	});
}
