import { test, expect } from './fixtures/electron';
import path from 'path';
import {
	createAndOpenProject,
	openFolder,
	readMapJson,
	sendMainWindowEvent,
	triggerSave,
} from './helpers/projectHelper';

test.describe('Map creation, tileset loading, tile painting, Undo/Redo, and persistence', () => {
	test('creates a map, loads default tileset, paints tiles, uses undo/redo, saves, and reopens', async ({
		window,
		electronApp,
		tempDir,
	}) => {
		const { projectDir } = await createAndOpenProject(window, tempDir);

		// 1. Create and open a new map inside resources/maps/data
		await openFolder(window, 'resources/maps/data');
		await sendMainWindowEvent(electronApp, 'create-file-inline', 'map');

		const nameInput = window.locator('.files--item textarea.files--rename-input');
		await expect(nameInput).toBeVisible();
		await nameInput.fill('e2e_paint');
		await nameInput.press('Enter');
		await expect(nameInput).not.toBeVisible();

		const newMapItem = window.locator('.files--item', { hasText: 'e2e_paint' });
		await expect(newMapItem).toBeVisible();
		await newMapItem.dblclick();

		// Wait until Debug button becomes enabled (confirms mapRelativePath is loaded)
		await expect(window.getByTestId('engine-debug')).toBeEnabled();

		// 2. Open Serene_Village_32x32 tileset from /default and set tile size to 32
		await openFolder(window, 'resources/maps/tilesets');
		const tilesetItem = window.locator('.files--item', { hasText: 'Serene_Village_32x32' });
		await expect(tilesetItem).toBeVisible();
		await tilesetItem.dblclick();

		const tileSizeInput = window.locator('#projectDefaultTileSize');
		await expect(tileSizeInput).toBeVisible();
		await tileSizeInput.fill('32');
		await window.locator('.tileSize--btn-create').click();
		await expect(tileSizeInput).not.toBeVisible();

		// 3. Activate Brush, select a tile on the tileset canvas, and paint 3 tiles on the map
		await window.getByTestId('tool-brush').click();

		const tilesetCanvas = window.locator('.tileset-wrapper .tilemap-canvas');
		await expect(tilesetCanvas).toBeVisible();
		// Wait briefly for the tileset image to finish loading via project-file://
		await window.waitForTimeout(300);
		await tilesetCanvas.click({ position: { x: 16, y: 16 } });

		const mapCanvas = window.locator('.map-container .tilemap-canvas');
		await expect(mapCanvas).toBeVisible();
		await mapCanvas.click({ position: { x: 16, y: 16 } });
		await mapCanvas.click({ position: { x: 48, y: 16 } });
		await mapCanvas.click({ position: { x: 80, y: 16 } });

		// 4. Undo once, then Redo once (should keep all 3 painted tiles)
		await window.getByTestId('tool-undo').click();
		await window.getByTestId('tool-redo').click();

		// 5. Save to disk and verify entities were persisted
		const mapFilePath = path.join(projectDir, 'resources', 'maps', 'data', 'e2e_paint.map');
		await triggerSave(electronApp);

		await expect
			.poll(() => {
				const data = readMapJson(mapFilePath);
				const entities = data.entities;
				return Array.isArray(entities) ? entities.length : Object.keys(entities ?? {}).length;
			})
			.toBe(3);

		const savedData = readMapJson(mapFilePath);
		const entitiesList = Array.isArray(savedData.entities)
			? savedData.entities
			: Object.values(savedData.entities as Record<string, unknown>);
		const firstEntity = entitiesList[0] as { components?: { RENDER?: { spriteSheetPath?: string } } };
		expect(firstEntity.components?.RENDER?.spriteSheetPath).toContain(
			'Serene_Village_32x32.png'
		);

		// 6. Switch to default map and back to e2e_paint to confirm clean reload
		await openFolder(window, 'resources/maps/data');
		const defaultMapItem = window
			.locator('.files--item')
			.filter({ has: window.locator('.files--name', { hasText: /^map$/ }) });
		await defaultMapItem.dblclick();
		await window.waitForTimeout(300);

		await newMapItem.dblclick();
		await expect(window.getByTestId('engine-debug')).toBeEnabled();
	});
});
