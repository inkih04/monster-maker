import type * as Monaco from 'monaco-editor';

function getCssVar(name: string): string {
	return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function buildTheme(): Monaco.editor.IStandaloneThemeData {
	const isDark =
		typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';

	const c1 = getCssVar('--color-1') || (isDark ? '#3b4252' : '#f1f4fe');
	const c2 = getCssVar('--color-2') || (isDark ? '#2e3440' : '#e4e6ed');
	const c3 = getCssVar('--color-3') || (isDark ? '#434c5e' : '#c8cad3');
	const c4 = getCssVar('--color-4') || (isDark ? '#4c566a' : '#a9adb9');
	const c5 = getCssVar('--color-5') || (isDark ? '#5e6980' : '#9094a3');
	const c6 = getCssVar('--color-6') || (isDark ? '#7b869e' : '#7f8496');
	const c7 = getCssVar('--color-7') || (isDark ? '#97a1b5' : '#777c91');
	const c9 = getCssVar('--color-9') || (isDark ? '#c8d0dc' : '#2d2d22');
	const linecolor = getCssVar('--editor-line') || (isDark ? '#363d4c' : '#eaedf5');

	const token = (hex: string) => hex.replace('#', '');
	const electricBlue = isDark ? '61afef' : '0055ff';
	const iceBlue = isDark ? '88c0d0' : '0088cc';

	return {
		base: isDark ? 'vs-dark' : 'vs',
		inherit: true,
		rules: [
			{ token: '', foreground: token(c9) },
			{ token: 'comment', foreground: token(c6), fontStyle: 'italic' },
			{ token: 'keyword', foreground: electricBlue, fontStyle: 'bold' },
			{ token: 'keyword.control', foreground: electricBlue, fontStyle: 'bold' },
			{ token: 'keyword.operator', foreground: token(c7) },
			{ token: 'string', foreground: token(c7) },
			{ token: 'string.escape', foreground: iceBlue },
			{ token: 'number', foreground: iceBlue },
			{ token: 'identifier', foreground: token(c9) },
			{ token: 'entity.name.function', foreground: iceBlue, fontStyle: 'bold' },
			{ token: 'type', foreground: iceBlue, fontStyle: 'bold' },
			{ token: 'delimiter', foreground: token(c6) },
			{ token: 'operator', foreground: token(c7) },
			{ token: 'tag', foreground: electricBlue, fontStyle: 'bold' },
			{ token: 'attribute.name', foreground: iceBlue },
			{ token: 'attribute.value', foreground: token(c7) },
			{ token: 'selector', foreground: electricBlue, fontStyle: 'bold' },
			{ token: 'property', foreground: token(c9) },
		],
		colors: {
			'editor.background': c2,
			'editor.foreground': c9,
			'editorCursor.foreground': electricBlue,
			'editor.lineHighlightBackground': linecolor,
			'editor.selectionBackground': c4 + '66',
			'editor.inactiveSelectionBackground': c4 + '33',
			'editor.selectionHighlightBackground': c4 + '44',
			'editor.wordHighlightBackground': c4 + '44',
			'editorGutter.background': c2,
			'editorLineNumber.foreground': c5,
			'editorLineNumber.activeForeground': electricBlue,
			'editorIndentGuide.background1': c3,
			'editorIndentGuide.activeBackground1': c6,
			'editorBracketMatch.background': c4 + '44',
			'editorBracketMatch.border': iceBlue,
			'editorWidget.background': c1,
			'editorWidget.border': c4,
			'editorSuggestWidget.background': c2,
			'editorSuggestWidget.border': c4,
			'editorSuggestWidget.selectedBackground': c3,
			'editorSuggestWidget.selectedForeground': electricBlue,
			'editorSuggestWidget.highlightForeground': electricBlue,
			'editorHoverWidget.background': c1,
			'editorHoverWidget.border': c4,
			'input.background': c1,
			'input.border': c4,
			'input.foreground': c9,
			'list.hoverBackground': c3,
			'list.activeSelectionBackground': c4,
			'scrollbarSlider.background': c5 + '44',
			'scrollbarSlider.hoverBackground': c6 + '66',
			'scrollbarSlider.activeBackground': c7 + '88',
			'minimap.background': c2,
			'editorOverviewRuler.border': c3,
			focusBorder: electricBlue,
		},
	};
}

export const EDITOR_OPTIONS: Monaco.editor.IStandaloneEditorConstructionOptions = {
	theme: 'monster-maker',
	fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', monospace",
	fontSize: 13,
	lineHeight: 22,
	fontLigatures: true,
	letterSpacing: 0.3,
	stickyScroll: { enabled: false },
	minimap: { enabled: false },
	scrollbar: {
		vertical: 'hidden',
		horizontal: 'hidden',
		verticalScrollbarSize: 0,
		horizontalScrollbarSize: 0,
	},
	overviewRulerLanes: 0,
	hideCursorInOverviewRuler: true,
	overviewRulerBorder: false,
	renderLineHighlight: 'line',
	lineNumbers: 'on',
	glyphMargin: false,
	folding: true,
	foldingHighlight: false,
	showFoldingControls: 'mouseover',
	lineDecorationsWidth: 0,
	lineNumbersMinChars: 3,
	wordWrap: 'off',
	smoothScrolling: true,
	cursorBlinking: 'smooth',
	cursorSmoothCaretAnimation: 'on',
	cursorStyle: 'line',
	bracketPairColorization: { enabled: true },
	matchBrackets: 'always',
	autoClosingBrackets: 'always',
	autoClosingQuotes: 'always',
	autoIndent: 'full',
	formatOnPaste: false,
	suggestOnTriggerCharacters: true,
	quickSuggestions: {
		other: true,
		comments: false,
		strings: true,
	},
	suggest: {
		insertMode: 'insert',
	},
	tabSize: 2,
	padding: { top: 12, bottom: 12 },
};

let _liveCssContent = '';
let _luaRegistered = false;
let _htmlCssClassesRegistered = false;
let _htmlEmmetRegistered = false;
let _luaTags: Record<string, string> = {};

export function updateLiveCssContent(css: string) {
	_liveCssContent = css;
}

export function updateLuaTags(tags: Record<string, string>) {
	_luaTags = tags;
}

function extractCssClasses(css: string): string[] {
	const classes = new Set<string>();
	for (const m of css.matchAll(/\.([a-zA-Z][\w-]*)/g)) classes.add(m[1]);
	return Array.from(classes);
}

function snippet(
	monaco: typeof Monaco,
	label: string,
	insertText: string,
	detail: string,
	range: Monaco.IRange
): Monaco.languages.CompletionItem {
	return {
		label,
		kind: monaco.languages.CompletionItemKind.Snippet,
		insertText,
		insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
		detail,
		range,
	};
}

export function registerHtmlCssClassCompletions(monaco: typeof Monaco) {
	if (_htmlCssClassesRegistered) return;
	_htmlCssClassesRegistered = true;

	monaco.languages.registerCompletionItemProvider('html', {
		triggerCharacters: ['"', ' '],
		provideCompletionItems: (model, position) => {
			const word = model.getWordUntilPosition(position);
			const range: Monaco.IRange = {
				startLineNumber: position.lineNumber,
				endLineNumber: position.lineNumber,
				startColumn: word.startColumn,
				endColumn: word.endColumn,
			};

			const lineUpToCursor = model.getValueInRange({
				startLineNumber: position.lineNumber,
				startColumn: 1,
				endLineNumber: position.lineNumber,
				endColumn: position.column,
			});

			if (/class="[^"]*$/.test(lineUpToCursor)) {
				return {
					suggestions: extractCssClasses(_liveCssContent).map((cls) => ({
						label: cls,
						kind: monaco.languages.CompletionItemKind.Value,
						insertText: cls,
						detail: 'CSS class',
						range,
					})),
				};
			}

			if (/id="[^"]*$/.test(lineUpToCursor)) {
				const ids = new Set<string>();
				for (const m of _liveCssContent.matchAll(/#([a-zA-Z][\w-]*)/g)) ids.add(m[1]);
				return {
					suggestions: Array.from(ids).map((id) => ({
						label: id,
						kind: monaco.languages.CompletionItemKind.Value,
						insertText: id,
						detail: 'CSS id',
						range,
					})),
				};
			}

			return { suggestions: [] };
		},
	});
}

const HTML_TAGS = [
	'div',
	'span',
	'p',
	'h1',
	'h2',
	'h3',
	'h4',
	'button',
	'select',
	'option',
	'textarea',
	'body',
	'head',
	'title',
	'style',
	'rml',
	'handle',
	'tabset',
	'tab',
	'panel',
];
const VOID_HTML_TAGS = new Set(['input', 'img', 'link']);

export function registerHtmlEmmetCompletions(monaco: typeof Monaco) {
	if (_htmlEmmetRegistered) return;
	_htmlEmmetRegistered = true;

	monaco.languages.registerCompletionItemProvider('html', {
		provideCompletionItems: (model, position) => {
			const word = model.getWordUntilPosition(position);
			const range: Monaco.IRange = {
				startLineNumber: position.lineNumber,
				endLineNumber: position.lineNumber,
				startColumn: word.startColumn,
				endColumn: word.endColumn,
			};

			const charBefore = model.getValueInRange({
				startLineNumber: position.lineNumber,
				startColumn: word.startColumn - 1,
				endLineNumber: position.lineNumber,
				endColumn: word.startColumn,
			});
			if (charBefore === '<') return { suggestions: [] };

			const suggestions: Monaco.languages.CompletionItem[] = HTML_TAGS.map((tag) =>
				VOID_HTML_TAGS.has(tag)
					? {
							label: tag,
							kind: monaco.languages.CompletionItemKind.Snippet,
							insertText: `<${tag} $1/>`,
							insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
							detail: `<${tag}/>`,
							sortText: `0_${tag}`,
							range,
						}
					: {
							label: tag,
							kind: monaco.languages.CompletionItemKind.Snippet,
							insertText: `<${tag}>$1</${tag}>`,
							insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
							detail: `<${tag}></emmet>`,
							sortText: `0_${tag}`,
							range,
						}
			);

			return { suggestions };
		},
	});
}

function kw(
	monaco: typeof Monaco,
	label: string,
	range: Monaco.IRange
): Monaco.languages.CompletionItem {
	return { label, kind: monaco.languages.CompletionItemKind.Keyword, insertText: label, range };
}
function fn(
	monaco: typeof Monaco,
	label: string,
	insertText: string,
	detail: string,
	range: Monaco.IRange
): Monaco.languages.CompletionItem {
	return {
		label,
		kind: monaco.languages.CompletionItemKind.Function,
		insertText,
		insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
		detail,
		range,
	};
}
function constant(
	monaco: typeof Monaco,
	label: string,
	detail: string,
	range: Monaco.IRange
): Monaco.languages.CompletionItem {
	return {
		label,
		kind: monaco.languages.CompletionItemKind.Constant,
		insertText: label,
		detail,
		range,
	};
}

export function registerLuaCompletions(monaco: typeof Monaco) {
	if (_luaRegistered) return;
	_luaRegistered = true;
	monaco.languages.registerCompletionItemProvider('lua', {
		provideCompletionItems: (model, position) => {
			const word = model.getWordUntilPosition(position);
			const range: Monaco.IRange = {
				startLineNumber: position.lineNumber,
				endLineNumber: position.lineNumber,
				startColumn: word.startColumn,
				endColumn: word.endColumn,
			};

			const suggestions: Monaco.languages.CompletionItem[] = [
				...(
					[
						'and',
						'break',
						'do',
						'else',
						'elseif',
						'end',
						'false',
						'for',
						'function',
						'goto',
						'if',
						'in',
						'local',
						'nil',
						'not',
						'or',
						'repeat',
						'return',
						'then',
						'true',
						'until',
						'while',
					] as const
				).map((k) => kw(monaco, k, range)),

				snippet(
					monaco,
					'function',
					'function ${1:name}(${2:args})\n\t${3}\nend',
					'function block',
					range
				),
				snippet(monaco, 'if', 'if ${1:condition} then\n\t${2}\nend', 'if block', range),
				snippet(
					monaco,
					'if-else',
					'if ${1:condition} then\n\t${2}\nelse\n\t${3}\nend',
					'if/else block',
					range
				),
				snippet(
					monaco,
					'for',
					'for ${1:i} = ${2:1}, ${3:10} do\n\t${4}\nend',
					'numeric for',
					range
				),
				snippet(
					monaco,
					'for-in',
					'for ${1:k}, ${2:v} in pairs(${3:table}) do\n\t${4}\nend',
					'generic for',
					range
				),
				snippet(monaco, 'while', 'while ${1:condition} do\n\t${2}\nend', 'while loop', range),
				snippet(monaco, 'repeat', 'repeat\n\t${1}\nuntil ${2:condition}', 'repeat/until', range),
				snippet(monaco, 'local', 'local ${1:name} = ${2:value}', 'local variable', range),
				snippet(
					monaco,
					'onStart',
					'function onStart(entity)\n\t${1}\nend',
					'Called once when the entity starts',
					range
				),
				snippet(
					monaco,
					'onUpdate',
					'function onUpdate(entity, deltaTime)\n\t${1}\nend',
					'Called every frame',
					range
				),
				snippet(
					monaco,
					'onDestroy',
					'function onDestroy(entity)\n\t${1}\nend',
					'Called when the entity is destroyed',
					range
				),
				snippet(
					monaco,
					'onCollision',
					'function onCollision(entity, other)\n\t${1}\nend',
					'Called on physics collision',
					range
				),
				snippet(
					monaco,
					'onTriggerEnter',
					'function onTriggerEnter(entity, other)\n\t${1}\nend',
					'Called when entering a trigger',
					range
				),
				snippet(
					monaco,
					'onInteract',
					'function onInteract(entity, other)\n\t${1}\nend',
					'Called when the entity is interacted with',
					range
				),

				fn(
					monaco,
					'getEntity',
					'getEntity(EntityTag.${1:PLAYER})',
					'getEntity(tag) → Entity | nil',
					range
				),
				fn(monaco, 'loadMap', 'loadMap(${1:Tags.mapName})', 'loadMap(path)', range),
				fn(
					monaco,
					'Input.isKeyDown',
					'Input:isKeyDown(Keys.${1:W})',
					'Input:isKeyDown(key) → bool',
					range
				),
				fn(
					monaco,
					'Input.isKeyPressed',
					'Input:isKeyPressed(Keys.${1:W})',
					'Input:isKeyPressed(key) → bool',
					range
				),
				fn(
					monaco,
					'Input.getAxis2D',
					'Input:getAxis2D(Keys.${1:W}, Keys.${2:S}, Keys.${3:A}, Keys.${4:D}, ${5:false})',
					'Input:getAxis2D(up, down, left, right, normalize?) → vec2',
					range
				),

				...(
					[
						'A',
						'B',
						'C',
						'D',
						'E',
						'F',
						'G',
						'H',
						'I',
						'J',
						'K',
						'L',
						'M',
						'N',
						'O',
						'P',
						'Q',
						'R',
						'S',
						'T',
						'U',
						'V',
						'W',
						'X',
						'Y',
						'Z',
						'UP',
						'DOWN',
						'LEFT',
						'RIGHT',
					] as const
				).map((k) => constant(monaco, `Keys.${k}`, `GLFW_KEY_${k}`, range)),

				fn(
					monaco,
					'Position.new',
					'Position.new(${1:x}, ${2:y})',
					'Position.new(x, y) → Position',
					range
				),
				fn(
					monaco,
					'vec2.new',
					'vec2.new(${1:x}, ${2:y})',
					'vec2.new(x, y) → vec2',
					range
				),

				fn(
					monaco,
					'MainCamera.setPosition',
					'MainCamera:setPosition(${1:x}, ${2:y})',
					'setPosition(x, y)',
					range
				),
				fn(monaco, 'MainCamera.setZoom', 'MainCamera:setZoom(${1:zoom})', 'setZoom(zoom)', range),
				fn(monaco, 'MainCamera.getZoom', 'MainCamera:getZoom()', 'getZoom() → number', range),
				fn(
					monaco,
					'MainCamera.getPosition',
					'MainCamera:getPosition()',
					'getPosition() → vec2',
					range
				),
				fn(monaco, 'MainCamera.getWidth', 'MainCamera:getWidth()', 'getWidth() → number', range),
				fn(monaco, 'MainCamera.getHeight', 'MainCamera:getHeight()', 'getHeight() → number', range),

				fn(
					monaco,
					'World.getEntitiesByTag',
					'World:getEntitiesByTag(EntityTag.${1:PLAYER})',
					'getEntitiesByTag(tag) → Entity[]',
					range
				),
				fn(
					monaco,
					'World.getEntitiesByLayer',
					'World:getEntitiesByLayer(Layer.${1:ENTITIES})',
					'getEntitiesByLayer(layer) → Entity[]',
					range
				),
				fn(
					monaco,
					'World.createEntity',
					'World:createEntity(EntityTag.${1:UNKNOWN}, Layer.${2:ENTITIES})',
					'createEntity(tag, layer) → Entity',
					range
				),
				fn(
					monaco,
					'World.destroyEntity',
					'World:destroyEntity(${1:entity})',
					'destroyEntity(entity)',
					range
				),
				fn(
					monaco,
					'World.registerCollider',
					'World:registerCollider(${1:entity})',
					'registerCollider(entity)',
					range
				),
				fn(
					monaco,
					'World.getEntityInLineOfSight',
					'World:getEntityInLineOfSight(${1:entity}, Direction.${2:RIGHT}, ${3:10})',
					'getEntityInLineOfSight(entity, direction, maxRange?) → Entity | nil',
					range
				),

				fn(
					monaco,
					'Borders.isOutOfBounds',
					'Borders:isOutOfBounds(${1:pos}, ${2:offsetX}, ${3:offsetY})',
					'isOutOfBounds(pos, ox, oy) → bool',
					range
				),
				fn(
					monaco,
					'Borders.clampCamera',
					'Borders:clampCamera(${1:pos}, ${2:halfW}, ${3:halfH})',
					'clampCamera(pos, halfW, halfH) → Position',
					range
				),

				fn(
					monaco,
					'UI.open',
					'UI:open("${1:id}", Tags.${2:uiFile}, ${3:{}})',
					'open(id, uiFilePath, data?) → UiDocument',
					range
				),
				fn(monaco, 'UI.close', 'UI:close("${1:id}")', 'close(id)', range),
				fn(monaco, 'UI.isOpen', 'UI:isOpen("${1:id}")', 'isOpen(id) → bool', range),
				fn(monaco, 'UI.get', 'UI:get("${1:id}")', 'get(id) → UiDocument', range),

				fn(monaco, 'doc.isOpen', '${1:doc}:isOpen()', 'isOpen() → bool', range),
				fn(monaco, 'doc.close', '${1:doc}:close()', 'close()', range),
				fn(monaco, 'doc.update', '${1:doc}:update(${2:data})', 'update(data)', range),

				fn(
					monaco,
					'Audio.playMusic',
					'Audio:playMusic(Tags.${1:musicName}, ${2:true})',
					'playMusic(path, loop?)',
					range
				),
				fn(
					monaco,
					'Audio.playSound',
					'Audio:playSound(Tags.${1:soundName})',
					'playSound(path)',
					range
				),
				fn(monaco, 'Audio.stopMusic', 'Audio:stopMusic()', 'stopMusic()', range),
				fn(
					monaco,
					'Audio.pauseMusic',
					'Audio:pauseMusic(${1:true})',
					'pauseMusic(paused)',
					range
				),
				fn(
					monaco,
					'Audio.setMasterVolume',
					'Audio:setMasterVolume(${1:1.0})',
					'setMasterVolume(v)',
					range
				),
				fn(
					monaco,
					'Audio.setMusicVolume',
					'Audio:setMusicVolume(${1:1.0})',
					'setMusicVolume(v)',
					range
				),
				fn(monaco, 'Audio.setSfxVolume', 'Audio:setSfxVolume(${1:1.0})', 'setSfxVolume(v)', range),

				fn(
					monaco,
					'Config.setLetterboxing',
					'Config:setLetterboxing(${1:true})',
					'setLetterboxing(bool)',
					range
				),
				fn(
					monaco,
					'Config.getLetterboxing',
					'Config:getLetterboxing()',
					'getLetterboxing() → bool',
					range
				),
				fn(monaco, 'Config.getGameName', 'Config:getGameName()', 'getGameName() → string', range),
				fn(
					monaco,
					'Config.getGameVersion',
					'Config:getGameVersion()',
					'getGameVersion() → string',
					range
				),

				fn(monaco, 'Session.set', 'Session:set("${1:key}", ${2:value})', 'set(key, value)', range),
				fn(monaco, 'Session.get', 'Session:get("${1:key}")', 'get(key) → value', range),
				fn(monaco, 'Session.has', 'Session:has("${1:key}")', 'has(key) → bool', range),
				fn(monaco, 'Session.remove', 'Session:remove("${1:key}")', 'remove(key)', range),
				fn(monaco, 'Session.clear', 'Session:clear()', 'clear()', range),

				fn(monaco, 'Save.set', 'Save:set("${1:key}", ${2:value})', 'set(key, value)', range),
				fn(monaco, 'Save.get', 'Save:get("${1:key}")', 'get(key) → value', range),
				fn(monaco, 'Save.has', 'Save:has("${1:key}")', 'has(key) → bool', range),
				fn(monaco, 'Save.remove', 'Save:remove("${1:key}")', 'remove(key)', range),
				fn(monaco, 'Save.clear', 'Save:clear()', 'clear()', range),
				fn(monaco, 'Save.load', 'Save:load("${1:filepath}")', 'load(filepath) → bool', range),
				fn(monaco, 'Save.commit', 'Save:commit("${1:filepath}")', 'commit(filepath) → bool', range),
				fn(monaco, 'Save.setTrue', 'Save:setTrue("${1:key}")', 'setTrue(key)', range),
				fn(monaco, 'Save.setFalse', 'Save:setFalse("${1:key}")', 'setFalse(key)', range),

				fn(monaco, 'Data.get', 'Data:get("${1:category}")', 'get(category) → value', range),
				fn(monaco, 'Data.has', 'Data:has("${1:category}")', 'has(category) → bool', range),
				fn(
					monaco,
					'Data.load',
					'Data:load("${1:category}", Tags.${2:dataFile})',
					'load(category, filepath) → bool',
					range
				),

				fn(monaco, 'Dialog.load', 'Dialog.load("${1:path}")', 'load(path) → DialogFile', range),
				fn(
					monaco,
					'Dialog.open',
					'Dialog.open("${1:id}", Tags.${2:uiFile}, ${3:chain}, ${4:vars})',
					'open(id, rmlPath, chain, vars)',
					range
				),
				fn(
					monaco,
					'Dialog.openFromFile',
					'Dialog.openFromFile("${1:id}", Tags.${2:uiFile}, ${3:file}, "${4:chainId}", ${5:vars})',
					'openFromFile(id, rmlPath, file, chainId, vars)',
					range
				),
				fn(
					monaco,
					'Dialog.interact',
					'Dialog.interact("${1:id}", Tags.${2:uiFile}, ${3:file}, "${4:startChain}", ${5:vars})',
					'interact(id, rmlPath, file, startChain, vars) → bool',
					range
				),
				fn(
					monaco,
					'Dialog.updateNavigation',
					'Dialog.updateNavigation("${1:id}", Keys.${2:UP}, Keys.${3:DOWN})',
					'updateNavigation(id, upKey, downKey)',
					range
				),
				fn(monaco, 'Dialog.advance', 'Dialog.advance("${1:id}")', 'advance(id) → bool', range),
				fn(monaco, 'Dialog.close', 'Dialog.close("${1:id}")', 'close(id)', range),
				fn(monaco, 'Dialog.isActive', 'Dialog.isActive("${1:id}")', 'isActive(id) → bool', range),
				fn(
					monaco,
					'Dialog.hasChoices',
					'Dialog.hasChoices("${1:id}")',
					'hasChoices(id) → bool',
					range
				),
				fn(
					monaco,
					'Dialog.moveChoice',
					'Dialog.moveChoice("${1:id}", ${2:delta})',
					'moveChoice(id, delta)',
					range
				),
				fn(
					monaco,
					'Dialog.getChoiceIndex',
					'Dialog.getChoiceIndex("${1:id}")',
					'getChoiceIndex(id) → int',
					range
				),
				fn(
					monaco,
					'Dialog.getSelectedTarget',
					'Dialog.getSelectedTarget("${1:id}")',
					'getSelectedTarget(id) → string',
					range
				),
				fn(
					monaco,
					'Dialog.jumpToChain',
					'Dialog.jumpToChain("${1:id}", "${2:chainId}")',
					'jumpToChain(id, chainId) → bool',
					range
				),
				fn(
					monaco,
					'Dialog.registerFile',
					'Dialog.registerFile("${1:id}", ${2:file})',
					'registerFile(id, file)',
					range
				),

				fn(monaco, 'Lang.load', 'Lang.load("${1:langCode}")', 'load(langCode)', range),
				fn(monaco, 'Lang.get', 'Lang.get("${1:key}")', 'get(key) → string', range),
				fn(monaco, 'Lang.getCurrent', 'Lang.getCurrent()', 'getCurrent() → string', range),

				fn(
					monaco,
					'BlockEntityComponentByTag.block',
					'BlockEntityComponentByTag.block(${1:entities}, ComponentsType.${2:MOVEMENT})',
					'block(entities, componentType) → bool',
					range
				),
				fn(
					monaco,
					'BlockEntityComponentByTag.unblock',
					'BlockEntityComponentByTag.unblock(${1:entities}, ComponentsType.${2:MOVEMENT})',
					'unblock(entities, componentType) → bool',
					range
				),

				...(
					[
						'PLAYER',
						'ENEMY',
						'NPC',
						'ITEM',
						'TILEMAP',
						'TILEMAP_COLLIDER',
						'TRIGGER',
						'DOOR',
						'SIGN',
						'PARTICLE',
						'PROJECTILE',
						'SPAWN_POINT',
						'PLAYER_SPAWN_POINT',
						'UNKNOWN',
					] as const
				).map((t) => constant(monaco, `EntityTag.${t}`, 'EntityTag enum', range)),

				...(
					[
						'GROUND',
						'DECORATION',
						'ENTITIES',
						'SHADOWS',
						'FOREGROUND',
						'EFFECTS_HIGH',
						'UI_MENU',
						'UNKNOWN',
					] as const
				).map((l) => constant(monaco, `Layer.${l}`, 'Layer enum', range)),

				...(['TOP', 'BOTTOM', 'LEFT', 'RIGHT', 'UNKNOWN'] as const).map((d) =>
					constant(monaco, `Direction.${d}`, 'Direction enum', range)
				),

				...(
					[
						'POSITION',
						'RENDER',
						'COLLIDER',
						'ANIMATION',
						'MOVEMENT',
						'SCRIPT',
						'INTERACTION',
						'PERSISTENCE',
					] as const
				).map((c) => constant(monaco, `ComponentsType.${c}`, 'ComponentsType enum', range)),

				fn(
					monaco,
					'entity.getPosition',
					'${1:entity}:getPosition()',
					'getPosition() → PositionComponent',
					range
				),
				fn(
					monaco,
					'entity.getMovement',
					'${1:entity}:getMovement()',
					'getMovement() → MovementComponent',
					range
				),
				fn(
					monaco,
					'entity.getRender',
					'${1:entity}:getRender()',
					'getRender() → RenderComponent',
					range
				),
				fn(
					monaco,
					'entity.getAnimation',
					'${1:entity}:getAnimation()',
					'getAnimation() → AnimationComponent',
					range
				),
				fn(
					monaco,
					'entity.getInteraction',
					'${1:entity}:getInteraction()',
					'getInteraction() → InteractionComponent',
					range
				),
				fn(
					monaco,
					'entity.getCollider',
					'${1:entity}:getCollider()',
					'getCollider() → CollisionComponent',
					range
				),
				fn(
					monaco,
					'entity.getPersistence',
					'${1:entity}:getPersistence()',
					'getPersistence() → PersistentComponent',
					range
				),
				fn(monaco, 'entity.interact', '${1:entity}:interact()', 'interact()', range),
				fn(monaco, 'entity.disable', '${1:entity}:disable()', 'disable()', range),
				fn(monaco, 'entity.getId', '${1:entity}:getId()', 'getId() → string', range),
				fn(monaco, 'entity.getTag', '${1:entity}:getTag()', 'getTag() → EntityTag', range),
				fn(
					monaco,
					'entity.hasComponent',
					'${1:entity}:hasComponent(ComponentsType.${2:MOVEMENT})',
					'hasComponent(componentType) → bool',
					range
				),
				fn(
					monaco,
					'entity.addPosition',
					'${1:entity}:addPosition(${2:x}, ${3:y})',
					'addPosition(x, y) → PositionComponent',
					range
				),
				fn(
					monaco,
					'entity.addRender',
					'${1:entity}:addRender(Tags.${2:spriteSheet}, ${3:x}, ${4:y}, ${5:w}, ${6:h}, ${7:width}, ${8:height})',
					'addRender(spriteSheetPath, x, y, w, h, width, height) → RenderComponent',
					range
				),
				fn(
					monaco,
					'entity.addMovement',
					'${1:entity}:addMovement()',
					'addMovement() → MovementComponent',
					range
				),
				fn(
					monaco,
					'entity.addInteraction',
					'${1:entity}:addInteraction()',
					'addInteraction() → InteractionComponent',
					range
				),
				fn(
					monaco,
					'entity.addAnimation',
					'${1:entity}:addAnimation()',
					'addAnimation() → AnimationComponent',
					range
				),
				fn(
					monaco,
					'entity.addCollider',
					'${1:entity}:addCollider(${2:width}, ${3:height}, ${4:offsetX}, ${5:offsetY}, ${6:trigger})',
					'addCollider(width, height, offsetX, offsetY, trigger) → CollisionComponent',
					range
				),
				fn(
					monaco,
					'entity.addPersistence',
					'${1:entity}:addPersistence("${2:saveFlag}")',
					'addPersistence(saveFlag) → PersistentComponent',
					range
				),

				fn(
					monaco,
					'pos.getPosition',
					'${1:pos}:getPosition()',
					'getPosition() → Position',
					range
				),
				fn(
					monaco,
					'pos.setPosition',
					'${1:pos}:setPosition(${2:x}, ${3:y})',
					'setPosition(x, y) | setPosition(pos)',
					range
				),
				fn(monaco, 'pos.direction', '${1:pos}.direction', 'direction: Direction', range),
				fn(
					monaco,
					'pos.setActive',
					'${1:pos}:setActive(${2:true})',
					'setActive(bool)',
					range
				),
				fn(monaco, 'pos.isActive', '${1:pos}:isActive()', 'isActive() → bool', range),

				fn(
					monaco,
					'move.move',
					'${1:move}:move(Position.new(${2:x}, ${3:y}))',
					'move(pos) → bool',
					range
				),
				fn(
					monaco,
					'move.setActive',
					'${1:move}:setActive(${2:true})',
					'setActive(bool)',
					range
				),
				fn(monaco, 'move.isActive', '${1:move}:isActive()', 'isActive() → bool', range),

				fn(
					monaco,
					'render.setActive',
					'${1:render}:setActive(${2:true})',
					'setActive(bool)',
					range
				),
				fn(
					monaco,
					'render.isActive',
					'${1:render}:isActive()',
					'isActive() → bool',
					range
				),

				fn(
					monaco,
					'collider.getWidth',
					'${1:collider}:getWidth()',
					'getWidth() → int',
					range
				),
				fn(
					monaco,
					'collider.getHeight',
					'${1:collider}:getHeight()',
					'getHeight() → int',
					range
				),
				fn(
					monaco,
					'collider.getOffsetX',
					'${1:collider}:getOffsetX()',
					'getOffsetX() → int',
					range
				),
				fn(
					monaco,
					'collider.getOffsetY',
					'${1:collider}:getOffsetY()',
					'getOffsetY() → int',
					range
				),
				fn(
					monaco,
					'collider.isTrigger',
					'${1:collider}:isTrigger()',
					'isTrigger() → bool',
					range
				),
				fn(
					monaco,
					'collider.setActive',
					'${1:collider}:setActive(${2:true})',
					'setActive(bool)',
					range
				),
				fn(
					monaco,
					'collider.isActive',
					'${1:collider}:isActive()',
					'isActive() → bool',
					range
				),

				fn(
					monaco,
					'anim.play',
					'${1:anim}:play("${2:animName}", ${3:false})',
					'play(name, forceRestart?)',
					range
				),
				fn(monaco, 'anim.pause', '${1:anim}:pause()', 'pause()', range),
				fn(monaco, 'anim.resume', '${1:anim}:resume()', 'resume()', range),
				fn(monaco, 'anim.stop', '${1:anim}:stop()', 'stop()', range),
				fn(monaco, 'anim.isPlaying', '${1:anim}:isPlaying()', 'isPlaying() → bool', range),
				fn(
					monaco,
					'anim.getCurrentAnimation',
					'${1:anim}:getCurrentAnimation()',
					'getCurrentAnimation() → string',
					range
				),
				fn(
					monaco,
					'anim.setActiveSet',
					'${1:anim}:setActiveSet("${2:setName}")',
					'setActiveSet(setName)',
					range
				),
				fn(
					monaco,
					'anim.getActiveSet',
					'${1:anim}:getActiveSet()',
					'getActiveSet() → string',
					range
				),
				fn(
					monaco,
					'anim.setActive',
					'${1:anim}:setActive(${2:true})',
					'setActive(bool)',
					range
				),
				fn(monaco, 'anim.isActive', '${1:anim}:isActive()', 'isActive() → bool', range),

				fn(
					monaco,
					'interact.setActive',
					'${1:interact}:setActive(${2:true})',
					'setActive(bool)',
					range
				),
				fn(
					monaco,
					'interact.isActive',
					'${1:interact}:isActive()',
					'isActive() → bool',
					range
				),

				fn(
					monaco,
					'persistence.getSaveFlag',
					'${1:persistence}:getSaveFlag()',
					'getSaveFlag() → string',
					range
				),
				fn(
					monaco,
					'persistence.setActive',
					'${1:persistence}:setActive(${2:true})',
					'setActive(bool)',
					range
				),
				fn(
					monaco,
					'persistence.isActive',
					'${1:persistence}:isActive()',
					'isActive() → bool',
					range
				),

				...Object.entries(_luaTags).map(([name, path]) =>
					constant(monaco, `Tags.${name}`, path, range)
				),
			];

			const text = model.getValue();
			const matches = text.match(/\b[a-zA-Z_]\w*\b/g) || [];
			const uniqueWords = new Set(matches);
			uniqueWords.delete(word.word);

			const luaKeywords = [
				'and',
				'break',
				'do',
				'else',
				'elseif',
				'end',
				'false',
				'for',
				'function',
				'goto',
				'if',
				'in',
				'local',
				'nil',
				'not',
				'or',
				'repeat',
				'return',
				'then',
				'true',
				'until',
				'while',
			];
			luaKeywords.forEach((k) => uniqueWords.delete(k));

			const dynamicSuggestions: Monaco.languages.CompletionItem[] = Array.from(uniqueWords).map(
				(w) => ({
					label: w,
					kind: monaco.languages.CompletionItemKind.Variable,
					insertText: w,
					detail: 'Variable',
					range,
				})
			);

			return { suggestions: [...suggestions, ...dynamicSuggestions] };
		},
	});
}
