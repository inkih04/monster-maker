import { describe, it, expect } from 'vitest';
import { joinProjectPath, normalizeProjectPath } from './pathUtils';

describe('pathUtils', () => {
	describe('normalizeProjectPath', () => {
		it('converts backslashes to forward slashes and collapses repeated slashes', () => {
			expect(normalizeProjectPath('resources\\scripts\\hero.lua')).toBe(
				'resources/scripts/hero.lua'
			);
			expect(normalizeProjectPath('resources//maps///town.map')).toBe('resources/maps/town.map');
		});
	});

	describe('joinProjectPath', () => {
		it('joins simple relative segments with forward slashes', () => {
			expect(joinProjectPath('resources', 'scripts', 'hero.lua')).toBe(
				'resources/scripts/hero.lua'
			);
		});

		it('handles empty, null, undefined, and dot segments', () => {
			expect(joinProjectPath('', undefined, null, '.', 'hero.lua')).toBe('hero.lua');
			expect(joinProjectPath('resources/maps/', '.tiles.json')).toBe('resources/maps/.tiles.json');
			expect(joinProjectPath('resources', '.locals', 'es.local')).toBe(
				'resources/.locals/es.local'
			);
			expect(joinProjectPath('resources/ui', '.menu', 'menu_HTML.rmli')).toBe(
				'resources/ui/.menu/menu_HTML.rmli'
			);
		});

		it('normalizes Windows backslashes and leading/trailing slashes', () => {
			expect(joinProjectPath('resources\\maps\\', '\\data\\town.map')).toBe(
				'resources/maps/data/town.map'
			);
		});

		it('returns empty string when all segments are empty or dot', () => {
			expect(joinProjectPath('', '.', undefined)).toBe('');
		});
	});
});
