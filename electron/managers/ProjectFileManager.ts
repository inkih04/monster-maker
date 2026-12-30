import * as path from 'path';
import { log } from 'console';
import { ProjectData } from '../../global/types/projectData';
import { ProjectFile } from '../../global/types/projectFile';
import FolderNode from '../../global/types/folderNode';
import { FileSystemService } from './FileSystemService';
import { ProjectWatcherManager } from './ProjectWatcherManager';
import {
	isPathInsideRoot,
	normalizeSlashes,
	resolveContainedPath,
	validateEntryName,
	type ResolvedContainedPath,
} from './pathSecurity';

export interface SaveFileOptions {
	createDirs?: boolean;
}

export interface CopyExternalFileResult {
	success: boolean;
	relativePath?: string;
	fileName?: string;
	error?: string;
	errorCode?: 'FILE_EXISTS' | 'SOURCE_NOT_FOUND' | 'INVALID_NAME';
}

export class ProjectFileManager {
	constructor(
		private readonly fileSystemService: FileSystemService = new FileSystemService(),
		private readonly watcherManager?: ProjectWatcherManager
	) {}

	private resolveProjectFilePath(pd: ProjectData, relativePath: string): ResolvedContainedPath {
		const projectPath = this.fileSystemService.getProjectPath(pd);
		return resolveContainedPath(projectPath, relativePath, { allowRoot: false });
	}

	public deleteFile(relativePath: string, pd: ProjectData): boolean {
		try {
			const resolved = this.resolveProjectFilePath(pd, relativePath);
			if (!resolved.ok) {
				console.log(`Error deleting file: ${resolved.error}`);
				return false;
			}

			log(resolved.fullPath);

			if (!this.fileSystemService.exists(resolved.fullPath)) {
				console.log(`File does not exist: ${resolved.fullPath}`);
				return false;
			}

			this.fileSystemService.deleteFile(resolved.fullPath);
			this.watcherManager?.notifyFilesChangedIfWatched(resolved.normalizedRelative);

			return true;
		} catch (error) {
			console.log(`Error deleting file: ${error}`);
			return false;
		}
	}

	private isEssentialFolder(relativeFolderPath: string): boolean {
		const normalized = normalizeSlashes(relativeFolderPath);
		const essentialPaths = this.fileSystemService
			.getRequiredProjectPaths()
			.map((p) => normalizeSlashes(p));

		return essentialPaths.some(
			(essential) => normalized === essential || essential.startsWith(normalized + '/')
		);
	}

