# UI, Dialog & Localization

::: tip Call Syntax
`UI` and `UiDocument` are bound usertype instances — use **colon syntax (`:`)**.
`Dialog` and `Lang` are module tables — use **dot syntax (`.`)**.
:::

## `UI` (`UiManager`)

| Method | Return | Description |
|---|---|---|
| `UI:open(id, uiFilePath, data?)` | `UiDocument*` | Opens an RmlUi document registered under `id` (resolves `Tags` automatically) and optionally binds a Lua table. |
| `UI:close(id)` | `void` | Closes the document with identifier `id`. |
| `UI:isOpen(id)` | `bool` | Returns `true` if `id` is currently open. |
| `UI:get(id)` | `UiDocument \| nil` | Retrieves an open document by `id`. |

## `UiDocument`

Returned by `UI:open()` and `UI:get()`.

| Method | Return | Description |
|---|---|---|
| `doc:isOpen()` | `bool` | Returns `true` if this document is open. |
| `doc:close()` | `void` | Closes this document. |
| `doc:update(data)` | `void` | Updates the typed C++ data-binding cache from a Lua table and triggers reactive re-rendering. |

## `Dialog`

Handles loading JSON dialog files, rendering them through RmlUi, navigating branching choices, and jumping between chains.

| Function | Return | Description |
|---|---|---|
| `Dialog.load(path)` | `DialogFile` | Loads a dialog JSON file (resolves `Tags`). Throws a Lua error if loading fails. |
| `Dialog.open(id, rmlPath, chain, varMapping)` | `void` | Opens a `DialogChain` in an RmlUi template. `varMapping` maps `{ speaker = "varName", text = "varName" }`. |
| `Dialog.openFromFile(id, rmlPath, file, chainId, varMapping)` | `void` | Registers `file` under `id` and opens `chainId`. Throws if `chainId` does not exist. |
| `Dialog.interact(id, rmlPath, file, startChainId, varMapping)` | `bool` | Unified helper: opens the dialog on first call and advances on subsequent calls. Returns `true` while active. |
| `Dialog.updateNavigation(id, upKey, downKey)` | `void` | Polls `upKey` / `downKey` to move selection across dialog choices. |
| `Dialog.advance(id)` | `bool` | Advances to the next page; returns `true` when the chain has finished. |
| `Dialog.close(id)` | `void` | Closes the dialog document and state for `id`. |
| `Dialog.isActive(id)` | `bool` | Returns `true` if dialog `id` is currently active. |
| `Dialog.hasChoices(id)` | `bool` | Returns `true` if the current page presents choices. |
| `Dialog.moveChoice(id, delta)` | `void` | Moves the highlighted choice index by `delta`. |
| `Dialog.getChoiceIndex(id)` | `int` | Returns the currently selected choice index. |
| `Dialog.getSelectedTarget(id)` | `string` | Returns the `nextChain` identifier for the selected choice. |
| `Dialog.jumpToChain(id, chainId)` | `bool` | Jumps immediately to `chainId` within the registered `DialogFile`. |
| `Dialog.registerFile(id, file)` | `void` | Associates a `DialogFile` with dialog `id`. |

### Dialog Data Types
- **`DialogFile`**: indexable by string chain ID (`file["intro"]`) or integer index (`file[0]`), returning a `DialogChain` or `nil`.
- **`DialogChain`**: read-only `id` (`string`) and `count` (`int`, number of pages).
- **`DialogChoice`**: read-only `text` (`string`) and `nextChain` (`string`).

```lua
local dialogs = Dialog.load(Tags.elderDialog)
local vars = { speaker = "speaker_text", text = "dialog_text" }

function onInteract(entity, other)
    BlockEntityComponentByTag.block({ other }, ComponentsType.MOVEMENT)
    local stillTalking = Dialog.interact("dialogue_box", Tags.dialogUI, dialogs, "intro", vars)
    if not stillTalking then
        BlockEntityComponentByTag.unblock({ other }, ComponentsType.MOVEMENT)
    end
end
```

## `Lang` (`LocalizationManager`)

| Function | Return | Description |
|---|---|---|
| `Lang.load(langCode)` | `void` | Loads the localization dictionary for `langCode` (e.g., `"en"`, `"es"`). |
| `Lang.get(key)` | `string` | Returns the localized string for `key`. |
| `Lang.getCurrent()` | `string` | Returns the currently active language code. |

```lua
Lang.load("en")
local label = Lang.get("inventory")
print("Active language:", Lang.getCurrent(), label)
```
