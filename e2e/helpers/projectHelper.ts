import { expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

export async function createAndOpenProject(
	window: Page,
	tempDir: string,
	projectName: string = `E2E_${Date.now()}`
): Promise<{ projectName: string; projectDir: string }> {
	const projectsRoot = path.join(tempDir, 'projects');
	fs.mkdirSync(projectsRoot, { recursive: true });
	const projectDir = path.join(projectsRoot, projectName);

	const dialogWrapper = window.locator('.Dialog-wrapper');
	await expect(dialogWrapper).toBeVisible();

	await window.locator('.dialog-btn', { hasText: /new project/i }).click();

	const createDialog = window.locator('[role="dialog"]').nth(1);
	await expect(createDialog).toBeVisible();

	await window.locator('#projectName').fill(projectName);
	await window.locator('#projectLocation').fill(projectsRoot);
	await window.locator('.create--btn-create').click();

	await expect(createDialog).not.toBeVisible();

	const createdProject = window.locator('.dialog-projects > *', { hasText: projectName });
	await expect(createdProject).toBeVisible();
	await createdProject.click();

	await expect(dialogWrapper).not.toBeVisible();
	await expect(window.locator('.files--container')).toBeVisible();

	return { projectName, projectDir };
}

export async function openFolder(window: Page, relativeFolderPath: string): Promise<void> {
	const normalized = relativeFolderPath.replace(/\\/g, '/');
	const folderBtn = window.locator(`button.folders--item[data-folder-path="${normalized}"]`);
	await expect(folderBtn).toBeVisible();
	await folderBtn.click();
}

export async function sendMainWindowEvent(
	electronApp: ElectronApplication,
	channel: string,
	...args: unknown[]
): Promise<void> {
	await electronApp.evaluate(
		({ BrowserWindow }, payload) => {
			const win = BrowserWindow.getAllWindows()[0];
			win.webContents.send(payload.channel, ...payload.args);
		},
		{ channel, args }
	);
}

export async function triggerSave(electronApp: ElectronApplication): Promise<void> {
	await sendMainWindowEvent(electronApp, 'save-file');
}

export function readMapJson(mapFilePath: string): Record<string, unknown> {
	const raw = fs.readFileSync(mapFilePath);
	const text =
		raw.length >= 2 && raw[0] === 0x78
			? zlib.inflateSync(raw).toString('utf-8')
			: raw.toString('utf-8');
	return JSON.parse(text) as Record<string, unknown>;
}
