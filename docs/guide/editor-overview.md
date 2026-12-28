# Editor Overview

The MonsterMaker editor is built with **Electron**, **React 18**, **TypeScript**, and **Zustand**, following a strict separation between the Node.js **main process** (semantic managers + IPC handlers) and the React **renderer process** (UI modules + global stores).

## Multi-Project Workspace & Default Template

- Create, open, and remove multiple game projects tracked in `projects.json` (isolated to `userData` in packaged builds, or overridden via `MONSTER_MAKER_CONFIG_PATH` during E2E testing).
- Creating a project recursively copies the starter assets from `/default` (maps, tilesets, fonts, shaders, RmlUi interfaces, and Lua scripts) and copies the platform engine binary while excluding dated backups.
- Supports live **English / Spanish** internationalization via `i18next`.

## Tilemap & Tileset Editor

- Multi-layer 2D grid painting (`GROUND`, `DECORATION`, `ENTITIES`, `SHADOWS`, `FOREGROUND`, `EFFECTS_HIGH`, `UI_MENU`).
- Configurable tile size per tileset with preview ghosting and dirty-state indicators.
- Undo/Redo history powered by **Zundo** + **Zustand**.
- Import external assets directly into the open folder with the dedicated **Add File** modal and automatic file-tree focus.

![MonsterMaker Map Editor](/img/MonsterMaker.png)

## Entity & Component Inspector

Select any entity on the map to configure its tag, layer, and attached ECS components (Position, Render, Movement, Collider/Trigger, Animation sets, Interaction, Persistence, and Script with custom `props`).

## Dialog & Localization Editors

- **Dialog Editor**: author structured dialog files with speaker names, multi-page text chains, and branching choices (`nextChain`) directly consumed by the Lua `Dialog` module.
- **Localization Editor**: manage key-value translation dictionaries in tabular format, loaded at runtime via `Lang.load()` and `Lang.get()`.

![Dialog Editor](/img/Dialog.png)
![Localization Editor](/img/Locales.png)

## UI Manager (RmlUi)

Author in-game overlays, menus, and dialog boxes using familiar HTML/CSS files (`.ui`, `.rmli`, `.css`) with live CSS class/id autocompletion and dynamic data binding from Lua.

![UI Manager](/img/UI.png)

## Monaco Code Editor & Lua Tooling

The integrated **Monaco Editor** provides:
- Custom syntax diagnostics for Lua (`luaDiagnostics.ts`): unclosed blocks, `else if` typos, unreachable code after `return`, and unnecessary semicolons.
- Synchronized autocompletion (`monacoConfig.ts`) for the entire standardized Lua API, engine enums, project `Tags.*`, and live CSS classes/IDs.
- Direct GLSL shader editing (`.vert` / `.frag`) tied to `u_mode` identifiers configurable from the editor.

## Debug Mode & In-Editor Engine Compilation

- Launch the native C++ engine directly from the toolbar in normal or debug mode (with collision bounds visualization and live `PAUSE` / `RESUME` pipe commands).
- Stream stdout/stderr logs in real time inside the integrated **Debug Terminal** with level filters (`ENG`, `WARN`, `ERR`, `LUA`), copy-to-clipboard (Iconoir icons), and clear controls.
- In development or **SDK** builds, run **Engine → Compile Engine** to configure/build `MonsterMakerEngine` via CMake, stream build logs into the terminal, rotate timestamped backups (`*_YYYY-MM-DD_HH-mm-ss`), and update both `engine/exe/` and the active project binary.

![Debug Mode and Terminal](/img/Engine.png)
