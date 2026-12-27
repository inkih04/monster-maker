import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as zlib from 'node:zlib';
import { ProjectFileManager } from '../managers/ProjectFileManager';
import { FileSystemService } from '../managers/FileSystemService';
import type { ProjectWatcherManager } from '../managers/ProjectWatcherManager';
import type { ProjectData } from '../../global/types/projectData';

describe('ProjectFileManager', () => {
	let tempDir: string;
	let pd: ProjectData;
	let projectDir: string;
	let notifySpy: ReturnType<typeof vi.fn>;
	let manager: ProjectFileManager;

	beforeEach(() => {
		tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-file-mgr-'));
		pd = { name: 'FileTest', path: tempDir };
		projectDir = path.join(tempDir, pd.name);
		fs.mkdirSync(path.join(projectDir, 'resources', 'scripts'), { recursive: true });
		fs.mkdirSync(path.join(projectDir, 'resources', 'maps', 'data'), { recursive: true });
		fs.mkdirSync(path.join(projectDir, 'exe'), { recursive: true });

		notifySpy = vi.fn();
		const mockWatcherManager = {
			notifyFilesChangedIfWatched: notifySpy,
		} as unknown as ProjectWatcherManager;

		manager = new ProjectFileManager(new FileSystemService(), mockWatcherManager);
	});

	afterEach(() => {
		fs.rmSync(tempDir, { recursive: true, force: true });
	});

	it('saves and reads plain and compressed files', () => {
		expect(manager.saveFile('resources/scripts/a.lua', 'return 1', pd)).toEqual({ success: true });
		expect(manager.getFile('a.lua', 'resources/scripts', pd)).toEqual({
			success: true,
			content: { relativePath: path.join('resources/scripts', 'a.lua'), content: 'return 1' },
		});

		const mapPath = path.join(projectDir, 'resources', 'maps', 'data', 'level.map');
		fs.writeFileSync(mapPath, zlib.deflateSync(Buffer.from('{"id":1}', 'utf-8')));
		expect(manager.saveFile('resources/maps/data/level.map', '{"id":2}', pd)).toEqual({
			success: true,
		});
		expect(fs.readFileSync(mapPath)[0]).toBe(0x78);
		expect(manager.getFile('level.map', 'resources/maps/data', pd)).toEqual({
			success: true,
			content: { relativePath: path.join('resources/maps/data', 'level.map'), content: '{"id":2}' },
		});
	});

	it('handles saveFileCompletePath and getFileFullPath edge cases', () => {
		const targetDir = path.join(projectDir, 'resources', 'newdir');
		expect(manager.saveFileCompletePath('x.txt', targetDir, 'hello')).toEqual({ success: true });
		expect(manager.getFileFullPath(path.join(targetDir, 'x.txt'))).toEqual({
			success: true,
			content: 'hello',
		});
		expect(manager.getFileFullPath(targetDir)).toEqual({
			success: false,
			error: 'Path is a directory',
		});
		expect(manager.getFileFullPath(path.join(targetDir, 'missing.txt'))).toEqual({
			success: false,
			error: 'File does not exist',
		});
	});

	it('renames and deletes files and notifies watcherManager', () => {
		manager.saveFile('resources/scripts/old.lua', 'code', pd);
		expect(manager.renameFile('old.lua', 'new', 'resources/scripts', pd)).toBe(true);
		expect(notifySpy).toHaveBeenCalledWith('old.lua');

		expect(manager.renameFile('missing.lua', 'x', 'resources/scripts', pd)).toBe(false);
		expect(manager.deleteFile('new.lua', 'resources/scripts', pd)).toBe(true);
		expect(notifySpy).toHaveBeenCalledWith('new.lua');

		manager.saveFile('resources/scripts/full.lua', 'code', pd);
		expect(manager.deleteFileFullPath('resources/scripts/full.lua', pd)).toBe(true);
		expect(notifySpy).toHaveBeenCalledWith('resources/scripts/full.lua');
	});

	it('protects essential folders from deletion and creates/deletes custom folders', () => {
		expect(manager.deleteFolder({ name: 'resources', path: 'resources' }, pd)).toMatchObject({
			success: false,
			errorCode: 'ESSENTIAL_FOLDER',
		});
		expect(manager.deleteFolder({ name: 'maps', path: 'resources/maps' }, pd)).toMatchObject({
			success: false,
			errorCode: 'ESSENTIAL_FOLDER',
		});

		expect(manager.createFolder({ name: 'resources', path: 'resources' }, 'temp', pd)).toEqual({
			success: true,
		});
		expect(manager.deleteFolder({ name: 'temp', path: 'resources/temp' }, pd)).toEqual({
			success: true,
		});
	});

	it('lists directory structure without top-level exe, lists non-hidden files, and converts paths', () => {
		fs.writeFileSync(path.join(projectDir, 'resources', 'scripts', '.gitkeep'), '');
		fs.writeFileSync(path.join(projectDir, 'resources', 'scripts', 'hero.lua'), '');

		const structure = manager.getDirectoryStructure(pd);
		expect(structure.map((f) => f.name)).toEqual(['resources']);
		expect(
			manager.getFilesInFolder(pd, { name: 'scripts', path: path.join('resources', 'scripts') })
		).toEqual(['hero.lua']);

		expect(manager.pathUnion('resources', 'scripts')).toBe(path.join('resources', 'scripts'));
		expect(manager.toRelativePath('C:\\game\\resources\\scripts\\hero.lua')).toEqual({
			success: true,
			path: 'resources/scripts/hero.lua',
		});
		expect(manager.toRelativePath('/tmp/other/file.txt')).toEqual({
			success: false,
			error: 'Path does not contain resources/',
		});
	});
});
