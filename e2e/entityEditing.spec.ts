import { test, expect } from './fixtures/electron';
import path from 'path';
import {
	createAndOpenProject,
	openFolder,
	readMapJson,
	sendMainWindowEvent,
	triggerSave,
} from './helpers/projectHelper';

test.describe('Entity editing and component persistence', () => {
	test('paints a tile, selects entity, edits name and tag, adds Collider and Script, saves, and reloads', async ({
		window,
		electronApp,
		tempDir,
	}) => {
		const { projectDir } = await createAndOpenProject(window, tempDir);

		// 1. Create and open a new map
		await openFolder(window, 'resources/maps/data');
		await sendMainWindowEvent(electronApp, 'create-file-inline', 'map');

		const nameInput = window.locator('.files--item textarea.files--rename-input');
		await expect(nameInput).toBeVisible();
		await nameInput.fill('e2e_entity');
		await nameInput.press('Enter');
		await expect(nameInput).not.toBeVisible();

		const mapItem = window.locator('.files--item', { hasText: 'e2e_entity' });
		await mapItem.dblclick();
		await expect(window.getByTestId('engine-debug')).toBeEnabled();

		// 2. Load tileset and paint one tile at (16, 16)
		await openFolder(window, 'resources/maps/tilesets');
		await window.locator('.files--item', { hasText: 'Serene_Village_32x32' }).dblclick();
		const tileSizeInput = window.locator('#projectDefaultTileSize');
		await expect(tileSizeInput).toBeVisible();
		await tileSizeInput.fill('32');
		await window.locator('.tileSize--btn-create').click();
		await expect(tileSizeInput).not.toBeVisible();

		await window.getByTestId('tool-brush').click();
		await window.waitForTimeout(300);
		await window.locator('.tileset-wrapper .tilemap-canvas').click({ position: { x: 16, y: 16 } });

		const mapCanvas = window.locator('.map-container .tilemap-canvas');
		await mapCanvas.click({ position: { x: 16, y: 16 } });

		// 3. Switch to Select tool and select the painted tile entity
		await window.getByTestId('tool-select').click();
		await mapCanvas.click({ position: { x: 16, y: 16 } });

		const entityNameSpan = window.locator('.entity--name-span');
		await expect(entityNameSpan).toBeVisible();

		// 4. Rename entity to HeroNPC
		await entityNameSpan.click();
		const entityNameInput = window.locator('.entity--name-input');
		await expect(entityNameInput).toBeVisible();
		await entityNameInput.fill('HeroNPC');
		await entityNameInput.press('Enter');
		await expect(entityNameSpan).toHaveText('HeroNPC');

		// 5. Change tag to first non-Untagged option
		await window.locator('.entity--tag-button').click();
		const tagOption = window.locator('.entity--tag-option').nth(1);
		const chosenTag = (await tagOption.textContent())?.trim() ?? '';
		await tagOption.click();
		await expect(window.locator('.entity--tag-button')).toHaveText(chosenTag);

		// 6. Add Collision and Script components and set script path
		await window.locator('.component--Add-button').click();
		await window.locator('.component--Add-item', { hasText: 'Collision' }).click();

		await window.locator('.component--Add-button').click();
		await window.locator('.component--Add-item', { hasText: 'Script' }).click();

		const scriptPathInput = window.locator('.script--input-path');
		await expect(scriptPathInput).toBeVisible();
		await scriptPathInput.fill('resources/scripts/move.lua');

		// 7. Save and assert real disk contents
		const mapFilePath = path.join(projectDir, 'resources', 'maps', 'data', 'e2e_entity.map');
		await triggerSave(electronApp);

		await expect
			.poll(() => {
				const data = readMapJson(mapFilePath);
				const list = Array.isArray(data.entities)
					? data.entities
					: Object.values((data.entities ?? {}) as Record<string, unknown>);
				const first = list[0] as { name?: string } | undefined;
				return first?.name;
			})
			.toBe('HeroNPC');

		const saved = readMapJson(mapFilePath);
		const list = Array.isArray(saved.entities)
			? saved.entities
			: Object.values((saved.entities ?? {}) as Record<string, unknown>);
		const hero = list[0] as {
			name: string;
			tag: string;
			components: {
				COLLIDER?: Record<string, unknown>;
				SCRIPT?: { path: string };
			};
		};
		expect(hero.tag).toBe(chosenTag);
		expect(hero.components.COLLIDER).toBeTruthy();
		expect(hero.components.SCRIPT?.path).toBe('resources/scripts/move.lua');

		// 8. Switch away to default map and back to e2e_entity, then verify inspector shows HeroNPC
		await openFolder(window, 'resources/maps/data');
		const defaultMapItem = window
			.locator('.files--item')
			.filter({ has: window.locator('.files--name', { hasText: /^map$/ }) });
		await defaultMapItem.dblclick();
		await window.waitForTimeout(300);

		await mapItem.dblclick();
		await window.waitForTimeout(300);

		await window.getByTestId('tool-select').click();
		await mapCanvas.click({ position: { x: 16, y: 16 } });
		await expect(window.locator('.entity--name-span')).toHaveText('HeroNPC');
	});
});
