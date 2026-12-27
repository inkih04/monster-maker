import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { EngineConfigManager } from '../managers/EngineConfigManager';
import { FileSystemService } from '../managers/FileSystemService';
import { DEFAULT_ENGINE_CONFIG, type GameConfig } from '../../global/types/engineConfig';
import type { ProjectData } from '../../global/types/projectData';

describe('EngineConfigManager', () => {
	let tempDir: string;
	let pd: ProjectData;
	let fsService: FileSystemService;
	let manager: EngineConfigManager;

	beforeEach(() => {
		tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-engine-cfg-'));
		pd = { name: 'TestGame', path: tempDir };
		fs.mkdirSync(path.join(tempDir, pd.name), { recursive: true });
		fsService = new FileSystemService();
		manager = new EngineConfigManager(fsService);
	});

	afterEach(() => {
		fs.rmSync(tempDir, { recursive: true, force: true });
	});

	it('ensureEngineConfig creates default .engineConfig.json when missing and does not overwrite existing', () => {
		const cfgPath = path.join(tempDir, pd.name, '.engineConfig.json');
		expect(fs.existsSync(cfgPath)).toBe(false);

		manager.ensureEngineConfig(pd);
		expect(fs.existsSync(cfgPath)).toBe(true);
		expect(JSON.parse(fs.readFileSync(cfgPath, 'utf-8'))).toEqual(DEFAULT_ENGINE_CONFIG);

		const custom = { ...DEFAULT_ENGINE_CONFIG, shaders: { custom: 9 } };
		fs.writeFileSync(cfgPath, JSON.stringify(custom), 'utf-8');
		manager.ensureEngineConfig(pd);
		expect(JSON.parse(fs.readFileSync(cfgPath, 'utf-8'))).toEqual(custom);
	});

	it('getEngineConfig returns defaults when file missing and reads saved config', () => {
		expect(manager.getEngineConfig(pd)).toEqual({
			success: true,
			config: DEFAULT_ENGINE_CONFIG,
		});

		const custom = { ...DEFAULT_ENGINE_CONFIG, tags: { boss: 'Boss' } };
		fs.writeFileSync(
			path.join(tempDir, pd.name, '.engineConfig.json'),
			JSON.stringify(custom),
			'utf-8'
		);
		expect(manager.getEngineConfig(pd)).toEqual({ success: true, config: custom });
	});

	it('updateShaders, updateTags, and updateGameConfig preserve sibling sections', () => {
		const shaders = { default: 0, glow: 3 };
		const tags = { player: 'Player' };
		const gameConfig: GameConfig = { ...DEFAULT_ENGINE_CONFIG.gameConfig, gameName: 'RPG' };

		expect(manager.updateShaders(pd, shaders)).toEqual({ success: true });
		expect(manager.updateTags(pd, tags)).toEqual({ success: true });
		expect(manager.updateGameConfig(pd, gameConfig)).toEqual({ success: true });

		expect(manager.getEngineConfig(pd)).toEqual({
			success: true,
			config: { shaders, tags, gameConfig },
		});
	});

	it('returns error when writeJSON fails or throws', () => {
		vi.spyOn(fsService, 'writeJSON').mockReturnValueOnce(false);
		expect(manager.updateShaders(pd, { a: 1 })).toEqual({
			success: false,
			error: 'writeJSON returned false',
		});

		vi.spyOn(fsService, 'readJSON').mockImplementationOnce(() => {
			throw new Error('disk failure');
		});
		expect(manager.getEngineConfig(pd)).toEqual({
			success: false,
			error: 'Error: disk failure',
		});
	});
});
