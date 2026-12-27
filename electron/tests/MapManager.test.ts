import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as zlib from 'node:zlib';
import { MapManager } from '../managers/MapManager';
import { FileSystemService } from '../managers/FileSystemService';
import type { ProjectData } from '../../global/types/projectData';

describe('MapManager', () => {
	let tempDir: string;
	let pd: ProjectData;
	let mapsDir: string;
	let fsService: FileSystemService;
	let manager: MapManager;

	beforeEach(() => {
		tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-map-mgr-'));
		pd = { name: 'MapTest', path: tempDir };
		mapsDir = path.join(tempDir, pd.name, 'resources', 'maps', 'data');
		fs.mkdirSync(mapsDir, { recursive: true });
		fsService = new FileSystemService();
		manager = new MapManager(fsService);
	});

	afterEach(() => {
		fs.rmSync(tempDir, { recursive: true, force: true });
	});

	it('compressAllMaps compresses only uncompressed .map files and ignores non-map files', async () => {
		const plainMap = path.join(mapsDir, 'a.map');
		const alreadyCompressed = path.join(mapsDir, 'b.map');
		const otherFile = path.join(mapsDir, 'notes.txt');

		fs.writeFileSync(plainMap, '{"tiles":[1,2]}', 'utf-8');
		fs.writeFileSync(alreadyCompressed, zlib.deflateSync(Buffer.from('{"tiles":[3]}', 'utf-8')));
		fs.writeFileSync(otherFile, 'plain text', 'utf-8');

		const result = await manager.compressAllMaps(pd);
		expect(result).toEqual({ success: true, count: 1 });
		expect(fs.readFileSync(plainMap)[0]).toBe(0x78);
		expect(fs.readFileSync(alreadyCompressed)[0]).toBe(0x78);
		expect(fs.readFileSync(otherFile, 'utf-8')).toBe('plain text');
	});

	it('decompressAllMaps decompresses only compressed .map files', async () => {
		const compressedMap = path.join(mapsDir, 'a.map');
		const plainMap = path.join(mapsDir, 'b.map');

		fs.writeFileSync(compressedMap, zlib.deflateSync(Buffer.from('{"tiles":[9]}', 'utf-8')));
		fs.writeFileSync(plainMap, '{"tiles":[0]}', 'utf-8');

		const result = await manager.decompressAllMaps(pd);
		expect(result).toEqual({ success: true, count: 1 });
		expect(fs.readFileSync(compressedMap, 'utf-8')).toBe('{"tiles":[9]}');
		expect(fs.readFileSync(plainMap, 'utf-8')).toBe('{"tiles":[0]}');
	});

	it('returns count 0 and error when filesystem throws', async () => {
		vi.spyOn(fsService, 'findFilesByExtension').mockImplementation(() => {
			throw new Error('scan failed');
		});

		expect(await manager.compressAllMaps(pd)).toEqual({
			success: false,
			count: 0,
			error: 'Error: scan failed',
		});
		expect(await manager.decompressAllMaps(pd)).toEqual({
			success: false,
			count: 0,
			error: 'Error: scan failed',
		});
	});
});
