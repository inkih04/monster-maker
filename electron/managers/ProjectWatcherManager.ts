import * as path from 'path';
import { log } from 'console';
import { BrowserWindow } from 'electron';
import { ProjectData } from '../../global/types/projectData';
import FolderNode from '../../global/types/folderNode';
import { FileSystemService } from './FileSystemService';
import { FileSystemWatcher } from './FileSystemWatcher';
import { normalizeSlashes, resolveContainedPath } from './pathSecurity';

export class ProjectWatcherManager {
	private currentWatchedFolder: { pd: ProjectData; folder: FolderNode } | null = null;

	constructor(
		private readonly fileSystemService: FileSystemService = new FileSystemService(),
		private readonly fileSystemWatcher: FileSystemWatcher = new FileSystemWatcher()
	) {}

	public setMainWindow(window: BrowserWindow | null): void {
		this.fileSystemWatcher.setMainWindow(window);
	}

	private getDirectoryStructure(pd: ProjectData): FolderNode[] {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			return this.fileSystemService.readDirectoryStructure(projectPath);
		} catch (error) {
			log(error + ' (fail while reading directory structure)');
			return [];
		}
	}

	private getFilesInFolder(pd: ProjectData, folder: FolderNode): string[] {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const resolved = resolveContainedPath(projectPath, folder.path, { allowRoot: true });
			if (!resolved.ok) {
				log(resolved.error + ' (fail while reading files in folder)');
				return [];
			}
			return this.fileSystemService.readFilesInFolder(resolved.fullPath);
		} catch (error) {
			log(error + ' (fail while reading files in folder)');
			return [];
		}
	}

	public startWatching(pd: ProjectData): void {
		const projectPath = this.fileSystemService.getProjectPath(pd);

		if (!this.fileSystemService.exists(projectPath)) {
			return;
		}

		this.fileSystemWatcher.watchDirectory('directory-structure', projectPath, () => {
			const structure = this.getDirectoryStructure(pd);
			this.fileSystemWatcher.notifyMainWindow('directory-structure-changed', structure);
		});
	}

	public stopWatching(): void {
		this.fileSystemWatcher.stopWatcher('directory-structure');
	}

	public startWatchingFiles(pd: ProjectData, folder: FolderNode): void {
		const projectPath = this.fileSystemService.getProjectPath(pd);
		const resolved = resolveContainedPath(projectPath, folder.path, { allowRoot: true });

		if (!resolved.ok || !this.fileSystemService.exists(resolved.fullPath)) {
			return;
		}

		this.currentWatchedFolder = { pd, folder };

		this.fileSystemWatcher.watchFiles('files-in-folder', resolved.fullPath, () => {
			const files = this.getFilesInFolder(pd, folder);
			this.fileSystemWatcher.notifyMainWindow('files-changed', files);
		});
	}

	public stopWatchingFiles(): void {
		this.fileSystemWatcher.stopWatcher('files-in-folder');
		this.currentWatchedFolder = null;
	}

	public notifyFilesChangedIfWatched(relativeFilePath: string): void {
		if (!this.currentWatchedFolder) {
			return;
		}

		const normalizedFile = normalizeSlashes(relativeFilePath);
		const folderPath = path.posix.dirname(normalizedFile);
		const watchedFolderPath = normalizeSlashes(this.currentWatchedFolder.folder.path);

		if (folderPath === watchedFolderPath) {
			const files = this.getFilesInFolder(
				this.currentWatchedFolder.pd,
				this.currentWatchedFolder.folder
			);
			this.fileSystemWatcher.notifyMainWindow('files-changed', files);
		}
	}
}
