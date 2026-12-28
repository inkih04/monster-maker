/// <reference path="../../src/preload.d.ts" />
/* eslint-disable no-empty-pattern */
import { test as base, _electron as electron, ElectronApplication, Page } from '@playwright/test';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { createRequire } from 'module';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const require = createRequire(import.meta.url);
const electronPath = require('electron');

type ElectronFixtures = {
	tempDir: string;
	electronApp: ElectronApplication;
	window: Page;
};

export const test = base.extend<ElectronFixtures>({
	tempDir: async ({}, use) => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'monster-maker-e2e-'));
		try {
			await use(dir);
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	},
	electronApp: async ({ tempDir }, use) => {
		const userDataDir = path.join(tempDir, 'userData');
		const configPath = path.join(tempDir, 'projects.json');
		fs.mkdirSync(userDataDir, { recursive: true });

		const app = await electron.launch({
			executablePath: electronPath,
			args: [path.join(__dirname, '../../dist-electron/main.js'), `--user-data-dir=${userDataDir}`],
			env: {
				...process.env,
				MONSTER_MAKER_CONFIG_PATH: configPath,
			},
		});

		try {
			await use(app);
		} finally {
			await app.close();
		}
	},
	window: async ({ electronApp }, use) => {
		const page = await electronApp.firstWindow();
		await page.waitForLoadState('domcontentloaded');
		await use(page);
	},
});

export { expect } from '@playwright/test';
