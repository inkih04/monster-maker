import { test, expect } from './fixtures/electron';
import { createAndOpenProject, sendMainWindowEvent } from './helpers/projectHelper';

test.describe('Project Flow', () => {
	test('creates a new project in isolated tempDir and creates a map', async ({
		window,
		electronApp,
		tempDir,
	}) => {
		await createAndOpenProject(window, tempDir);

		await sendMainWindowEvent(electronApp, 'create-file-inline', 'map');

		const nameInput = window.locator('.files--item textarea.files--rename-input');
		await expect(nameInput).toBeVisible();

		const mapName = 'TestMap';
		await nameInput.fill(mapName);
		await nameInput.press('Enter');

		await expect(nameInput).not.toBeVisible();

		const newMapFile = window.locator('.files--item .files--name', { hasText: mapName });
		await expect(newMapFile).toBeVisible();
	});
});
