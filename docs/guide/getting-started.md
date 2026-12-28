# Getting Started

**MonsterMaker** is an open-source 2D RPG / monster-catching game editor and native engine originally built as a Bachelor's Thesis at **FIB — Universitat Politècnica de Catalunya (UPC)** and polished in `Release-10` for portfolio distribution.

Instead of coupling design tools and runtime in a monolithic binary, MonsterMaker cleanly splits the project into two independent layers:

- **Visual Editor** (`Electron` + `React 18` + `TypeScript` + `Zustand`) — manages projects, maps, tilesets, entities, dialogs, localization, shaders, and Lua scripts.
- **Native Engine** (`C++17` + `OpenGL 3.3` + `Sol2/Lua` + `RmlUi` + `SoLoud`) — executes the game directly from modular JSON and Lua files.

## System Requirements

### Editor
- **OS**: Linux or macOS (Windows support planned via CMake/Electron portability)
- **Node.js**: v20+
- **npm**: v9+
- **RAM**: 4 GB minimum (8 GB recommended)

### C++ Engine (Development & SDK Mode)
- **Compiler**: GCC 9+, Clang 10+, or Xcode 12+ with C++17 support
- **CMake**: 3.14+ (3.20+ recommended)
- **vcpkg**: Manifest mode (`engine/vcpkg.json`)
- **OpenGL**: 3.3 Core Profile

## Running in Development

### 1. Clone the repository
```bash
git clone https://github.com/inkih04/monster-maker.git
cd monster-maker
```

### 2. Install editor dependencies
```bash
npm install
```

### 3. Build the C++ engine (optional if using a precompiled binary)
Ensure `VCPKG_ROOT` points to your vcpkg checkout:

```bash
cmake -S engine -B engine/cmake-build-debug \
  -DCMAKE_TOOLCHAIN_FILE="$VCPKG_ROOT/scripts/buildsystems/vcpkg.cmake" \
  -DCMAKE_BUILD_TYPE=Debug
cmake --build engine/cmake-build-debug --target MonsterMakerEngine --parallel
```

### 4. Start the editor
```bash
npm run dev
```

New projects created from the editor are automatically seeded with the base template inside `/default` (starter map, tilesets, fonts, shaders, UI documents, and standardized Lua scripts).

## Dual Packaging Modes

MonsterMaker ships with two distinct `electron-builder` configurations so end users only get what they need:

| Mode | Command | Bundled Content | `Engine -> Compile Engine` Menu |
|---|---|---|---|
| **Standard (Creator)** | `npm run build` | Electron app, precompiled `engine/exe`, `engine/shaders`, `/default` template | **Hidden** (no `engine/CMakeLists.txt` present) |
| **Expert / SDK** | `npm run build:sdk` | Everything above **plus** `engine/CMakeLists.txt`, `vcpkg.json`, `src/`, `include/`, `shaders/`, `resources/`, and `tests/` | **Enabled** (compiles from source and rotates backups) |

### How Engine Source Detection Works
At runtime, Electron checks `isEngineSourceAvailable()` (`electron/managers/EngineBuildManager.ts`):
- If `engine/CMakeLists.txt` exists (dev mode or SDK build), the top-level **Engine → Compile Engine** menu item appears.
- In a Standard packaged build, `CMakeLists.txt` is omitted so the menu is never created and direct IPC calls to `config:compileEngine` are rejected cleanly.
- On read-only packaged Linux AppImages, compilation automatically writes CMake build artifacts to `userData/engine-build` and outputs the new binary to `userData/engine/exe` (which `ProjectConfigManager` then prefers over the bundled binary when creating new projects).

::: tip Testing Standard Mode in Dev
You can preview how the editor behaves without the compilation menu while developing by running:
```bash
MONSTER_MAKER_DISABLE_ENGINE_BUILD=true npm run dev
```
:::
