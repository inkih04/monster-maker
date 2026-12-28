# System Overview

MonsterMaker uses a **decoupled hybrid architecture** combining a web-based desktop editor with a native C++ game engine. This separates authoring ergonomics from runtime performance while keeping all project data human-readable and Git-friendly.

## Two-Layer Architecture

```mermaid
flowchart TD
    subgraph Editor["Visual Editor (Electron + React 18)"]
        UI["React UI & Monaco Editor"]
        Stores["Zustand Global Stores"]
        IPC["Typed IPC Contracts (preload.ts / global/types)"]
        Managers["Electron Main Managers"]
        Proto["Custom Protocol: project-file://"]
        UI <--> Stores
        Stores <--> IPC
        IPC <--> Managers
        UI --> Proto
    end

    subgraph Disk["Project Workspace (Data-Driven)"]
        JSON["Modular JSON (maps, tilesets, dialogs, .engineConfig.json)"]
        Lua["Lua Scripts (Core.lua, entity scripts)"]
        Assets["Sprites, Tilesets, Fonts, Shaders, RML/CSS"]
    end

    subgraph Engine["Native Engine (C++17 / OpenGL 3.3)"]
        App["Application & StateManager"]
        ECS["ECS (EntityManager, Entities, Components)"]
        Render["Renderer & Shaders (OpenGL 3.3)"]
        Scripting["ScriptEngine (Sol2 / Lua)"]
        Rml["UiManager (RmlUi)"]
        Audio["AudioService (SoLoud)"]
        Cmd["EngineCommandListener (Pipe)"]
        App --> ECS
        App --> Render
        App --> Scripting
        App --> Rml
        App --> Audio
        App --> Cmd
    end

    Managers <-->|"Read / Write / Watch"| Disk
    Disk -->|"Load at Runtime"| Engine
    Managers -->|"spawn + PAUSE/RESUME pipe"| Cmd
    Engine -->|"stdout / stderr logs"| Managers
```

### Editor Backend (Electron Main Process)
The Node.js main process is organized into focused domain managers wired through a single composition root (`electron/ipc/index.ts`):
- `ProjectConfigManager` — project registry, `/default` template seeding, and engine binary resolution.
- `ProjectFileManager` & `ProjectWatcherManager` — unified relative-path file operations (with traversal protection) and `chokidar` watchers.
- `EngineConfigManager` — reads/writes `.engineConfig.json` (tags, shaders, game config).
- `EngineProcessManager` — spawns the compiled C++ engine, streams logs, and sends pipe commands.
- `EngineBuildManager` — configures and compiles `MonsterMakerEngine` via CMake (only enabled when `engine/CMakeLists.txt` is present) with backup rotation.
- `MapManager` & `AtlasService` — map compression and tileset atlas handling.

A custom **`project-file://`** protocol securely serves local project images/assets to the sandboxed React renderer without disabling Chromium web security.

### Editor Frontend (React 18 + TypeScript + Zustand)
- Modular domain workspaces (Maps, Tilesets, Entities, Dialogs, Locales, Tagger/Shaders, Monaco Code Editor, Debug Terminal).
- Shared TypeScript interfaces under `global/types/` enforce a strict contract across the Electron IPC boundary.
- Global listeners subscribe to backend file-watcher, build, and engine-log events and push updates into Zustand stores.

### Native Engine (C++17 / OpenGL 3.3)
The engine is completely agnostic to the editor. It consumes:
1. **Modular JSON files** for maps, entities, tags, dialogs, localization, and engine configuration.
2. **Lua scripts** executed via Sol2 in isolated environments.
3. **HTML/CSS (RML/RCSS)** UI templates rendered by RmlUi.
4. **GLSL shaders** editable from the editor without recompiling the engine.

## Live Debug Execution Flow

During development, the editor and engine communicate in real time over OS pipes:

```mermaid
sequenceDiagram
    actor User
    participant Toolbar as React ToolBar
    participant IPC as Electron Main (EngineProcessManager)
    participant Engine as MonsterMakerEngine (C++)
    participant Term as DebugTerminal (React)

    User->>Toolbar: Click Run (Debug Mode)
    Toolbar->>IPC: config:runEngine(projectData, mapPath)
    IPC->>Engine: spawn binary + arguments
    Engine-->>IPC: stdout / stderr log chunks
    IPC-->>Term: engine-log event (ENG / WARN / ERR / LUA)
    User->>Toolbar: Click Pause
    Toolbar->>IPC: config:sendEngineCommand("PAUSE")
    IPC->>Engine: write "PAUSE" to stdin pipe
    Engine->>Engine: EngineCommandListener handles command
    Engine-->>IPC: process exit code
    IPC-->>Term: engine-exited event
```

## Build Pipeline (CMake + vcpkg)

- Dependencies are managed declaratively in `engine/vcpkg.json` (`glfw3`, `glew`, `glm`, `stb`, `freetype`, `nlohmann-json`, `lua`, `sol2`, `rmlui`, `zlib`).
- `SoLoud` and `GoogleTest` are fetched via CMake `FetchContent`.
- Static libstdc++/libgcc linking on Linux enables self-contained engine executables distributed alongside projects.
