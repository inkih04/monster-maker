import * as fs from 'fs';
import * as path from 'path';
import { pathToFileURL } from 'node:url';
import checkInvalidChars from '../../global/checks/checkInvalidChars';

export type ResolvedContainedPath =
	| { ok: true; fullPath: string; normalizedRelative: string }
	| { ok: false; error: string };

export type ValidatedEntryName = { ok: true; trimmed: string } | { ok: false; error: string };

export function normalizeSlashes(p: string): string {
	return p.replace(/\\/g, '/');
}

export function resolveCanonicalPath(targetPath: string): string {
	const resolved = path.resolve(targetPath);

	if (fs.existsSync(resolved)) {
		return fs.realpathSync(resolved);
	}

	const missingSegments: string[] = [];
	let current = resolved;
	let previous = '';

	while (current !== previous && !fs.existsSync(current)) {
		missingSegments.unshift(path.basename(current));
		previous = current;
		current = path.dirname(current);
	}

	const canonicalBase = fs.existsSync(current) ? fs.realpathSync(current) : current;
	return path.resolve(canonicalBase, ...missingSegments);
}

export function isPathInsideRoot(
	rootDir: string,
	targetPath: string,
	options?: { allowSame?: boolean; followSymlinks?: boolean }
): boolean {
	if (!rootDir || !targetPath || rootDir.includes('\0') || targetPath.includes('\0')) {
		return false;
	}

	const allowSame = options?.allowSame ?? false;
	const followSymlinks = options?.followSymlinks ?? true;

	const resolvedRoot = path.resolve(rootDir);
	const resolvedTarget = path.resolve(targetPath);
	const lexicalRel = path.relative(resolvedRoot, resolvedTarget);

	if (lexicalRel.startsWith('..') || path.isAbsolute(lexicalRel)) {
		return false;
	}
	if (!allowSame && lexicalRel === '') {
		return false;
	}

	if (!followSymlinks) {
		return true;
	}

	try {
		const canonicalRoot = resolveCanonicalPath(resolvedRoot);
		const canonicalTarget = resolveCanonicalPath(resolvedTarget);
		const canonicalRel = path.relative(canonicalRoot, canonicalTarget);

		if (canonicalRel.startsWith('..') || path.isAbsolute(canonicalRel)) {
			return false;
		}
		if (!allowSame && canonicalRel === '') {
			return false;
		}
		return true;
	} catch {
		return false;
	}
}

export function resolveContainedPath(
	rootDir: string,
	relativeOrChildPath: string,
	options?: { allowRoot?: boolean }
): ResolvedContainedPath {
	if (!rootDir || rootDir.includes('\0') || relativeOrChildPath.includes('\0')) {
		return { ok: false, error: 'Invalid path' };
	}

	const resolvedRoot = path.resolve(rootDir);
	const normalizedInput = normalizeSlashes(relativeOrChildPath);
	const fullPath = path.resolve(resolvedRoot, normalizedInput);

	if (
		!isPathInsideRoot(resolvedRoot, fullPath, {
			allowSame: options?.allowRoot ?? false,
			followSymlinks: true,
		})
	) {
		return { ok: false, error: 'Path escapes project directory' };
	}

	return {
		ok: true,
		fullPath,
		normalizedRelative: normalizeSlashes(path.relative(resolvedRoot, fullPath)),
	};
}

export function validateEntryName(name: string): ValidatedEntryName {
	if (typeof name !== 'string') {
		return { ok: false, error: 'Invalid file name' };
	}
	const trimmed = name.trim();
	if (!trimmed || !checkInvalidChars(trimmed)) {
		return { ok: false, error: 'Invalid file name' };
	}
	return { ok: true, trimmed };
}

export function createProjectFileProtocolHandler(
	getAllowedRoots: () => string[],
	fetchImpl: (url: string) => Promise<Response>
): (request: { url: string }) => Promise<Response> {
	return async (request: { url: string }): Promise<Response> => {
		const prefix = 'project-file://';
		if (!request.url.startsWith(prefix)) {
			return new Response('Forbidden', { status: 403 });
		}

		const rawWithoutPrefix = request.url.slice(prefix.length).split(/[?#]/, 1)[0];
		let decodedPath: string;
		try {
			decodedPath = decodeURIComponent(rawWithoutPrefix);
		} catch {
			return new Response('Bad Request', { status: 400 });
		}

		if (!decodedPath || decodedPath.includes('\0')) {
			return new Response('Bad Request', { status: 400 });
		}

		if (process.platform === 'win32' && /^\/[a-zA-Z]:/.test(decodedPath)) {
			decodedPath = decodedPath.slice(1);
		}

		const allowedRoots = getAllowedRoots();
		if (allowedRoots.length === 0) {
			return new Response('Forbidden', { status: 403 });
		}

		const resolvedTarget = path.resolve(decodedPath);
		if (!fs.existsSync(resolvedTarget)) {
			return new Response('Not Found', { status: 404 });
		}

		try {
			if (!fs.statSync(resolvedTarget).isFile()) {
				return new Response('Forbidden', { status: 403 });
			}
		} catch {
			return new Response('Forbidden', { status: 403 });
		}

		const isAllowed = allowedRoots.some((root) =>
			isPathInsideRoot(root, resolvedTarget, { allowSame: false, followSymlinks: true })
		);
		if (!isAllowed) {
			return new Response('Forbidden', { status: 403 });
		}

		const canonicalFilePath = fs.realpathSync(resolvedTarget);
		return fetchImpl(pathToFileURL(canonicalFilePath).toString());
	};
}
