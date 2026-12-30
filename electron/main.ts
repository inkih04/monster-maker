import {
	app,
	BrowserWindow,
	dialog,
	Menu,
	MenuItemConstructorOptions,
	nativeTheme,
	net,
	protocol,
	ipcMain,
	session,
	shell,
} from 'electron';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { attachMainWindow, setupIpcHandlers, type BackendManagers } from './ipc';
import defaultMenu from 'electron-default-menu';
import { setupContextMenuHandlers } from './ipc/contextMenuHandlers';
import { isEngineSourceAvailable } from './managers/EngineBuildManager';
import { formatEnvironmentReport, runEnvironmentDoctor } from './managers/EnvironmentDoctor';
import { createProjectFileProtocolHandler } from './managers/pathSecurity';
import { WindowStateManager } from './managers/WindowStateManager';
import mainI18n from './mainI18n';

const DOCS_BASE_URL = 'https://inkih04.github.io/monster-maker/';
const LUA_API_DOCS_URL = 'https://inkih04.github.io/monster-maker/api/globals-and-world';
const DOCS_ALLOWED_ORIGIN = 'https://inkih04.github.io';
const DOCS_ALLOWED_PATH_PREFIX = '/monster-maker';
const MIN_WINDOW_WIDTH = 1400;
const MIN_WINDOW_HEIGHT = 800;

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

process.env.APP_ROOT = path.join(__dirname, '..');

export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL'];
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron');
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist');

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL
	? path.join(process.env.APP_ROOT, 'public')
	: RENDERER_DIST;

type ThemeMode = 'light' | 'dark' | 'system';

let win: BrowserWindow | null = null;
let backendManagers: BackendManagers | null = null;
let windowStateManager: WindowStateManager | null = null;
let currentTheme: ThemeMode = 'light';

function isValidThemeMode(value: unknown): value is ThemeMode {
	return value === 'light' || value === 'dark' || value === 'system';
}

function applyThemeMode(mode: unknown, notifyRenderer: boolean): void {
	if (!isValidThemeMode(mode)) {
		return;
	}
	currentTheme = mode;
	nativeTheme.themeSource = mode;
	if (notifyRenderer) {
		sendToMainWindow('change-theme', mode);
	}
	Menu.setApplicationMenu(Menu.buildFromTemplate(buildAppMenu()));
}

function openExternalDocs(url: string): void {
	try {
		const parsed = new URL(url);
		if (
			parsed.protocol !== 'https:' ||
			parsed.origin !== DOCS_ALLOWED_ORIGIN ||
			!parsed.pathname.startsWith(DOCS_ALLOWED_PATH_PREFIX)
		) {
			console.warn(`Blocked external docs URL: ${url}`);
			return;
		}
		void shell.openExternal(parsed.toString());
	} catch {
		console.warn(`Invalid external docs URL: ${url}`);
	}
}

function showEnvironmentDoctorDialog(): void {
	const report = runEnvironmentDoctor();
	const options = {
		type: (report.ok ? 'info' : 'warning') as 'info' | 'warning',
		title: mainI18n.t('menu.environmentCheckTitle'),
		message: report.ok
			? mainI18n.t('menu.environmentCheckOk')
			: mainI18n.t('menu.environmentCheckMissing'),
		detail: formatEnvironmentReport(report),
		buttons: ['OK'],
	};
	if (win && !win.isDestroyed()) {
		void dialog.showMessageBox(win, options);
	} else {
		void dialog.showMessageBox(options);
	}
}

function sendToMainWindow(channel: string, ...args: unknown[]): void {
	if (!win || win.isDestroyed() || win.webContents.isDestroyed()) {
		return;
	}
	win.webContents.send(channel, ...args);
}

function cleanupBackendResources(): void {
	backendManagers?.fileSystemWatcher.stopAllWatchers();
	if (backendManagers?.engineProcessManager.isRunning()) {
		backendManagers.engineProcessManager.stopEngine();
	}
	if (backendManagers?.engineBuildManager.isBuilding()) {
		backendManagers.engineBuildManager.cancelBuild();
	}
	backendManagers?.projectConfigManager.setActiveProject(null);
}

