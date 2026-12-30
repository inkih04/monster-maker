import * as fs from 'fs';
import * as path from 'path';
import { log } from 'console';
import { app } from 'electron';
import { ProjectsConfig } from '../../global/types/projectConfig';
import { ProjectData } from '../../global/types/projectData';
import { FileSystemService } from './FileSystemService';
import { EngineConfigManager } from './EngineConfigManager';
import { validateEntryName } from './pathSecurity';

export class ProjectConfigManager {
	private readonly configPath: string;
	private config: ProjectsConfig;
	private readonly fileSystemService: FileSystemService;
	private readonly engineConfigManager: EngineConfigManager;
	private activeProjectRoot: string | null = null;

	constructor(
		fileSystemService: FileSystemService = new FileSystemService(),
		engineConfigManager?: EngineConfigManager
	) {
		this.configPath = this.getConfigPath();
		this.fileSystemService = fileSystemService;
		this.engineConfigManager =
			engineConfigManager ?? new EngineConfigManager(this.fileSystemService);
		this.config = this.loadConfig();
	}

	private getConfigPath(): string {
		const envConfigPath = process.env.MONSTER_MAKER_CONFIG_PATH;
		if (envConfigPath && envConfigPath.trim().length > 0) {
			return envConfigPath;
		}
		if (!app.isPackaged) {
			return path.join(process.cwd(), 'src', 'assets', 'projects.json');
		}
		return path.join(app.getPath('userData'), 'projects.json');
	}

