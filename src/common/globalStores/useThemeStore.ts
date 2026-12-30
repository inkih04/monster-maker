import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'monster-maker-theme';

function isValidThemeMode(value: unknown): value is ThemeMode {
	return value === 'light' || value === 'dark' || value === 'system';
}

function readStoredTheme(): ThemeMode {
	if (typeof window === 'undefined' || !window.localStorage) {
		return 'light';
	}
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		return isValidThemeMode(raw) ? raw : 'light';
	} catch {
		return 'light';
	}
}

function writeStoredTheme(mode: ThemeMode): void {
	if (typeof window === 'undefined' || !window.localStorage) {
		return;
	}
	try {
		window.localStorage.setItem(STORAGE_KEY, mode);
	} catch {
		// Ignore storage quota/access errors
	}
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
	if (mode === 'system') {
		if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
			return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
		}
		return 'light';
	}
	return mode;
}

export function applyThemeToDocument(resolved: ResolvedTheme): void {
	if (typeof document !== 'undefined') {
		document.documentElement.dataset.theme = resolved;
	}
}

interface ThemeState {
	theme: ThemeMode;
	resolvedTheme: ResolvedTheme;
	setTheme: (mode: ThemeMode) => void;
	syncSystemTheme: () => void;
}

const initialTheme = readStoredTheme();
const initialResolved = resolveTheme(initialTheme);
applyThemeToDocument(initialResolved);

export const useThemeStore = create<ThemeState>((set, get) => ({
	theme: initialTheme,
	resolvedTheme: initialResolved,
	setTheme: (mode) => {
		const resolved = resolveTheme(mode);
		writeStoredTheme(mode);
		applyThemeToDocument(resolved);
		set({ theme: mode, resolvedTheme: resolved });
	},
	syncSystemTheme: () => {
		const mode = get().theme;
		const resolved = resolveTheme(mode);
		applyThemeToDocument(resolved);
		set({ resolvedTheme: resolved });
	},
}));
