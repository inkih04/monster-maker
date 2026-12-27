import { ProjectData } from '../../global/types/projectData';
import { FileSystemService } from './FileSystemService';

export class MapManager {
	constructor(private readonly fileSystemService: FileSystemService = new FileSystemService()) {}

	public async compressAllMaps(
		pd: ProjectData
	): Promise<{ success: boolean; count: number; error?: string }> {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const mapFiles = this.fileSystemService.findFilesByExtension(projectPath, '.map');
			let count = 0;

			for (const filePath of mapFiles) {
				if (this.fileSystemService.isCompressed(filePath)) continue;
				const content = this.fileSystemService.readFile(filePath);
				const ok = this.fileSystemService.saveCompressedFile(filePath, content);
				if (ok) count++;
			}

			return { success: true, count };
		} catch (error) {
			return { success: false, count: 0, error: String(error) };
		}
	}

	public async decompressAllMaps(
		pd: ProjectData
	): Promise<{ success: boolean; count: number; error?: string }> {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const mapFiles = this.fileSystemService.findFilesByExtension(projectPath, '.map');
			let count = 0;

			for (const filePath of mapFiles) {
				if (!this.fileSystemService.isCompressed(filePath)) continue;
				const content = this.fileSystemService.readCompressedFile(filePath);
				const ok = this.fileSystemService.saveFile(filePath, content);
				if (ok) count++;
			}

			return { success: true, count };
		} catch (error) {
			return { success: false, count: 0, error: String(error) };
		}
	}
}
