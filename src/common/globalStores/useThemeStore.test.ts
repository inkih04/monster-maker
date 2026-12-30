import { describe, it, expect, beforeEach, vi } from 'vitest';

const STORAGE_KEY = 'monster-maker-theme';

function mockMatchMedia(matchesDark: boolean) {
	Object.defineProperty(window, 'matchMedia', {
		writable: true,
		configurable: true,
		value: vi.fn().mockImplementation((query: string) => ({
			matches: query === '(prefers-color-scheme: dark)' ? matchesDark : false,
			media: query,
			onchange: null,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			addListener: vi.fn(),
			removeListener: vi.fn(),
			dispatchEvent: vi.fn(),
		})),
	});
}

describe('useThemeStore', () => {
	beforeEach(() => {
		vi.resetModules();
		window.localStorage.clear();
		delete document.documentElement.dataset.theme;
		mockMatchMedia(false);
	});

	it('defaults to light when localStorage is empty', async () => {
		const { useThemeStore } = await import('./useThemeStore');
		expect(useThemeStore.getState().theme).toBe('light');
		expect(useThemeStore.getState().resolvedTheme).toBe('light');
		expect(document.documentElement.dataset.theme).toBe('light');
	});

	it('persists dark theme to localStorage and sets data-theme', async () => {
		const { useThemeStore } = await import('./useThemeStore');
		useThemeStore.getState().setTheme('dark');

		expect(useThemeStore.getState().theme).toBe('dark');
		expect(useThemeStore.getState().resolvedTheme).toBe('dark');
		expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');
		expect(document.documentElement.dataset.theme).toBe('dark');
	});

	it('resolves system theme from matchMedia and updates on syncSystemTheme', async () => {
		mockMatchMedia(true);
		const { useThemeStore } = await import('./useThemeStore');

		useThemeStore.getState().setTheme('system');
		expect(useThemeStore.getState().theme).toBe('system');
		expect(useThemeStore.getState().resolvedTheme).toBe('dark');
		expect(document.documentElement.dataset.theme).toBe('dark');

		mockMatchMedia(false);
		useThemeStore.getState().syncSystemTheme();
		expect(useThemeStore.getState().resolvedTheme).toBe('light');
		expect(document.documentElement.dataset.theme).toBe('light');
	});
});
