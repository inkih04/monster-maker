import { ipcMain } from 'electron';
import type { ProjectData } from '../../global/types/projectData';
import type { GameConfig } from '../../global/types/engineConfig';
import { EngineConfigManager } from '../managers/EngineConfigManager';
import { EngineProcessManager } from '../managers/EngineProcessManager';
import { EngineBuildManager } from '../managers/EngineBuildManager';

export function setupEngineHandlers(
	engineConfigManager: EngineConfigManager,
	engineProcessManager: EngineProcessManager,
	engineBuildManager?: EngineBuildManager,
	onProjectAccess?: (pd: ProjectData) => void
): void {
	const buildManager =
		engineBuildManager ?? new EngineBuildManager(undefined, engineProcessManager);

	ipcMain.handle('config:compileEngine', async (_event, pd: ProjectData | null) => {
		try {
			return await buildManager.compileEngine(pd);
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});
	ipcMain.handle('config:runEngine', async (_event, pd: ProjectData, mapPath?: string) => {
		try {
			return engineProcessManager.runEngine(pd, mapPath);
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle('config:stopEngine', async () => {
		try {
			return engineProcessManager.stopEngine();
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle('config:sendEngineCommand', (_event, command: 'PAUSE' | 'RESUME') =>
		engineProcessManager.sendEngineCommand(command)
	);

	ipcMain.handle('config:getEngineConfig', async (_event, pd: ProjectData) => {
		try {
			const result = engineConfigManager.getEngineConfig(pd);
			if (result.success) {
				onProjectAccess?.(pd);
			}
			return result;
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle(
		'config:updateShaders',
		async (_event, pd: ProjectData, shaders: Record<string, number>) => {
			try {
				return engineConfigManager.updateShaders(pd, shaders);
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle(
		'config:updateTags',
		async (_event, pd: ProjectData, tags: Record<string, string>) => {
			try {
				return engineConfigManager.updateTags(pd, tags);
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle(
		'config:updateGameConfig',
		async (_event, pd: ProjectData, gameConfig: GameConfig) => {
			try {
				return engineConfigManager.updateGameConfig(pd, gameConfig);
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);
}