	public deleteFolder(
		folderNode: FolderNode,
		pd: ProjectData
	): { success: boolean; error?: string; errorCode?: 'ESSENTIAL_FOLDER' } {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const resolved = resolveContainedPath(projectPath, folderNode.path, { allowRoot: false });
			if (!resolved.ok) {
				return { success: false, error: resolved.error };
			}

			if (this.isEssentialFolder(resolved.normalizedRelative)) {
				return {
					success: false,
					error: `Cannot delete essential project folder: "${folderNode.name}"`,
					errorCode: 'ESSENTIAL_FOLDER',
				};
			}

			return this.fileSystemService.deleteFolder(resolved.fullPath);
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	public saveFile(
		relativePath: string,
		content: string,
		pd: ProjectData,
		options?: SaveFileOptions
	): { success: boolean; error?: string } {
		try {
			const resolved = this.resolveProjectFilePath(pd, relativePath);
			if (!resolved.ok) {
				return { success: false, error: resolved.error };
			}

			const dirPath = path.dirname(resolved.fullPath);
			if (!this.fileSystemService.exists(dirPath)) {
				if (options?.createDirs) {
					const createResult = this.fileSystemService.createFolder(dirPath);
					if (!createResult.success) {
						return { success: false, error: createResult.error };
					}
				} else {
					return { success: false, error: `Directory does not exist: ${dirPath}` };
				}
			}

			const exists = this.fileSystemService.exists(resolved.fullPath);
			const shouldCompress = exists && this.fileSystemService.isCompressed(resolved.fullPath);
			const success = shouldCompress
				? this.fileSystemService.saveCompressedFile(resolved.fullPath, content)
				: this.fileSystemService.saveFile(resolved.fullPath, content);

			return success ? { success: true } : { success: false };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	public pathUnion(path1: string, path2: string): string {
		return path.join(path1, path2);
	}

	public getFile(
		relativePath: string,
		pd: ProjectData
	): { success: boolean; content?: ProjectFile; error?: string } {
		try {
			const resolved = this.resolveProjectFilePath(pd, relativePath);
			if (!resolved.ok) {
				return { success: false, error: resolved.error };
			}

			if (!this.fileSystemService.exists(resolved.fullPath)) {
				return { success: false, error: 'File does not exist' };
			}

			if (this.fileSystemService.isDirectory(resolved.fullPath)) {
				return { success: false, error: 'Path is a directory' };
			}

			const content = this.fileSystemService.isCompressed(resolved.fullPath)
				? this.fileSystemService.readCompressedFile(resolved.fullPath)
				: this.fileSystemService.readFile(resolved.fullPath);

			return {
				success: true,
				content: { relativePath: resolved.normalizedRelative, content },
			};
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	public renameFile(relativePath: string, newFileName: string, pd: ProjectData): boolean {
		try {
			const nameCheck = validateEntryName(newFileName);
			if (!nameCheck.ok) {
				console.log(`Error renaming file: ${nameCheck.error}`);
				return false;
			}

			const resolved = this.resolveProjectFilePath(pd, relativePath);
			if (!resolved.ok) {
				console.log(`Error renaming file: ${resolved.error}`);
				return false;
			}

			if (!this.fileSystemService.exists(resolved.fullPath)) {
				console.log(`File does not exist: ${resolved.fullPath}`);
				return false;
			}

			const projectPath = this.fileSystemService.getProjectPath(pd);
			const directory = path.dirname(resolved.fullPath);
			const extension = path.extname(resolved.fullPath);
			const newCompletePath = path.join(directory, nameCheck.trimmed + extension);

			if (!isPathInsideRoot(projectPath, newCompletePath, { allowSame: false, followSymlinks: true })) {
				console.log('Error renaming file: Path escapes project directory');
				return false;
			}

			if (this.fileSystemService.exists(newCompletePath)) {
				console.log(`File already exists: ${newCompletePath}`);
				return false;
			}

			this.fileSystemService.renameFile(resolved.fullPath, newCompletePath);
			this.watcherManager?.notifyFilesChangedIfWatched(resolved.normalizedRelative);

			return true;
		} catch (error) {
			console.log(`Error renaming file: ${error}`);
			return false;
		}
	}

	public copyExternalFile(
		sourceAbsolutePath: string,
		destFolderRelativePath: string,
		newFileName: string,
		pd: ProjectData
	): CopyExternalFileResult {
		try {
			if (
				!sourceAbsolutePath ||
				!this.fileSystemService.exists(sourceAbsolutePath) ||
				this.fileSystemService.isDirectory(sourceAbsolutePath)
			) {
				return {
					success: false,
					error: 'Source file does not exist',
					errorCode: 'SOURCE_NOT_FOUND',
				};
			}

			const nameCheck = validateEntryName(newFileName);
			if (!nameCheck.ok) {
				return {
					success: false,
					error: nameCheck.error,
					errorCode: 'INVALID_NAME',
				};
			}
			const trimmedName = nameCheck.trimmed;

			const sourceExt = path.extname(sourceAbsolutePath);
			const finalFileName =
				sourceExt && !trimmedName.toLowerCase().endsWith(sourceExt.toLowerCase())
					? trimmedName + sourceExt
					: trimmedName;

			const normalizedDestFolder = normalizeSlashes(destFolderRelativePath);
			const destRelativePath = path.posix.join(normalizedDestFolder, finalFileName);
			const resolved = this.resolveProjectFilePath(pd, destRelativePath);
			if (!resolved.ok) {
				return { success: false, error: resolved.error, errorCode: 'INVALID_NAME' };
			}

			const parentDir = path.dirname(resolved.fullPath);
			if (!this.fileSystemService.exists(parentDir)) {
				return { success: false, error: `Directory does not exist: ${parentDir}` };
			}

			if (this.fileSystemService.exists(resolved.fullPath)) {
				return {
					success: false,
					error: 'File already exists',
					errorCode: 'FILE_EXISTS',
				};
			}

			const copied = this.fileSystemService.copyFile(sourceAbsolutePath, resolved.fullPath);
			if (!copied) {
				return { success: false, error: 'Failed to copy file' };
			}

			this.watcherManager?.notifyFilesChangedIfWatched(resolved.normalizedRelative);

			return {
				success: true,
				relativePath: resolved.normalizedRelative,
				fileName: finalFileName,
			};
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	public createFolder(
		folderNode: FolderNode,
		newFolderName: string,
		pd: ProjectData
	): { success: boolean; error?: string } {
		try {
			const nameCheck = validateEntryName(newFolderName);
			if (!nameCheck.ok) {
				return { success: false, error: nameCheck.error };
			}

			const projectPath = this.fileSystemService.getProjectPath(pd);
			const parentResolved = resolveContainedPath(projectPath, folderNode.path, {
				allowRoot: true,
			});
			if (!parentResolved.ok) {
				return { success: false, error: parentResolved.error };
			}

			const targetRel = path.posix.join(parentResolved.normalizedRelative, nameCheck.trimmed);
			const targetResolved = resolveContainedPath(projectPath, targetRel, { allowRoot: false });
			if (!targetResolved.ok) {
				return { success: false, error: targetResolved.error };
			}

			return this.fileSystemService.createFolder(targetResolved.fullPath);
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

	public toRelativePath(
		absolutePath: string,
		pd?: ProjectData
	): { success: boolean; path?: string; error?: string } {
		try {
			if (pd) {
				const projectPath = path.resolve(this.fileSystemService.getProjectPath(pd));
				const targetPath = path.resolve(absolutePath);
				const rel = path.relative(projectPath, targetPath);

				if (rel.startsWith('..') || path.isAbsolute(rel)) {
					return { success: false, error: 'Path is outside project directory' };
				}

				return { success: true, path: normalizeSlashes(rel) };
			}

			const normalized = normalizeSlashes(absolutePath);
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
