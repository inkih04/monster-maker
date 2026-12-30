import { ProjectData } from '../global/types/projectData';
import { GameConfig } from '../global/types/engineConfig';
import FolderNode from '../global/types/folderNode';
import { FileData } from '../global/types/fileData';
import { ProjectFile } from '../global/types/projectFile';
import { TileSetConfig, TileSetSubImage } from '../global/types/tileSetConfig';

export {};

declare global {
	interface Window {
		api: {
			getProjects: () => Promise<ProjectData[]>;
			getLanguage: () => Promise<string>;
			saveLanguage: (lng: string) => Promise<{ success: boolean; error?: string }>;
			addProject: (pd: ProjectData) => Promise<{ success: boolean; error?: string }>;
			removeProject: (pd: ProjectData) => Promise<{ success: boolean; error?: string }>;
			selectFolder: (
				defaultPath?: string
			) => Promise<{ success: boolean; path?: string; error?: string }>;
			selectFile: (
				defaultPath?: string,
				filters?: { name: string; extensions: string[] }[]
			) => Promise<{ success: boolean; path?: string; error?: string }>;
			toRelativePath: (
				absolutePath: string,
				pd?: ProjectData
			) => Promise<{ success: boolean; path?: string; error?: string }>;
			openProject: (pd: ProjectData) => Promise<{ success: boolean; error?: string }>;
			validateProjectPath: (pd: ProjectData) => Promise<boolean>;
			getDirectoryStructure: (
				pd: ProjectData
			) => Promise<{ success: boolean; structure: FolderNode[]; error?: string }>;
			getFilesInFolder: (
				pd: ProjectData,
				folder: FolderNode
			) => Promise<{ success: boolean; files: string[]; error?: string }>;
			startWatchingDirectory: (pd: ProjectData) => Promise<{ success: boolean; error?: string }>;
			stopWatchingDirectory: () => Promise<{ success: boolean; error?: string }>;
			onDirectoryStructureChanged: (callback: (structure: FolderNode[]) => void) => () => void;
			onLanguageChange: (callback: (lng: string) => void) => () => void;
			onThemeChange: (callback: (theme: 'light' | 'dark' | 'system') => void) => () => void;
			exportMap: (mapData: string) => Promise<{ success: boolean; path?: string; error?: string }>;
			onExportMapRequest: (callback: () => void) => () => void;
			onExportMapPNGRequest: (callback: () => void) => () => void;
			saveImage: (base64Data: string) => Promise<{ success: boolean; path?: string }>;
			startWatchingFiles: (
				pd: ProjectData,
				folder: FolderNode
			) => Promise<{ success: boolean; error?: string }>;
			stopWatchingFiles: () => Promise<{ success: boolean; error?: string }>;
			onFilesChanged: (callback: (files: string[]) => void) => () => void;
			showFileContextMenu: (fileData: FileData) => void;
			showFileListContextMenu: () => void;
			onCreateFileInline: (
				callback: (fileType: 'map' | 'prefab' | 'script' | 'ui') => void
			) => () => void;
			onFileAction: (callback: (action: string, fileData: FileData) => void) => () => void;
			deleteFile: (
				relativePath: string,
				pd: ProjectData
			) => Promise<{ success: boolean; error?: string }>;
			pathUnion: (path1: string, path2: string) => Promise<string>;
			renameFile: (
				relativePath: string,
				newFileName: string,
				pd: ProjectData
			) => Promise<{ success: boolean; error?: string }>;

			getFile: (
				relativePath: string,
				pd: ProjectData
			) => Promise<{ success: boolean; content?: ProjectFile; error?: string }>;

			saveFile: (
				relativePath: string,
				content: string,
				pd: ProjectData,
				options?: { createDirs?: boolean }
			) => Promise<{ success: boolean; error?: string }>;

			copyExternalFile: (
				sourceAbsolutePath: string,
				destFolderRelativePath: string,
				newFileName: string,
				pd: ProjectData
			) => Promise<{
				success: boolean;
				relativePath?: string;
				fileName?: string;
				error?: string;
				errorCode?: 'FILE_EXISTS' | 'SOURCE_NOT_FOUND' | 'INVALID_NAME';
			}>;

			onCreateNewFile: (
				callback: (fileType: 'map' | 'prefab' | 'script' | 'ui' | 'dialog' | 'data') => void
			) => () => void;

			onCompressMapsRequest: (callback: () => void) => () => void;
			onDecompressMapsRequest: (callback: () => void) => () => void;
			compressAllMaps: (
				pd: ProjectData
			) => Promise<{ success: boolean; count: number; error?: string }>;
			decompressAllMaps: (
				pd: ProjectData
			) => Promise<{ success: boolean; count: number; error?: string }>;
			onAddNewFile: (callback: () => void) => () => void;
			onCloseProject: (callback: () => void) => () => void;
			onSaveFile: (callback: () => void) => () => void;
			runEngine: (
				pd: ProjectData,
				mapPath?: string
			) => Promise<{ success: boolean; error?: string }>;
			stopEngine: () => Promise<{ success: boolean; error?: string }>;
			compileEngine: (pd: ProjectData | null) => Promise<{
				success: boolean;
				error?: string;
				backups?: { engineExe?: string; project?: string };
			}>;
			onCompileEngineRequest: (callback: () => void) => () => void;
			onEngineBuildFinished: (
				callback: (result: {
					success: boolean;
					error?: string;
					backups?: { engineExe?: string; project?: string };
				}) => void
			) => () => void;
			onEngineExit: (callback: () => void) => () => void;
			onToggleCollisions: (callback: () => void) => () => void;
			onResetLayout: (callback: () => void) => () => void;
			showFolderContextMenu: (folderData: { name: string; path: string }) => void;
			onFolderAction: (
				callback: (action: string, folderData: { name: string; path: string }) => void
			) => () => void;
			onFolderMenuClosed: (
				callback: (folderData: { name: string; path: string }) => void
			) => () => void;
			createFolder: (
				folderNode: FolderNode,
				newFolderName: string,
				pd: ProjectData
			) => Promise<{ success: boolean; error?: string }>;
			deleteFolder: (
				folderNode: FolderNode,
				pd: ProjectData
			) => Promise<{ success: boolean; error?: string; errorCode?: 'ESSENTIAL_FOLDER' }>;
			onEngineLog: (callback: (engineLog: EngineLog) => void) => () => void;
			notifyLanguageChange: (lng: string) => void;
			notifyThemeChange: (theme: 'light' | 'dark' | 'system') => void;
			getEngineConfig: (pd: ProjectData) => Promise<{
				success: boolean;
				config?: EngineConfig;
				error?: string;
			}>;
			updateShaders: (
				pd: ProjectData,
				shaders: Record<string, number>
			) => Promise<{ success: boolean; error?: string }>;

			updateTags: (
				pd: ProjectData,
				tags: Record<string, string>
			) => Promise<{ success: boolean; error?: string }>;

			updateGameConfig: (
				pd: ProjectData,
				gameConfig: GameConfig
			) => Promise<{ success: boolean; error?: string }>;

			splitTileset: (
				imagePath: string,
				configPath: string,
				existingConfig: TileSetConfig,
				maxGpuSize: number
			) => Promise<{
				success: boolean;
				subImages?: TileSetSubImage[];
				atlasWidth?: number;
				atlasHeight?: number;
				error?: string;
			}>;
			saveLocalFile: (
				defaultFileName: string,
				content: string
			) => Promise<{ success: boolean; error?: string }>;
			importLocalFile: () => Promise<{ success: boolean; content?: string; error?: string }>;
			sendEngineCommand: (
				command: 'PAUSE' | 'RESUME'
			) => Promise<{ success: boolean; error?: string }>;
		};
	}
}