	public getDefaultResourcesPath(): string {
		if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
			return path.join(process.cwd(), 'default');
		}
		return path.join(process.resourcesPath, 'default');
	}

	public getEngineSourcePath(): string {
		if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
			return path.join(process.cwd(), 'engine', 'exe');
		}
		const userExeDir = path.join(app.getPath('userData'), 'engine', 'exe');
		if (fs.existsSync(userExeDir)) {
			try {
				const entries = fs.readdirSync(userExeDir);
				const hasActiveBinary = entries.some((entry) => !/_\d{4}-\d{2}-\d{2}/.test(entry));
				if (hasActiveBinary) {
					return userExeDir;
				}
			} catch {
				// Fall back to bundled engine executables if userData dir cannot be read
			}
		}
		return path.join(process.resourcesPath, 'engine', 'exe');
	}

	public getShaderSourcePath(): string {
		if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
			return path.join(process.cwd(), 'engine', 'shaders');
		}
		return path.join(process.resourcesPath, 'engine', 'shaders');
	}

	public setActiveProject(pd: ProjectData | null): void {
		if (!pd) {
			this.activeProjectRoot = null;
			return;
		}
		if (!pd.path || !validateEntryName(pd.name).ok) {
			this.activeProjectRoot = null;
			return;
		}
		const projectPath = path.resolve(this.fileSystemService.getProjectPath(pd));
		this.activeProjectRoot = this.fileSystemService.exists(projectPath) ? projectPath : null;
	}

	public getActiveProjectRoot(): string | null {
		return this.activeProjectRoot;
	}

	public getAllowedProjectRoots(): string[] {
		return this.activeProjectRoot ? [this.activeProjectRoot] : [];
	}

	public validateProjectPath(pd: ProjectData): boolean {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);

			if (!this.fileSystemService.exists(projectPath)) {
				return false;
			}

			const requiredPaths = this.fileSystemService.getRequiredProjectPaths();
			return this.fileSystemService.validateRequiredDirectories(projectPath, requiredPaths);
		} catch (error) {
			log(error + ' (fail while validating project path)');
			return false;
		}
	}

	public loadConfig(): ProjectsConfig {
		try {
			log('loading Configuration');
			const config = this.fileSystemService.readJSON<ProjectsConfig>(this.configPath);

			if (config) {
				const validProjects = config.projects.filter((project) =>
					this.validateProjectPath(project)
				);

				if (validProjects.length !== config.projects.length) {
					const validatedConfig: ProjectsConfig = { projects: validProjects };
					this.config = validatedConfig;
					this.saveProjectConfiguration();
					console.log(
						`Cleaned up ${config.projects.length - validProjects.length} invalid projects`
					);
					return validatedConfig;
				}

				return config;
			} else {
				const defaultConfig: ProjectsConfig = { projects: [] };
				this.fileSystemService.writeJSON(this.configPath, defaultConfig);
				return defaultConfig;
			}
		} catch (error) {
			console.log(error + ' (fail while loading projects)');
		}

		return { projects: [] };
	}

	public saveProjectConfiguration(): void {
		this.fileSystemService.writeJSON(this.configPath, this.config);
	}

	public removeProject(pd: ProjectData): void {
		console.log(pd);
		if (
			this.activeProjectRoot &&
			pd.path &&
			this.activeProjectRoot === path.resolve(this.fileSystemService.getProjectPath(pd))
		) {
			this.activeProjectRoot = null;
		}
		this.config.projects = this.config.projects.filter((p) => p.name !== pd.name);
		this.saveProjectConfiguration();
	}

	private addProjectData(pd: ProjectData): void {
		try {
			const projectPath = this.fileSystemService.getProjectPath(pd);
			const existingIndex = this.config.projects.findIndex(
				(p) => this.fileSystemService.getProjectPath(p) === projectPath
			);

			if (existingIndex === -1) {
				pd.color = this.getRandomColor();
				this.config.projects.push(pd);
				this.saveProjectConfiguration();
			}
		} catch (error) {
			log(error + ' (fail while adding the project)');
		}
	}

	public saveLanguage(lng: string): void {
		this.config.language = lng;
		this.saveProjectConfiguration();
	}

	public getLanguage(): string | undefined {
		return this.config.language;
	}

	public openProjectDirectory(pd: ProjectData): boolean {
		try {
			if (!pd.path || !validateEntryName(pd.name).ok) {
				return false;
			}
			if (!this.validateProjectPath(pd)) {
				return false;
			}

			this.addProjectData(pd);
			this.engineConfigManager.ensureEngineConfig(pd);
			this.setActiveProject(pd);

			return true;
		} catch (error) {
			log(error + ' (fail while opening project directory)');
			return false;
		}
	}

	public createProjectDirectory(pd: ProjectData): boolean {
		try {
			if (!pd.path || !validateEntryName(pd.name).ok) {
				return false;
			}
			const projectPath = this.fileSystemService.getProjectPath(pd);

			if (this.fileSystemService.exists(projectPath)) {
				return false;
			}

			const requiredPaths = this.fileSystemService.getRequiredProjectPaths();
			this.fileSystemService.createDirectories(projectPath, requiredPaths);

			const defaultResourcesPath = this.getDefaultResourcesPath();
			if (this.fileSystemService.exists(defaultResourcesPath)) {
				this.fileSystemService.copyDirectoryRecursive(
					defaultResourcesPath,
					path.join(projectPath, 'resources')
				);
			}

			const enginePath = this.getEngineSourcePath();
			this.fileSystemService.copyDirectoryContent(
				enginePath,
				projectPath,
				/_\d{4}-\d{2}-\d{2}/
			);

			const shadersPath = this.getShaderSourcePath();
			if (this.fileSystemService.exists(shadersPath)) {
				this.fileSystemService.copyDirectoryContent(
					shadersPath,
					path.join(projectPath, path.join('resources', 'shaders'))
				);
			}

			this.addProjectData(pd);
			this.engineConfigManager.ensureEngineConfig(pd);
			this.setActiveProject(pd);

			return true;
		} catch (error) {
			log(error + ' (fail while creating project directory)');
			return false;
		}
	}

	private getRandomColor(): string {
		const colors = ['#45B7D1', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2', '#F8B195'];
		return colors[Math.floor(Math.random() * colors.length)];
	}
}
