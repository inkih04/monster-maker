import { test, expect } from './fixtures/electron';
import fs from 'fs';
import path from 'path';
import { createAndOpenProject, openFolder } from './helpers/projectHelper';

test.describe('UI duo editor SaveConfirmation and Tagger .engineConfig.json persistence', () => {
	test('edits default menu.ui, saves via SaveConfirmation on switch, and persists gameConfig changes', async ({
		window,
		tempDir,
	}) => {
		const { projectDir } = await createAndOpenProject(window, tempDir);

		// 1. Open menu.ui from /default
		await openFolder(window, 'resources/ui');
		const menuItem = window
			.locator('.files--item')
			.filter({ has: window.locator('.files--name', { hasText: /^menu$/ }) });
		await expect(menuItem).toBeVisible();
		await menuItem.dblclick();

		const duoEditor = window.locator('.layoutCodeEditor--duo');
		await expect(duoEditor).toBeVisible();

		// Wait for Monaco editor inside the left HTML pane to finish loading
		const htmlEditor = duoEditor.locator('.layoutCodeEditor--duo-aside .monaco-editor .view-lines');
		await expect(htmlEditor).toBeVisible();
		await window.waitForTimeout(300);

		// Type marker comment into HTML editor
		await htmlEditor.click();
		await window.keyboard.press('Control+End');
		await window.keyboard.type('<!-- e2e-saved -->');

		// 2. Double-click another UI file (text.ui) to trigger SaveConfirmation
		const textItem = window
			.locator('.files--item')
			.filter({ has: window.locator('.files--name', { hasText: /^text$/ }) });
		await textItem.dblclick();

		const saveConfirm = window.locator('.save--content');
		await expect(saveConfirm).toBeVisible();
		await saveConfirm.locator('.save--btn-confirm').click();
		await expect(saveConfirm).not.toBeVisible();

		// Verify the HTML file inside hidden .menu folder was actually saved on disk
		const menuHtmlPath = path.join(projectDir, 'resources', 'ui', '.menu', 'menu_HTML.rmli');
		await expect
			.poll(() => fs.readFileSync(menuHtmlPath, 'utf-8'))
			.toContain('<!-- e2e-saved -->');

		// 3. Switch back to map mode and edit Game Config -> gameName inside Tagger
		await window.getByTestId('editor-mode-map').click();
		const gameConfigTab = window.locator('.tagger--tab-button').last();
		await gameConfigTab.click();

		const gameNameInput = window.locator('.game-config--field').first().locator('input');
		await expect(gameNameInput).toBeVisible();
		await gameNameInput.fill('E2E Monster RPG');

		const engineConfigPath = path.join(projectDir, '.engineConfig.json');
		await expect
			.poll(() => {
				const cfg = JSON.parse(fs.readFileSync(engineConfigPath, 'utf-8')) as {
					gameConfig?: { gameName?: string };
				};
				return cfg.gameConfig?.gameName;
			})
			.toBe('E2E Monster RPG');
	});
});
