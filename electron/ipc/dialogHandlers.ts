import { ipcMain, dialog } from 'electron';

export function setupDialogHandlers(): void {
	ipcMain.handle(
		'config:selectFile',
		async (_event, defaultPath?: string, filters?: { name: string; extensions: string[] }[]) => {
			try {
				const result = await dialog.showOpenDialog({
					properties: ['openFile'],
					title: 'Select a file',
					defaultPath: defaultPath ?? '',
					filters: filters ?? [
						{ name: 'Lua Scripts', extensions: ['lua'] },
						{ name: 'All Files', extensions: ['*'] },
					],
				});

				if (result.canceled || result.filePaths.length === 0) {
					return { success: false, error: 'Canceled' };
				}

				return { success: true, path: result.filePaths[0] };
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle('config:selectFolder', async (_event, defaultPath?: string) => {
		try {
			const result = await dialog.showOpenDialog({
				properties: ['openDirectory'],
				title: 'Select a folder',
				defaultPath: defaultPath ?? '',
			});

			if (result.canceled || result.filePaths.length === 0) {
				return { success: false, error: 'Canceled' };
			}

			return {
				success: true,
				path: result.filePaths[0],
				suggestedName: result.filePaths[0].split(/[/\\]/).pop() || 'Proyecto',
			};
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});

	ipcMain.handle(
		'config:saveLocalFile',
		async (_event, defaultFileName: string, content: string) => {
			try {
				const result = await dialog.showSaveDialog({
					title: 'Guardar archivo de idioma',
					defaultPath: defaultFileName,
					filters: [{ name: 'Local Files', extensions: ['local', 'json'] }],
				});
				if (result.canceled || !result.filePath) {
					return { success: false, error: 'Canceled' };
				}
				const fs = await import('fs');
				fs.writeFileSync(result.filePath, content, 'utf-8');
				return { success: true };
			} catch (error) {
				return { success: false, error: String(error) };
			}
		}
	);

	ipcMain.handle('config:importLocalFile', async () => {
		try {
			const result = await dialog.showOpenDialog({
				title: 'Importar archivo de idioma',
				properties: ['openFile'],
				filters: [{ name: 'Local Files', extensions: ['local', 'json'] }],
			});
			if (result.canceled || result.filePaths.length === 0) {
				return { success: false, error: 'Canceled' };
			}
			const fs = await import('fs');
			const content = fs.readFileSync(result.filePaths[0], 'utf-8');
			return { success: true, content };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	});
}