function buildAppMenu() {
	const t = (key: string) => mainI18n.t(key);
	const menu = defaultMenu(app, require('electron').shell);

	const viewMenuIndex = menu.findIndex((item) => item.label === 'View');
	if (viewMenuIndex !== -1 && menu[viewMenuIndex].submenu) {
		menu[viewMenuIndex].label = t('menu.view');
		menu[viewMenuIndex].submenu = [
			{
				label: t('menu.showCollisions'),
				type: 'checkbox',
				checked: false,
				accelerator: 'CmdOrCtrl+K',
				click: () => {
					sendToMainWindow('toggle-collisions');
				},
			},
			{
				label: t('menu.resetLayout'),
				type: 'normal',
				accelerator: 'CmdOrCtrl+r',
				click: () => {
					sendToMainWindow('reset-layout');
				},
			},
			{
				label: t('menu.theme'),
				type: 'submenu',
				submenu: [
					{
						label: t('menu.themeLight'),
						type: 'radio',
						checked: currentTheme === 'light',
						click: () => applyThemeMode('light', true),
					},
					{
						label: t('menu.themeDark'),
						type: 'radio',
						checked: currentTheme === 'dark',
						click: () => applyThemeMode('dark', true),
					},
					{
						label: t('menu.themeSystem'),
						type: 'radio',
						checked: currentTheme === 'system',
						click: () => applyThemeMode('system', true),
					},
				],
			},
			{ type: 'separator' },
			{
				label: 'Toggle Developer Tools',
				type: 'normal',
				accelerator: 'CmdOrCtrl+Shift+I',
				click: () => {
					win?.webContents.toggleDevTools();
				},
			},
		] as MenuItemConstructorOptions[];
	}

	if (isEngineSourceAvailable()) {
		menu.splice(-1, 0, {
			label: t('menu.engine'),
			submenu: [
				{
					label: t('menu.compileEngine'),
					type: 'normal',
					click: () => sendToMainWindow('compile-engine-request'),
				},
				{
					label: t('menu.environmentCheck'),
					type: 'normal',
					click: () => showEnvironmentDoctorDialog(),
				},
			],
		});
	}

	menu.splice(-1, 0, {
		label: t('menu.language'),
		submenu: [
			{
				label: t('menu.english'),
				type: 'radio',
				checked: mainI18n.language === 'en',
				click: () => {
					sendToMainWindow('change-language', 'en');
					mainI18n.changeLanguage('en').then(() => {
						Menu.setApplicationMenu(Menu.buildFromTemplate(buildAppMenu()));
					});
				},
			},
			{
				label: t('menu.spanish'),
				type: 'radio',
				checked: mainI18n.language === 'es',
				click: () => {
					sendToMainWindow('change-language', 'es');
					mainI18n.changeLanguage('es').then(() => {
						Menu.setApplicationMenu(Menu.buildFromTemplate(buildAppMenu()));
					});
				},
			},
		],
	});

	menu.splice(0, 0, {
		label: t('menu.file'),
		submenu: [
			{
				label: t('menu.closeProject'),
				type: 'normal',
				click: () => {
					backendManagers?.projectConfigManager.setActiveProject(null);
					sendToMainWindow('close-project');
				},
			},
			{ type: 'separator' },
			{
				label: t('menu.createNewFile'),
				type: 'submenu',
				submenu: [
					{
						label: t('menu.map'),
						type: 'normal',
						click: () => sendToMainWindow('create-new-file', 'map'),
					},
					{
						label: t('menu.prefab'),
						type: 'normal',
						click: () => sendToMainWindow('create-new-file', 'prefab'),
					},
					{
						label: t('menu.script'),
						type: 'normal',
						click: () => sendToMainWindow('create-new-file', 'script'),
					},
					{
						label: t('menu.dialog'),
						type: 'normal',
						click: () => sendToMainWindow('create-new-file', 'dialog'),
					},
					{
						label: 'Data',
						type: 'normal',
						click: () => sendToMainWindow('create-new-file', 'data'),
					},
				],
			},
			{
				label: t('menu.addNewFile'),
				type: 'normal',
				click: () => sendToMainWindow('add-new-file'),
			},
			{
				label: t('menu.save'),
				type: 'normal',
				accelerator: 'CmdOrCtrl+S',
				click: () => sendToMainWindow('save-file'),
			},
			{ type: 'separator' },
			{
				label: t('menu.compressMaps'),
				type: 'normal',
				click: () => sendToMainWindow('compress-maps-request'),
			},
			{
				label: t('menu.decompressMaps'),
				type: 'normal',
				click: () => sendToMainWindow('decompress-maps-request'),
			},
			{ type: 'separator' },
			{
				label: t('menu.exportMapJSON'),
				accelerator: 'CmdOrCtrl+E',
				click: () => {
					sendToMainWindow('export-map-request');
				},
			},
			{
				label: t('menu.exportMapPNG'),
				click: () => {
					sendToMainWindow('export-map-PNG-request');
				},
			},
		],
	});

	const helpSubmenu: MenuItemConstructorOptions[] = [
		{
			label: t('menu.documentation'),
			type: 'normal',
			click: () => openExternalDocs(DOCS_BASE_URL),
		},
		{
			label: t('menu.luaApiDocs'),
			type: 'normal',
			click: () => openExternalDocs(LUA_API_DOCS_URL),
		},
	];
	if (isEngineSourceAvailable()) {
		helpSubmenu.push(
			{ type: 'separator' },
			{
				label: t('menu.environmentCheck'),
				type: 'normal',
				click: () => showEnvironmentDoctorDialog(),
			}
		);
	}
	const helpMenuItem: MenuItemConstructorOptions = {
		label: t('menu.help'),
		submenu: helpSubmenu,
	};
	const helpMenuIndex = menu.findIndex(
		(item) => item.label === 'Help' || item.role === 'help'
	);
	if (helpMenuIndex !== -1) {
		menu[helpMenuIndex] = helpMenuItem;
	} else {
		menu.push(helpMenuItem);
	}

	return menu as MenuItemConstructorOptions[];
}

