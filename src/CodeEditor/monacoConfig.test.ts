import { describe, it, expect, vi, beforeEach } from 'vitest';
import type * as Monaco from 'monaco-editor';

describe('monacoConfig Lua completions', () => {
	beforeEach(() => {
		vi.resetModules();
	});

	it('exposes standardized Lua API names and omits legacy names', async () => {
		const { registerLuaCompletions, updateLuaTags } = await import('./monacoConfig');

		let capturedProvider: Monaco.languages.CompletionItemProvider | null = null;

		const mockMonaco = {
			languages: {
				CompletionItemKind: {
					Keyword: 1,
					Function: 2,
					Constant: 3,
					Snippet: 4,
					Variable: 5,
				},
				CompletionItemInsertTextRule: {
					InsertAsSnippet: 4,
				},
				registerCompletionItemProvider: vi.fn(
					(_lang: string, provider: Monaco.languages.CompletionItemProvider) => {
						capturedProvider = provider;
					}
				),
			},
		} as unknown as typeof Monaco;

		updateLuaTags({ menu: 'resources/ui/menu.ui' });
		registerLuaCompletions(mockMonaco);

		expect(mockMonaco.languages.registerCompletionItemProvider).toHaveBeenCalledWith(
			'lua',
			expect.any(Object)
		);
		expect(capturedProvider).not.toBeNull();

		const mockModel = {
			getWordUntilPosition: () => ({ word: '', startColumn: 1, endColumn: 1 }),
			getValue: () => '',
		} as unknown as Monaco.editor.ITextModel;

		const result = capturedProvider!.provideCompletionItems(
			mockModel,
			{ lineNumber: 1, column: 1 } as Monaco.Position,
			{} as Monaco.languages.CompletionContext,
			{} as Monaco.CancellationToken
		) as Monaco.languages.CompletionList;

		const labels = new Set(
			result.suggestions.map((s) => (typeof s.label === 'string' ? s.label : s.label.label))
		);

		const expectedLabels = [
			'getEntity',
			'Tags.menu',
			'entity.getPosition',
			'entity.getMovement',
			'entity.getAnimation',
			'entity.getInteraction',
			'entity.getTag',
			'pos.getPosition',
			'pos.setPosition',
			'pos.isActive',
			'pos.setActive',
			'anim.getCurrentAnimation',
			'anim.setActiveSet',
			'anim.getActiveSet',
			'collider.getWidth',
			'collider.isTrigger',
			'World.getEntityInLineOfSight',
			'Lang.getCurrent',
			'Dialog.jumpToChain',
			'MainCamera.getZoom',
			'Input.getAxis2D',
			'Data.load',
			'Position.new',
			'vec2.new',
			'doc.isOpen',
			'doc.close',
			'doc.update',
			'BlockEntityComponentByTag.block',
			'BlockEntityComponentByTag.unblock',
		];

		for (const label of expectedLabels) {
			expect(labels, `Expected completion "${label}" to be present`).toContain(label);
		}

		const removedLabels = [
			'GetEntity',
			'tags.menu',
			'entity.getPos',
			'entity.getMove',
			'entity.getAnim',
			'entity.getInteract',
			'pos.get',
			'pos.getIsActive',
			'pos.setIsActive',
			'anim.currentAnim',
			'anim.setSet',
			'anim.getSet',
			'World.hasLineOfSight',
			'Lang.current',
			'Dialog.jump',
			'MainCamera.lerpTo',
		];

		for (const label of removedLabels) {
			expect(labels, `Expected legacy completion "${label}" to be removed`).not.toContain(label);
		}

		const byLabel = new Map(
			result.suggestions.map((s) => [typeof s.label === 'string' ? s.label : s.label.label, s])
		);
		expect(byLabel.get('move.move')?.insertText).toContain('Position.new');
		expect(byLabel.get('Borders.clampCamera')?.insertText).toContain('halfW');
		expect(byLabel.get('Borders.clampCamera')?.insertText).toContain('halfH');
		expect(byLabel.get('Audio.pauseMusic')?.insertText).toContain('true');
		expect(byLabel.get('UI.open')?.insertText).toContain('Tags.');
	});

	it('builds vs theme in light mode and vs-dark theme with bright accents in dark mode', async () => {
		const { buildTheme } = await import('./monacoConfig');

		document.documentElement.dataset.theme = 'light';
		const lightTheme = buildTheme();
		expect(lightTheme.base).toBe('vs');
		expect(lightTheme.colors['editorCursor.foreground']).toBe('0055ff');

		document.documentElement.dataset.theme = 'dark';
		const darkTheme = buildTheme();
		expect(darkTheme.base).toBe('vs-dark');
		expect(darkTheme.colors['editorCursor.foreground']).toBe('61afef');
		expect(darkTheme.rules.find((r) => r.token === 'number')?.foreground).toBe('88c0d0');

		delete document.documentElement.dataset.theme;
	});
});
