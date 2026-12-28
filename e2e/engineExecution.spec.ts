import { test, expect } from './fixtures/electron';
import fs from 'fs';
import path from 'path';
import { createAndOpenProject, openFolder } from './helpers/projectHelper';

test.describe('Engine execution (Debug, Pause/Resume, Stop)', () => {
	test('loads compressed default map.map and launches/controls the native engine binary', async ({
		window: page,
		tempDir,
	}) => {
		test.skip(
			process.platform !== 'linux' && process.platform !== 'darwin',
			'Engine binary only exists for linux/darwin'
		);

		const { projectDir } = await createAndOpenProject(page, tempDir);
		const exeName =
			process.platform === 'darwin' ? 'MonsterMakerEngineMac' : 'MonsterMakerEngineLinux';
		const exePath = path.join(projectDir, exeName);
		expect(fs.existsSync(exePath), `Expected engine binary ${exeName} in project`).toBe(true);

		// Open the 22KB zlib-compressed default map
		await openFolder(page, 'resources/maps/data');
		const defaultMapItem = page
			.locator('.files--item')
			.filter({ has: page.locator('.files--name', { hasText: /^map$/ }) });
		await expect(defaultMapItem).toBeVisible();
		await defaultMapItem.dblclick();

		const debugBtn = page.getByTestId('engine-debug');
		await expect(debugBtn).toBeEnabled();

		try {
			await debugBtn.click();

			// Either the engine stays running (DebugTerminal + Stop visible) or exits cleanly
			// if the environment lacks a graphics context; fail only on fail_start toast.
			const failToast = page.getByText(/failed to start engine|error al iniciar el motor/i);
			await page.waitForTimeout(1000);
			await expect(failToast).not.toBeVisible();

			const stopBtn = page.getByTestId('engine-stop');
			if (await stopBtn.isVisible()) {
				await expect(page.locator('.layout--debugTerminal')).toBeVisible();

				const pauseBtn = page.getByTestId('engine-pause');
				if (await pauseBtn.isVisible()) {
					await pauseBtn.click();
					await expect(page.getByTestId('engine-resume')).toBeVisible();
					await page.getByTestId('engine-resume').click();
					await expect(pauseBtn).toBeVisible();
				}

				await stopBtn.click();
				await expect(page.locator('.layout--debugTerminal')).not.toBeVisible();
				await expect(page.getByTestId('engine-debug')).toBeVisible();
			}
		} finally {
			await page
				.evaluate(() => window.api?.stopEngine?.())
				.catch(() => {});
		}
	});
});
