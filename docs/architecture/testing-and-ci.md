# Testing & CI

MonsterMaker uses a three-tier automated test suite covering the React frontend, Electron backend managers, end-to-end desktop workflows, and the C++ engine core.

## Testing Pyramid

| Layer | Framework | Scope | Command |
|---|---|---|---|
| **Editor Unit Tests (Renderer)** | Vitest (`jsdom`) | React components, Zustand stores, Monaco Lua completion checks, path/canvas utilities | `npm run test:run` |
| **Editor Unit Tests (Electron)** | Vitest (`node`) | `ProjectConfigManager`, `ProjectFileManager`, `EngineBuildManager`, `EngineProcessManager`, `EngineConfigManager`, `ProjectWatcherManager`, `MapManager`, IPC handlers | `npm run test:run` |
| **End-to-End Desktop Tests** | Playwright (`_electron`) | Project creation from `/default`, map painting & persistence, entity editing, UI/config flow, engine execution | `npm run e2e` |
| **Engine Unit Tests (C++)** | GoogleTest + CTest | `InputManager`, `StateManager`, `Entity`, `EntityManager`, `CollisionService`, `BordersMapService` | `ctest --test-dir engine/build --output-on-failure` |

### Current Test Coverage Snapshot
- **Vitest**: 55 test files, **380 passing tests** across both `renderer` and `electron` projects (configured via Vitest 4 `test.projects` in `vite.config.ts`).
- **Playwright E2E**: 5 spec suites running inside isolated per-test temporary directories (using `MONSTER_MAKER_CONFIG_PATH` so the developer's real `projects.json` is never modified).
- **GoogleTest (`UnitTests`)**: **88 passing C++ unit tests** executed via CTest.

## Keeping Lua Docs & Autocomplete Aligned

`src/CodeEditor/monacoConfig.test.ts` explicitly verifies that the Monaco completion provider:
- Exposes every standardized API name (`getEntity`, `Tags.*`, `entity.getPosition`, `pos.setPosition`, `collider.getWidth`, `World.getEntityInLineOfSight`, `Lang.getCurrent`, `Dialog.jumpToChain`, etc.).
- Omits removed legacy names (`GetEntity`, `entity.getPos`, `entity.getMove`, `entity.getAnim`, `pos.getIsActive`, `World.hasLineOfSight`, `MainCamera.lerpTo`).

## GitHub Actions CI/CD

### 1. Continuous Integration (`.github/workflows/ci.yml`)
Runs two parallel jobs on push and pull requests:
- **`test-editor`**: Node.js 20 → `npm install` → `npm run test`.
- **`test-engine`**: Installs Linux X11/OpenGL/FreeType headers, restores **`vcpkg` binary archives** via `actions/cache@v4` (`~/.cache/vcpkg/archives` keyed by `hashFiles('engine/vcpkg.json')`), configures CMake with `vcpkg`, builds `UnitTests`, and runs `ctest --output-on-failure`.

### 2. Documentation Deployment (`.github/workflows/docs.yml`)
Builds the VitePress site inside `docs/` and deploys `docs/.vitepress/dist` directly to **GitHub Pages** on changes to `docs/**` or `.github/workflows/docs.yml` on `Release-10` and `main` (or via manual `workflow_dispatch`).
