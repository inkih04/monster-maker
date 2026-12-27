import * as path from 'path';
import { log } from 'console';
import { ProjectData } from '../../global/types/projectData';
import { ProjectFile } from '../../global/types/projectFile';
import FolderNode from '../../global/types/folderNode';
import { FileSystemService } from './FileSystemService';
import { ProjectWatcherManager } from './ProjectWatcherManager';

export class ProjectFileManager {
	constructor(
		private readonly fileSystemService: FileSystemService = new FileSystemService(),
		private readonly watcherManager?: ProjectWatcherManager
	) {}

	public deleteFile(fileRelativePath: string, folderPath: string, pd: ProjectData): boolean {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const completePath = path.join(projectPath, path.join(folderPath, fileRelativePath));

			log(completePath);

			if (!this.fileSystemService.exists(completePath)) {
				console.log(`File does not exist: ${completePath}`);
				return false;
			}

			this.fileSystemService.deleteFile(completePath);
			this.watcherManager?.notifyFilesChangedIfWatched(fileRelativePath);

			return true;
		} catch (error) {
			console.log(`Error deleting file: ${error}`);
			return false;
		}
	}

	public deleteFileFullPath(pathComplete: string, pd: ProjectData): boolean {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const completePath = path.join(projectPath, pathComplete);

			if (!this.fileSystemService.exists(completePath)) {
				console.log(`File does not exist: ${completePath}`);
				return false;
			}

			this.fileSystemService.deleteFile(completePath);
			this.watcherManager?.notifyFilesChangedIfWatched(pathComplete);

			return true;
		} catch (error) {
			console.log(`Error deleting file: ${error}`);
			return false;
		}
	}

	private normalizePath(p: string): string {
		return p.replace(/\\/g, '/');
	}

	private isEssentialFolder(relativeFolderPath: string): boolean {
		const normalized = this.normalizePath(relativeFolderPath);
		const essentialPaths = this.fileSystemService
			.getRequiredProjectPaths()
			.map((p) => this.normalizePath(p));

		return essentialPaths.some(
			(essential) => normalized === essential || essential.startsWith(normalized + '/')
		);
	}

	public deleteFolder(
		folderNode: FolderNode,
		pd: ProjectData
	): { success: boolean; error?: string; errorCode?: 'ESSENTIAL_FOLDER' } {
		try {
			if (this.isEssentialFolder(folderNode.path)) {
				return {
					success: false,
					error: `Cannot delete essential project folder: "${folderNode.name}"`,
					errorCode: 'ESSENTIAL_FOLDER',
				};
			}

			const projectPath = this.fileSystemService.getProjectPath(pd);
			const fullFolderPath = path.join(projectPath, folderNode.path);
			return this.fileSystemService.deleteFolder(fullFolderPath);
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	public saveFile(
		fileRelativePath: string,
		content: string,
		pd: ProjectData
	): { success: boolean; error?: string } {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const completePath = path.join(projectPath, fileRelativePath);

			const dirPath = path.dirname(completePath);
			if (!this.fileSystemService.exists(dirPath)) {
				return { success: false, error: `Directory does not exist: ${dirPath}` };
			}
			const exists = this.fileSystemService.exists(completePath);
			const shouldCompress = exists && this.fileSystemService.isCompressed(completePath);
			let success = false;
			if (shouldCompress) {
				success = this.fileSystemService.saveCompressedFile(completePath, content);
			} else {
				success = this.fileSystemService.saveFile(completePath, content);
			}

			if (success) {
				return { success: true };
			} else {
				return { success: false };
			}
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	public saveFileCompletePath(
		name: string,
		completePath: string,
		content: string
	): { success: boolean; error?: string } {
		try {
			if (!this.fileSystemService.exists(completePath)) {
				const parentDir = path.dirname(completePath);
				if (!this.fileSystemService.exists(parentDir)) {
					return { success: false, error: `Parent directory does not exist: ${parentDir}` };
				}
				const createResult = this.fileSystemService.createFolder(completePath);
				if (!createResult.success) {
					return { success: false, error: createResult.error };
				}
			}

			if (name !== '') {
				completePath = path.join(completePath, name);
			}

			if (this.fileSystemService.saveFile(completePath, content)) {
				return { success: true };
			} else {
				return { success: false };
			}
		} catch (error) {
			log('catch');
			return { success: false, error: String(error) };
		}
	}

	public pathUnion(path1: string, path2: string): string {
		return path.join(path1, path2);
	}

	public getFile(
		fileRelativePath: string,
		folderPath: string,
		pd: ProjectData
	): { success: boolean; content?: ProjectFile; error?: string } {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const completePath = path.join(projectPath, path.join(folderPath, fileRelativePath));

			if (!this.fileSystemService.exists(completePath)) {
				return { success: false, error: 'File does not exist' };
			}

			if (this.fileSystemService.isDirectory(completePath)) {
				return { success: false, error: 'Path is a directory' };
			}

			const content = this.fileSystemService.isCompressed(completePath)
				? this.fileSystemService.readCompressedFile(completePath)
				: this.fileSystemService.readFile(completePath);

			const relativeP = path.join(folderPath, fileRelativePath);
			return { success: true, content: { relativePath: relativeP, content: content } };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	public getFileFullPath(completePath: string): {
		success: boolean;
		content?: string;
		error?: string;
	} {
		try {
			if (!this.fileSystemService.exists(completePath)) {
				console.log(`File does not exist: ${completePath}`);
				return { success: false, error: 'File does not exist' };
			}

			if (this.fileSystemService.isDirectory(completePath)) {
				console.log(`Path is a directory, not a file: ${completePath}`);
				return { success: false, error: 'Path is a directory' };
			}

			const cont = this.fileSystemService.readFile(completePath);

			return { success: true, content: cont };
		} catch (error) {
			console.log(`Error getting file: ${error}`);
			return { success: false, error: String(error) };
		}
	}

	public renameFile(
		oldFileRelativePath: string,
		newFileName: string,
		folderPath: string,
		pd: ProjectData
	): boolean {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const oldCompletePath = path.join(projectPath, path.join(folderPath, oldFileRelativePath));

			if (!this.fileSystemService.exists(oldCompletePath)) {
				console.log(`File does not exist: ${oldCompletePath}`);
				return false;
			}

			const directory = path.dirname(oldCompletePath);
			const extension = path.extname(oldCompletePath);
			const newCompletePath = path.join(directory, newFileName + extension);

			if (this.fileSystemService.exists(newCompletePath)) {
				console.log(`File already exists: ${newCompletePath}`);
				return false;
			}

			this.fileSystemService.renameFile(oldCompletePath, newCompletePath);
			this.watcherManager?.notifyFilesChangedIfWatched(oldFileRelativePath);

			return true;
		} catch (error) {
			console.log(`Error deleting file: ${error}`);
			return false;
		}
	}

	public createFolder(
		folderNode: FolderNode,
		newFolderName: string,
		pd: ProjectData
	): { success: boolean; error?: string } {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const newFolderPath = path.join(projectPath, folderNode.path, newFolderName);
			return this.fileSystemService.createFolder(newFolderPath);
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	public getDirectoryStructure(pd: ProjectData): FolderNode[] {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			return this.fileSystemService.readDirectoryStructure(projectPath);
		} catch (error) {
			log(error + ' (fail while reading directory structure)');
			return [];
		}
	}

	public getFilesInFolder(pd: ProjectData, folder: FolderNode): string[] {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const fullFolderPath = path.join(projectPath, folder.path);
			return this.fileSystemService.readFilesInFolder(fullFolderPath);
		} catch (error) {
			log(error + ' (fail while reading files in folder)');
			return [];
		}
	}

	public toRelativePath(absolutePath: string): { success: boolean; path?: string; error?: string } {
		try {
			const normalized = absolutePath.replace(/\\/g, '/');
			const marker = 'resources/';
			const idx = normalized.indexOf(marker);
			if (idx === -1) {
				return { success: false, error: 'Path does not contain resources/' };
			}
			return { success: true, path: normalized.slice(idx) };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}
}
