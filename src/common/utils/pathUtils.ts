export function normalizeProjectPath(filePath: string): string {
	return filePath.replace(/\\/g, '/').replace(/\/+/g, '/');
}

export function joinProjectPath(...segments: Array<string | undefined | null>): string {
	const cleaned: string[] = [];

	for (const segment of segments) {
		if (!segment) continue;
		const normalized = normalizeProjectPath(segment);
		if (normalized === '' || normalized === '.') continue;
		const trimmed = normalized.replace(/^\/+|\/+$/g, '');
		if (trimmed === '' || trimmed === '.') continue;
		cleaned.push(trimmed);
	}

	return cleaned.join('/');
}
