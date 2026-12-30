import { useEffect } from 'react';
import { applyThemeToDocument, resolveTheme, useThemeStore } from '../globalStores/useThemeStore';

export const ThemeListener = () => {
	const theme = useThemeStore((state) => state.theme);
	const setTheme = useThemeStore((state) => state.setTheme);
	const syncSystemTheme = useThemeStore((state) => state.syncSystemTheme);

	useEffect(() => {
		applyThemeToDocument(resolveTheme(theme));
		window.api?.notifyThemeChange?.(theme);
	}, [theme]);

	useEffect(() => {
		if (!window.api?.onThemeChange) return;
		return window.api.onThemeChange((mode) => {
			setTheme(mode);
		});
	}, [setTheme]);

	useEffect(() => {
		if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
			return;
		}
		const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
		const handleChange = () => syncSystemTheme();

		if (typeof mediaQuery.addEventListener === 'function') {
			mediaQuery.addEventListener('change', handleChange);
			return () => mediaQuery.removeEventListener('change', handleChange);
		}
		mediaQuery.addListener(handleChange);
		return () => mediaQuery.removeListener(handleChange);
	}, [syncSystemTheme]);

	return null;
};
