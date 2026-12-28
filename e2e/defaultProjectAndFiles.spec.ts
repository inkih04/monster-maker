import { test, expect } from './fixtures/electron';
import fs from 'fs';
import path from 'path';
import {
	createAndOpenProject,
	openFolder,
	sendMainWindowEvent,
} from './helpers/projectHelper';

test.describe('Default project template, AddFile modal, and folder protection', () => {
	test('populates new project from /default, copies external file via AddFile with focus, and protects essential folders', async ({
		window: page,
		electronApp,
		tempDir,
	}) => {
		const { projectName, projectDir } = await createAndOpenProject(page, tempDir);

		// 1. Verify /default template assets were copied recursively including hidden folders
		const expectedFiles = [
			'resources/maps/data/map.map',
			'resources/maps/tilesets/Serene_Village_32x32.png',
			'resources/scripts/move.lua',
			'resources/ui/menu.ui',
			'resources/ui/.menu/menu_HTML.rmli',
			'resources/ui/.menu/menu_CSS.css',
			'resources/fonts/Roboto/Roboto.ttf',
			'resources/sprites/char_a_p1_0bas_humn_v00.png',
			'.engineConfig.json',
		];
		for (const rel of expectedFiles) {
			expect(fs.existsSync(path.join(projectDir, rel)), `Expected ${rel} to exist`).toBe(true);
		}

		// 2. Verify assets are visible inside the UI folder tree and FileList
		await openFolder(page, 'resources/scripts');
		await expect(page.locator('.files--item .files--name', { hasText: 'move' })).toBeVisible();

		// 3. Test AddFile modal copying a real binary PNG from tempDir into resources/sprites
		await openFolder(page, 'resources/sprites');
		const externalDir = path.join(tempDir, 'external');
		fs.mkdirSync(externalDir, { recursive: true });
		const externalPng = path.join(externalDir, 'raw_hero.png');
		const pngBytes = Buffer.from([
			0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
			0x52,
		]);
		fs.writeFileSync(externalPng, pngBytes);

		await sendMainWindowEvent(electronApp, 'add-new-file');

		const addDialog = page.locator('.addFile--wrapper');
		await expect(addDialog).toBeVisible();
		await expect(addDialog.locator('#addFileSource')).toBeVisible();

		await addDialog.locator('#addFileSource').fill(externalPng);
		await addDialog.locator('#addFileName').fill('e2e_hero');
		await addDialog.locator('.addFile--btn-add').click();

		await expect(addDialog).not.toBeVisible();

		const copiedPath = path.join(projectDir, 'resources', 'sprites', 'e2e_hero.png');
		await expect.poll(() => fs.existsSync(copiedPath)).toBe(true);
		expect(fs.readFileSync(copiedPath)).toEqual(pngBytes);

		const copiedItem = page.locator('.files--item', { hasText: 'e2e_hero' });
		await expect(copiedItem).toBeVisible();
		await expect(copiedItem).toHaveClass(/files--item-focused/);

		// 4. Verify custom folder create/delete and essential folder protection
		const pd = { name: projectName, path: path.dirname(projectDir) };
		const createRes = await page.evaluate(
			(data) => window.api.createFolder({ name: 'resources', path: 'resources' }, 'custom_e2e', data),
			pd
		);
		expect(createRes.success).toBe(true);
		expect(fs.existsSync(path.join(projectDir, 'resources', 'custom_e2e'))).toBe(true);

		const deleteCustomRes = await page.evaluate(
			(data) => window.api.deleteFolder({ name: 'custom_e2e', path: 'resources/custom_e2e' }, data),
			pd
		);
		expect(deleteCustomRes.success).toBe(true);
		expect(fs.existsSync(path.join(projectDir, 'resources', 'custom_e2e'))).toBe(false);

		const deleteEssentialRes = await page.evaluate(
			(data) => window.api.deleteFolder({ name: 'maps', path: 'resources/maps' }, data),
			pd
		);
		expect(deleteEssentialRes.success).toBe(false);
		expect(deleteEssentialRes.errorCode).toBe('ESSENTIAL_FOLDER');
		expect(fs.existsSync(path.join(projectDir, 'resources', 'maps'))).toBe(true);
	});
});
