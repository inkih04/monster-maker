import type { BrowserWindow } from 'electron';
import { FileSystemService } from '../managers/FileSystemService';
import { FileSystemWatcher } from '../managers/FileSystemWatcher';
import { EngineConfigManager } from '../managers/EngineConfigManager';
import { EngineProcessManager } from '../managers/EngineProcessManager';
import { EngineBuildManager } from '../managers/EngineBuildManager';
import { ProjectConfigManager } from '../managers/ProjectConfigManager';
import { ProjectWatcherManager } from '../managers/ProjectWatcherManager';
import { ProjectFileManager } from '../managers/ProjectFileManager';
import { MapManager } from '../managers/MapManager';
import { AtlasService } from '../managers/atlasService';
import { setupProjectConfigHandlers } from './projectConfigHandlers';
import { setupFileHandlers } from './fileHandlers';
import { setupDialogHandlers } from './dialogHandlers';
import { setupEngineHandlers } from './engineHandlers';
import { setupMapHandlers } from './mapHandlers';

export interface BackendManagers {
	fileSystemService: FileSystemService;
	fileSystemWatcher: FileSystemWatcher;
	engineConfigManager: EngineConfigManager;
	engineProcessManager: EngineProcessManager;
	engineBuildManager: EngineBuildManager;
	projectConfigManager: ProjectConfigManager;
	watcherManager: ProjectWatcherManager;
	fileManager: ProjectFileManager;
	mapManager: MapManager;
	atlasService: AtlasService;
}

export function createBackendManagers(): BackendManagers {
	const fileSystemService = new FileSystemService();
	const fileSystemWatcher = new FileSystemWatcher();
	const engineConfigManager = new EngineConfigManager(fileSystemService);
	const engineProcessManager = new EngineProcessManager(fileSystemService);
	const engineBuildManager = new EngineBuildManager(fileSystemService, engineProcessManager);
	const projectConfigManager = new ProjectConfigManager(fileSystemService, engineConfigManager);
	const watcherManager = new ProjectWatcherManager(fileSystemService, fileSystemWatcher);
	const fileManager = new ProjectFileManager(fileSystemService, watcherManager);
	const mapManager = new MapManager(fileSystemService);
	const atlasService = new AtlasService();

	return {
		fileSystemService,
		fileSystemWatcher,
		engineConfigManager,
		engineProcessManager,
		engineBuildManager,
		projectConfigManager,
		watcherManager,
		fileManager,
		mapManager,
		atlasService,
	};
}

export function attachMainWindow(
	managers: BackendManagers,
	mainWindow: BrowserWindow | null
): void {
	managers.watcherManager.setMainWindow(mainWindow);
	managers.engineProcessManager.setMainWindow(mainWindow);
	managers.engineBuildManager.setMainWindow(mainWindow);
}

export function setupIpcHandlers(mainWindow?: BrowserWindow): BackendManagers {
	const managers = createBackendManagers();

	if (mainWindow) {
		attachMainWindow(managers, mainWindow);
	}

	setupProjectConfigHandlers(managers.projectConfigManager);
	setupFileHandlers(managers.fileManager, managers.watcherManager, (pd) => {
		managers.projectConfigManager.setActiveProject(pd);
	});
	setupDialogHandlers();
	setupEngineHandlers(
		managers.engineConfigManager,
		managers.engineProcessManager,
		managers.engineBuildManager,
		(pd) => {
			managers.projectConfigManager.setActiveProject(pd);
		}
	);
	setupMapHandlers(managers.mapManager, managers.atlasService, () =>
		managers.projectConfigManager.getAllowedProjectRoots()
	);

	return managers;
}
