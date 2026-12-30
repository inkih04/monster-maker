import { ipcMain, dialog } from 'electron';
import fs from 'fs';
import type { ProjectData } from '../../global/types/projectData';
import type { TileSetConfig } from '../../global/types/tileSetConfig';
import { MapManager } from '../managers/MapManager';
import { AtlasService } from '../managers/atlasService';

export function setupMapHandlers(
	mapManager: MapManager = new MapManager(),
	atlasService: AtlasService = new AtlasService(),
	getAllowedProjectRoots?: () => string[]
): void {
	ipcMain.handle('export-map', async (_event, mapData: string) => {
		try {
			const result = await dialog.showSaveDialog({
				title: 'Export Map',
				defaultPath: 'map.json',
				filters: [
					{ name: 'JSON Files', extensions: ['json'] },
					{ name: 'All Files', extensions: ['*'] },
				],
			});

			if (result.canceled || !result.filePath) {
				return { success: false, error: 'Cancelado' };
			}

			fs.writeFileSync(result.filePath, mapData, 'utf-8');

			return {
				success: true,
				path: result.filePath,
			};
		} catch (error) {
			return {
				success: false,
				error: String(error),
			};
		}
	});

	ipcMain.handle('save-image', async (_event, base64Data) => {
		const { filePath } = await dialog.showSaveDialog({
			title: 'Export Map to PNG',
			defaultPath: 'map.png',
			filters: [{ name: 'Images', extensions: ['png'] }],
		});

		if (filePath) {
			const base64Image = base64Data.split(';base64,').pop();
			fs.writeFileSync(filePath, base64Image, { encoding: 'base64' });
			return { success: true, path: filePath };
		}
		return { success: false };
	});

	ipcMain.handle('config:compressAllMaps', async (_event, pd: ProjectData) => {
		try {
			return await mapManager.compressAllMaps(pd);
		} catch (error) {
			return { success: false, count: 0, error: String(error) };
		}
	});

	ipcMain.handle('config:decompressAllMaps', async (_event, pd: ProjectData) => {
		try {
			return await mapManager.decompressAllMaps(pd);
		} catch (error) {
			return { success: false, count: 0, error: String(error) };
		}
	});

	ipcMain.handle(
		'config:splitTileset',
		async (
			_event,
			imagePath: string,
			configPath: string,
			existingConfig: TileSetConfig,
			maxGpuSize: number
		) => {
			try {
				return atlasService.splitTileset(
					imagePath,
					configPath,
					existingConfig,
					maxGpuSize,
					getAllowedProjectRoots?.()
				);
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);
}
