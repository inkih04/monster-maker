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

	it('saves and reads plain and compressed files with unified relativePath', () => {
		expect(manager.saveFile('resources/scripts/a.lua', 'return 1', pd)).toEqual({ success: true });
		expect(manager.getFile('resources/scripts/a.lua', pd)).toEqual({
			success: true,
			content: { relativePath: 'resources/scripts/a.lua', content: 'return 1' },
		});

		const mapPath = path.join(projectDir, 'resources', 'maps', 'data', 'level.map');
		fs.writeFileSync(mapPath, zlib.deflateSync(Buffer.from('{"id":1}', 'utf-8')));
		expect(manager.saveFile('resources/maps/data/level.map', '{"id":2}', pd)).toEqual({
			success: true,
		});
		expect(fs.readFileSync(mapPath)[0]).toBe(0x78);
		expect(manager.getFile('resources/maps/data/level.map', pd)).toEqual({
			success: true,
			content: { relativePath: 'resources/maps/data/level.map', content: '{"id":2}' },
		});
	});

	it('supports createDirs option for missing parent and hidden directories', () => {
		expect(
			manager.saveFile('resources/ui/.menu/menu_HTML.rmli', '<rml/>', pd).success
		).toBe(false);

		expect(
			manager.saveFile('resources/ui/.menu/menu_HTML.rmli', '<rml/>', pd, { createDirs: true })
		).toEqual({ success: true });
		expect(manager.getFile('resources/ui/.menu/menu_HTML.rmli', pd)).toEqual({
			success: true,
			content: { relativePath: 'resources/ui/.menu/menu_HTML.rmli', content: '<rml/>' },
		});
	});

	it('rejects path traversal escaping the project directory', () => {
		expect(manager.getFile('../outside.txt', pd)).toEqual({
			success: false,
			error: 'Path escapes project directory',
		});
		expect(manager.saveFile('../../escape.txt', 'bad', pd, { createDirs: true })).toEqual({
			success: false,
			error: 'Path escapes project directory',
		});
		expect(manager.deleteFile('../outside.txt', pd)).toBe(false);
		expect(manager.renameFile('../outside.txt', 'new', pd)).toBe(false);
	});

	it('renames and deletes files and notifies watcherManager with full relative path', () => {
		manager.saveFile('resources/scripts/old.lua', 'code', pd);
		expect(manager.renameFile('resources/scripts/old.lua', 'new', pd)).toBe(true);
		expect(notifySpy).toHaveBeenCalledWith('resources/scripts/old.lua');

		expect(manager.renameFile('resources/scripts/missing.lua', 'x', pd)).toBe(false);
		expect(manager.deleteFile('resources/scripts/new.lua', pd)).toBe(true);
		expect(notifySpy).toHaveBeenCalledWith('resources/scripts/new.lua');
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
		expect(
			manager.toRelativePath(path.join(projectDir, 'resources', 'scripts', 'hero.lua'), pd)
		).toEqual({
			success: true,
			path: 'resources/scripts/hero.lua',
		});
		expect(manager.toRelativePath(path.join(tempDir, 'outside.txt'), pd)).toEqual({
			success: false,
			error: 'Path is outside project directory',
		});
	});

	it('copyExternalFile copies text and binary files, preserves extension, prevents overwrite, and notifies watcher', () => {
		const externalDir = path.join(tempDir, 'external');
		fs.mkdirSync(externalDir, { recursive: true });
		const binarySrc = path.join(externalDir, 'sprite.png');
		const binaryData = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
		fs.writeFileSync(binarySrc, binaryData);

		const textSrc = path.join(externalDir, 'notes.txt');
		fs.writeFileSync(textSrc, 'hello world', 'utf-8');

		// Copies binary preserving extension automatically
		const res1 = manager.copyExternalFile(binarySrc, 'resources/scripts', 'hero', pd);
		expect(res1).toEqual({
			success: true,
			relativePath: 'resources/scripts/hero.png',
			fileName: 'hero.png',
		});
		expect(fs.readFileSync(path.join(projectDir, 'resources', 'scripts', 'hero.png'))).toEqual(
			binaryData
		);
		expect(notifySpy).toHaveBeenCalledWith('resources/scripts/hero.png');

		// Does not double extension when user already typed it
		const res2 = manager.copyExternalFile(textSrc, 'resources/scripts', 'readme.txt', pd);
		expect(res2).toEqual({
			success: true,
			relativePath: 'resources/scripts/readme.txt',
			fileName: 'readme.txt',
		});
		expect(
			fs.readFileSync(path.join(projectDir, 'resources', 'scripts', 'readme.txt'), 'utf-8')
		).toBe('hello world');

		// Rejects overwriting existing file
		expect(manager.copyExternalFile(binarySrc, 'resources/scripts', 'hero', pd)).toEqual({
			success: false,
			error: 'File already exists',
			errorCode: 'FILE_EXISTS',
		});

		// Rejects missing source or directory source
		expect(
			manager.copyExternalFile(path.join(externalDir, 'missing.png'), 'resources/scripts', 'x', pd)
		).toEqual({
			success: false,
			error: 'Source file does not exist',
			errorCode: 'SOURCE_NOT_FOUND',
		});
		expect(manager.copyExternalFile(externalDir, 'resources/scripts', 'dir', pd)).toEqual({
			success: false,
			error: 'Source file does not exist',
			errorCode: 'SOURCE_NOT_FOUND',
		});

		// Rejects invalid name / traversal
		expect(manager.copyExternalFile(textSrc, 'resources/scripts', '../escape', pd)).toEqual({
			success: false,
			error: 'Invalid file name',
			errorCode: 'INVALID_NAME',
		});
		expect(manager.copyExternalFile(textSrc, '../../outside', 'safe', pd)).toEqual({
			success: false,
			error: 'Path escapes project directory',
			errorCode: 'INVALID_NAME',
		});
	});

	it('blocks traversal, essential-folder bypasses, invalid rename targets, and symlink escapes', () => {
		const outsideDir = path.join(tempDir, 'Outside');
		fs.mkdirSync(outsideDir, { recursive: true });
		const outsideFile = path.join(outsideDir, 'secret.txt');
		fs.writeFileSync(outsideFile, 'secret');

		// deleteFolder blocks traversal outside project and .. bypass to essential folder
		expect(manager.deleteFolder({ name: 'Outside', path: '../Outside' }, pd)).toEqual({
			success: false,
			error: 'Path escapes project directory',
		});
		expect(fs.existsSync(outsideDir)).toBe(true);

		expect(
			manager.deleteFolder({ name: 'bypass', path: 'resources/temp/../maps' }, pd)
		).toMatchObject({
			success: false,
			errorCode: 'ESSENTIAL_FOLDER',
		});
		expect(fs.existsSync(path.join(projectDir, 'resources', 'maps'))).toBe(true);

		// createFolder blocks invalid names and escaping parent path
		expect(manager.createFolder({ name: 'resources', path: 'resources' }, '../escape', pd)).toEqual(
			{
				success: false,
				error: 'Invalid file name',
			}
		);
		expect(manager.createFolder({ name: 'resources', path: 'resources' }, 'a/b', pd)).toEqual({
			success: false,
			error: 'Invalid file name',
		});
		expect(manager.createFolder({ name: 'bad', path: '../Outside' }, 'injected', pd)).toEqual({
			success: false,
			error: 'Path escapes project directory',
		});

		// getFilesInFolder returns empty for escaping folder paths
		expect(manager.getFilesInFolder(pd, { name: 'Outside', path: '../Outside' })).toEqual([]);

		// renameFile rejects traversal or invalid names
		manager.saveFile('resources/scripts/valid.lua', 'return 1', pd);
		expect(manager.renameFile('resources/scripts/valid.lua', '../escape', pd)).toBe(false);
		expect(manager.renameFile('resources/scripts/valid.lua', 'sub/escape', pd)).toBe(false);
		expect(manager.renameFile('resources/scripts/valid.lua', '..', pd)).toBe(false);
		expect(manager.renameFile('resources/scripts/valid.lua', 'bad\0name', pd)).toBe(false);

		// Symlink inside project pointing outside is blocked for get/save/delete
		const linkPath = path.join(projectDir, 'resources', 'scripts', 'link.txt');
		fs.symlinkSync(outsideFile, linkPath);
		expect(manager.getFile('resources/scripts/link.txt', pd)).toEqual({
			success: false,
			error: 'Path escapes project directory',
		});
		expect(manager.saveFile('resources/scripts/link.txt', 'overwrite', pd)).toEqual({
			success: false,
			error: 'Path escapes project directory',
		});
		expect(manager.deleteFile('resources/scripts/link.txt', pd)).toBe(false);
		expect(fs.readFileSync(outsideFile, 'utf-8')).toBe('secret');
	});
});
