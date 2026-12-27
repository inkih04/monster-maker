import * as path from 'path';
import { log } from 'console';
import { ProjectData } from '../../global/types/projectData';
import { EngineConfig, DEFAULT_ENGINE_CONFIG, GameConfig } from '../../global/types/engineConfig';
import { FileSystemService } from './FileSystemService';

const ENGINE_CONFIG_FILENAME = '.engineConfig.json';

export class EngineConfigManager {
	constructor(private readonly fileSystemService: FileSystemService = new FileSystemService()) {}

	private getEngineConfigPath(pd: ProjectData): string {
		return path.join(this.fileSystemService.getProjectPath(pd), ENGINE_CONFIG_FILENAME);
	}

	public ensureEngineConfig(pd: ProjectData): void {
		const cfgPath = this.getEngineConfigPath(pd);
		if (!this.fileSystemService.exists(cfgPath)) {
			this.fileSystemService.writeJSON<EngineConfig>(cfgPath, DEFAULT_ENGINE_CONFIG);
			log(`Created default ${ENGINE_CONFIG_FILENAME} for project "${pd.name}"`);
		}
	}

	public getEngineConfig(pd: ProjectData): {
		success: boolean;
		config?: EngineConfig;
		error?: string;
	} {
		try {
			const cfgPath = this.getEngineConfigPath(pd);
			const cfg = this.fileSystemService.readJSON<EngineConfig>(cfgPath);
			if (cfg) {
				return { success: true, config: cfg };
			}
			return { success: true, config: { ...DEFAULT_ENGINE_CONFIG } };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	private updateSection<K extends keyof EngineConfig>(
		pd: ProjectData,
		key: K,
		value: EngineConfig[K]
	): { success: boolean; error?: string } {
		try {
			const cfgPath = this.getEngineConfigPath(pd);
			const existing = this.fileSystemService.readJSON<EngineConfig>(cfgPath) ?? {
				...DEFAULT_ENGINE_CONFIG,
			};

			const updated: EngineConfig = { ...existing, [key]: value };

			const ok = this.fileSystemService.writeJSON<EngineConfig>(cfgPath, updated);
			if (ok) {
				return { success: true };
			}
			return { success: false, error: 'writeJSON returned false' };
		} catch (error) {
			return { success: false, error: String(error) };
		}
	}

	public updateShaders(
		pd: ProjectData,
		shaders: Record<string, number>
	): { success: boolean; error?: string } {
		return this.updateSection(pd, 'shaders', shaders);
	}

	public updateTags(
		pd: ProjectData,
		tags: Record<string, string>
	): { success: boolean; error?: string } {
		return this.updateSection(pd, 'tags', tags);
	}

	public updateGameConfig(
		pd: ProjectData,
		gameConfig: GameConfig
	): { success: boolean; error?: string } {
		return this.updateSection(pd, 'gameConfig', gameConfig);
	}
}