function createWindow() {
	if (!windowStateManager) {
		windowStateManager = new WindowStateManager({
			minWidth: MIN_WINDOW_WIDTH,
			minHeight: MIN_WINDOW_HEIGHT,
		});
	}
	const savedState = windowStateManager.loadState();

	win = new BrowserWindow({
		icon: path.join(process.env.VITE_PUBLIC, 'electron-vite.svg'),
		show: false,
		width: savedState.width,
		height: savedState.height,
		...(savedState.x !== undefined && savedState.y !== undefined
			? { x: savedState.x, y: savedState.y }
			: {}),
		minHeight: MIN_WINDOW_HEIGHT,
		minWidth: MIN_WINDOW_WIDTH,
		webPreferences: {
			preload: path.join(__dirname, 'preload.mjs'),
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: true,
			webSecurity: true,
		},
	});

	windowStateManager.track(win, savedState);

	win.webContents.on('did-finish-load', () => {
		sendToMainWindow('main-process-message', new Date().toLocaleString());
	});

	win.once('ready-to-show', () => {
		if (savedState.isMaximized) {
			win?.maximize();
		}
		if (VITE_DEV_SERVER_URL) {
			win?.showInactive();
		} else {
			win?.show();
		}
	});

	if (VITE_DEV_SERVER_URL) {
		win.loadURL(VITE_DEV_SERVER_URL);
	} else {
		const indexPath = path.join(RENDERER_DIST, 'index.html');
		win.loadFile(indexPath).catch((err) => console.error('Error cargando index:', err));
	}

	win.on('closed', () => {
		cleanupBackendResources();
		if (backendManagers) {
			attachMainWindow(backendManagers, null);
		}
		win = null;
	});

	if (backendManagers) {
		attachMainWindow(backendManagers, win);
	}
}

app.whenReady().then(() => {
	session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
		const csp = VITE_DEV_SERVER_URL
			? [
					"default-src 'self' http://localhost:5173 ws://localhost:5173;",
					"script-src 'self' 'unsafe-inline' 'unsafe-eval' http://localhost:5173;",
					"style-src 'self' 'unsafe-inline' http://localhost:5173;",
					"img-src 'self' data: blob: project-file:;",
					"font-src 'self' data: http://localhost:5173;",
				].join(' ')
			: [
					"default-src 'self';",
					"script-src 'self';",
					"style-src 'self' 'unsafe-inline';",
					"img-src 'self' data: project-file:;",
					"font-src 'self';",
				].join(' ');

		callback({
			responseHeaders: {
				...details.responseHeaders,
				'Content-Security-Policy': [csp],
			},
		});
	});

	backendManagers = setupIpcHandlers();
	setupContextMenuHandlers();

	protocol.handle(
		'project-file',
		createProjectFileProtocolHandler(
			() => backendManagers?.projectConfigManager.getAllowedProjectRoots() ?? [],
			(fileUrl) => net.fetch(fileUrl)
		)
	);

	createWindow();

	ipcMain.on('language-changed', (_event, lng: string) => {
		mainI18n.changeLanguage(lng).then(() => {
			Menu.setApplicationMenu(Menu.buildFromTemplate(buildAppMenu()));
		});
	});

	ipcMain.on('theme-changed', (_event, mode: ThemeMode) => {
		applyThemeMode(mode, false);
	});

	Menu.setApplicationMenu(Menu.buildFromTemplate(buildAppMenu()));
});

app.on('before-quit', () => {
	cleanupBackendResources();
});

app.on('window-all-closed', () => {
	if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
	if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
