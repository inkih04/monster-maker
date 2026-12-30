import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
	createProjectFileProtocolHandler,
	isPathInsideRoot,
	resolveContainedPath,
	validateEntryName,
} from '../managers/pathSecurity';

describe('pathSecurity', () => {
	let tempRoot: string;
	let projectDir: string;
	let outsideDir: string;
	let insideFile: string;
	let outsideFile: string;
	let symlinkToOutsideFile: string;
	let symlinkToOutsideDir: string;

	beforeEach(() => {
		tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-path-sec-'));
		projectDir = path.join(tempRoot, 'MyProject');
		outsideDir = path.join(tempRoot, 'Outside');

		fs.mkdirSync(path.join(projectDir, 'resources', 'sprites'), { recursive: true });
		fs.mkdirSync(outsideDir, { recursive: true });

		insideFile = path.join(projectDir, 'resources', 'sprites', 'hero.png');
		outsideFile = path.join(outsideDir, 'secret.txt');
		fs.writeFileSync(insideFile, 'png-bytes');
		fs.writeFileSync(outsideFile, 'top-secret');

		symlinkToOutsideFile = path.join(projectDir, 'resources', 'leak.txt');
		fs.symlinkSync(outsideFile, symlinkToOutsideFile);

		symlinkToOutsideDir = path.join(projectDir, 'resources', 'escape-dir');
		fs.symlinkSync(outsideDir, symlinkToOutsideDir);
	});

	afterEach(() => {
		fs.rmSync(tempRoot, { recursive: true, force: true });
	});

	it('validates entry names and rejects traversal or invalid characters', () => {
		expect(validateEntryName('hero.png')).toEqual({ ok: true, trimmed: 'hero.png' });
		expect(validateEntryName('  maps  ')).toEqual({ ok: true, trimmed: 'maps' });
		expect(validateEntryName('')).toMatchObject({ ok: false });
		expect(validateEntryName('   ')).toMatchObject({ ok: false });
		expect(validateEntryName('.')).toMatchObject({ ok: false });
		expect(validateEntryName('..')).toMatchObject({ ok: false });
		expect(validateEntryName('../escape')).toMatchObject({ ok: false });
		expect(validateEntryName('sub/name')).toMatchObject({ ok: false });
		expect(validateEntryName('sub\\name')).toMatchObject({ ok: false });
		expect(validateEntryName('bad\0name')).toMatchObject({ ok: false });
	});

	it('enforces lexical and canonical (symlink-safe) containment', () => {
		expect(isPathInsideRoot(projectDir, insideFile)).toBe(true);
		expect(isPathInsideRoot(projectDir, projectDir)).toBe(false);
		expect(isPathInsideRoot(projectDir, projectDir, { allowSame: true })).toBe(true);

		expect(isPathInsideRoot(projectDir, outsideFile)).toBe(false);
		expect(isPathInsideRoot(projectDir, symlinkToOutsideFile)).toBe(false);
		expect(isPathInsideRoot(projectDir, path.join(symlinkToOutsideDir, 'new-file.txt'))).toBe(
			false
		);
		expect(isPathInsideRoot(projectDir, `${insideFile}\0.png`)).toBe(false);
	});

	it('resolves contained paths and normalizes backslashes', () => {
		expect(resolveContainedPath(projectDir, 'resources\\sprites\\hero.png')).toEqual({
			ok: true,
			fullPath: insideFile,
			normalizedRelative: 'resources/sprites/hero.png',
		});

		expect(resolveContainedPath(projectDir, '', { allowRoot: true })).toEqual({
			ok: true,
			fullPath: projectDir,
			normalizedRelative: '',
		});

		expect(resolveContainedPath(projectDir, '../Outside/secret.txt')).toMatchObject({
			ok: false,
		});
		expect(resolveContainedPath(projectDir, 'resources/leak.txt')).toMatchObject({
			ok: false,
		});
		expect(resolveContainedPath(projectDir, 'resources/escape-dir/future.txt')).toMatchObject({
			ok: false,
		});
		expect(resolveContainedPath(projectDir, 'resources/sprites/a\0b.png')).toMatchObject({
			ok: false,
		});
	});

	it('hardens project-file:// protocol handler against out-of-root and malformed requests', async () => {
		const mockFetch = vi.fn(async (url: string) => new Response(`served:${url}`, { status: 200 }));
		let allowedRoots: string[] = [projectDir];
		const handler = createProjectFileProtocolHandler(() => allowedRoots, mockFetch);

		// Valid file inside active project
		const okRes = await handler({ url: `project-file://${encodeURI(insideFile)}?v=1#hash` });
		expect(okRes.status).toBe(200);
		expect(mockFetch).toHaveBeenCalledWith(pathToFileURL(fs.realpathSync(insideFile)).toString());

		// Outside project root
		const outsideRes = await handler({ url: `project-file://${encodeURI(outsideFile)}` });
		expect(outsideRes.status).toBe(403);

		// ../ traversal escaping project root
		const traversalUrl = `project-file://${encodeURI(
			`${projectDir}/resources/../../Outside/secret.txt`
		)}`;
		expect((await handler({ url: traversalUrl })).status).toBe(403);

		// Symlink inside project pointing outside
		expect(
			(await handler({ url: `project-file://${encodeURI(symlinkToOutsideFile)}` })).status
		).toBe(403);

		// Directory instead of file
		expect(
			(await handler({ url: `project-file://${encodeURI(path.join(projectDir, 'resources'))}` }))
				.status
		).toBe(403);

		// Missing file
		expect(
			(
				await handler({
					url: `project-file://${encodeURI(path.join(projectDir, 'resources', 'missing.png'))}`,
				})
			).status
		).toBe(404);

		// Malformed URI & null byte
		expect((await handler({ url: 'project-file://%E0%A4%A' })).status).toBe(400);
		expect((await handler({ url: `project-file://${encodeURI(insideFile)}%00.png` })).status).toBe(
			400
		);

		// Wrong scheme
		expect((await handler({ url: 'file:///etc/passwd' })).status).toBe(403);

		// No active project
		allowedRoots = [];
		expect((await handler({ url: `project-file://${encodeURI(insideFile)}` })).status).toBe(403);
		expect(mockFetch).toHaveBeenCalledTimes(1);
	});
});
