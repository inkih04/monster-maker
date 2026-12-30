import { ipcRenderer, contextBridge } from 'electron';
import { ProjectData } from '../global/types/projectData';
import FolderNode from '../global/types/folderNode';
import { EngineLog } from '../global/types/engineLog';

function subscribe<Args extends unknown[]>(
	channel: string,
	callback: (...args: Args) => void
): () => void {
	const subscription = (_event: Electron.IpcRendererEvent, ...args: unknown[]) =>
		callback(...(args as Args));
	ipcRenderer.on(channel, subscription);
	return () => {
		ipcRenderer.removeListener(channel, subscription);
	};
}

contextBridge.exposeInMainWorld('api', {
	getProjects: () => ipcRenderer.invoke('config:getAll'),
	addProject: (pd: ProjectData) => ipcRenderer.invoke('config:add', pd),
	removeProject: (pd: ProjectData) => ipcRenderer.invoke('config:remove', pd),
	selectFolder: (defaultPath?: string) => ipcRenderer.invoke('config:selectFolder', defaultPath),
	openProject: (pd: ProjectData) => ipcRenderer.invoke('config:open', pd),
	validateProjectPath: (pd: ProjectData) => ipcRenderer.invoke('validate-project-path', pd),
	getDirectoryStructure: (pd: ProjectData) =>
		ipcRenderer.invoke('config:getDirectoryStructure', pd),

	pathUnion: (path1: string, path2: string) => ipcRenderer.invoke('config:pathUnion', path1, path2),
	toRelativePath: (absolutePath: string, pd?: ProjectData) =>
		ipcRenderer.invoke('config:toRelativePath', absolutePath, pd),

	startWatchingDirectory: (pd: ProjectData) => ipcRenderer.invoke('config:startWatching', pd),
	stopWatchingDirectory: () => ipcRenderer.invoke('config:stopWatching'),
	onDirectoryStructureChanged: (callback: (structure: FolderNode[]) => void) =>
		subscribe('directory-structure-changed', callback),
	selectFile: (defaultPath?: string, filters?: { name: string; extensions: string[] }[]) =>
		ipcRenderer.invoke('config:selectFile', defaultPath, filters),
	onLanguageChange: (callback: (lng: string) => void) => subscribe('change-language', callback),
	onThemeChange: (callback: (theme: 'light' | 'dark' | 'system') => void) =>
		subscribe('change-theme', callback),
	exportMap: (mapData: string) => ipcRenderer.invoke('export-map', mapData),
	onExportMapRequest: (callback: () => void) => subscribe('export-map-request', callback),
	onExportMapPNGRequest: (callback: () => void) => subscribe('export-map-PNG-request', callback),
	saveImage: (base64Data: string) => ipcRenderer.invoke('save-image', base64Data),
	getFilesInFolder: (pd: ProjectData, folder: FolderNode) =>
		ipcRenderer.invoke('config:getFilesInFolder', pd, folder),

	startWatchingFiles: (pd: ProjectData, folder: FolderNode) =>
		ipcRenderer.invoke('config:startWatchingFiles', pd, folder),
	stopWatchingFiles: () => ipcRenderer.invoke('config:stopWatchingFiles'),
	onFilesChanged: (callback: (files: string[]) => void) => subscribe('files-changed', callback),
	showFileContextMenu: (fileData: { name: string; path: string; type: string }) =>
		ipcRenderer.send('show-file-context-menu', fileData),
	showFileListContextMenu: () => ipcRenderer.send('show-filelist-context-menu'),
	onCreateFileInline: (
		callback: (fileType: 'map' | 'prefab' | 'script' | 'ui' | 'dialog' | 'data') => void
	) => subscribe('create-file-inline', callback),
	compressAllMaps: (pd: ProjectData) => ipcRenderer.invoke('config:compressAllMaps', pd),
	decompressAllMaps: (pd: ProjectData) => ipcRenderer.invoke('config:decompressAllMaps', pd),
	onCompressMapsRequest: (callback: () => void) => subscribe('compress-maps-request', callback),
	onDecompressMapsRequest: (callback: () => void) => subscribe('decompress-maps-request', callback),
	onFileAction: (
		callback: (action: string, fileData: { name: string; path: string; type: string }) => void
	) => subscribe('file-action', callback),
	deleteFile: (relativePath: string, pd: ProjectData) =>
		ipcRenderer.invoke('config:deleteFile', relativePath, pd),
	renameFile: (relativePath: string, newFileName: string, pd: ProjectData) =>
		ipcRenderer.invoke('config:renameFile', relativePath, newFileName, pd),
	getFile: (relativePath: string, pd: ProjectData) =>
		ipcRenderer.invoke('config:getFile', relativePath, pd),
	saveFile: (
		relativePath: string,
		content: string,
		pd: ProjectData,
		options?: { createDirs?: boolean }
	) => ipcRenderer.invoke('config:saveFile', relativePath, content, pd, options),
	copyExternalFile: (
		sourceAbsolutePath: string,
		destFolderRelativePath: string,
		newFileName: string,
		pd: ProjectData
	) =>
		ipcRenderer.invoke(
			'config:copyExternalFile',
			sourceAbsolutePath,
			destFolderRelativePath,
			newFileName,
			pd
		),

	saveLanguage: (lng: string) => ipcRenderer.invoke('config:saveLanguage', lng),

	getLanguage: () => ipcRenderer.invoke('config:getLanguage'),

	onCreateNewFile: (callback: (fileType: 'map' | 'prefab' | 'script' | 'ui' | 'data') => void) =>
		subscribe('create-new-file', callback),

	onAddNewFile: (callback: () => void) => subscribe('add-new-file', callback),

	onCloseProject: (callback: () => void) => subscribe('close-project', callback),

	onSaveFile: (callback: () => void) => subscribe('save-file', callback),

	runEngine: (pd: ProjectData, mapPath?: string) =>
		ipcRenderer.invoke('config:runEngine', pd, mapPath),

	stopEngine: () => ipcRenderer.invoke('config:stopEngine'),

	compileEngine: (pd: ProjectData | null) => ipcRenderer.invoke('config:compileEngine', pd),

	onCompileEngineRequest: (callback: () => void) => subscribe('compile-engine-request', callback),

	onEngineBuildFinished: (
		callback: (result: {
			success: boolean;
			error?: string;
			backups?: { engineExe?: string; project?: string };
		}) => void
	) => subscribe('engine-build-finished', callback),

	onEngineExit: (callback: () => void) => subscribe('engine-exited', callback),

	onEngineLog: (callback: (engineLog: EngineLog) => void) => subscribe('engine-log', callback),

	onToggleCollisions: (callback: () => void) => subscribe('toggle-collisions', callback),
	onResetLayout: (callback: () => void) => subscribe('reset-layout', callback),
	showFolderContextMenu: (folderData: { name: string; path: string }) =>
		ipcRenderer.send('show-folder-context-menu', folderData),

	onFolderAction: (
		callback: (action: string, folderData: { name: string; path: string }) => void
	) => subscribe('folder-action', callback),
	onFolderMenuClosed: (callback: (folderData: { name: string; path: string }) => void) =>
		subscribe('folder-menu-closed', callback),
	createFolder: (folderNode: FolderNode, newFolderName: string, pd: ProjectData) =>
		ipcRenderer.invoke('config:createFolder', folderNode, newFolderName, pd),
	deleteFolder: (folderNode: FolderNode, pd: ProjectData) =>
		ipcRenderer.invoke('config:deleteFolder', folderNode, pd),
	notifyLanguageChange: (lng: string) => ipcRenderer.send('language-changed', lng),
	notifyThemeChange: (theme: 'light' | 'dark' | 'system') =>
		ipcRenderer.send('theme-changed', theme),
	getEngineConfig: (pd: ProjectData) => ipcRenderer.invoke('config:getEngineConfig', pd),

	updateShaders: (pd: ProjectData, shaders: Record<string, number>) =>
		ipcRenderer.invoke('config:updateShaders', pd, shaders),

	updateTags: (pd: ProjectData, tags: Record<string, string>) =>
		ipcRenderer.invoke('config:updateTags', pd, tags),

	updateGameConfig: (pd: ProjectData, gameConfig: Record<string, string | number | boolean>) =>
		ipcRenderer.invoke('config:updateGameConfig', pd, gameConfig),

	splitTileset: (
		imagePath: string,
		configPath: string,
		existingConfig: Record<string, unknown>,
		maxGpuSize: number
	) => ipcRenderer.invoke('config:splitTileset', imagePath, configPath, existingConfig, maxGpuSize),
	saveLocalFile: (defaultFileName: string, content: string) =>
		ipcRenderer.invoke('config:saveLocalFile', defaultFileName, content),
	importLocalFile: () => ipcRenderer.invoke('config:importLocalFile'),
	sendEngineCommand: (command: 'PAUSE' | 'RESUME') =>
		ipcRenderer.invoke('config:sendEngineCommand', command),
});
