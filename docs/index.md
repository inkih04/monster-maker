---
layout: home

hero:
  name: MonsterMaker
  text: 2D RPG Editor & Native C++ Engine
  tagline: A decoupled game creation platform pairing an Electron + React visual editor with a high-performance C++17 / OpenGL 3.3 engine, Lua scripting, and RmlUi dynamic data binding.
  actions:
    - theme: brand
      text: Get Started
      link: /guide/getting-started
    - theme: alt
      text: Architecture
      link: /architecture/overview
    - theme: alt
      text: Lua API Reference
      link: /api/globals-and-world

features:
  - title: Decoupled Hybrid Architecture
    details: Visual editor (Electron, React 18, TypeScript, Zustand) communicates with a standalone C++ engine through modular JSON files, Lua scripts, and live IPC pipes.
  - title: Native C++17 & OpenGL 3.3 Engine
    details: Built around an ECS core, stack-based State Machine, O(1) spatial hash collisions on an 8px grid, shared unit-quad batching, and pixel-art snapping.
  - title: Standardized Lua Scripting API
    details: Sol2-powered scripting with isolated environments per file, per-entity props, lifecycle hooks, and a clean, consistent API synchronized with Monaco autocomplete.
  - title: Dynamic Lua ↔ RmlUi Data Binding
    details: Author in-game menus and dialogs in HTML/CSS using {{ variable }} and data-for directives backed by a typed C++ cache for reactive updates without recompiling.
  - title: Dual Packaging Modes
    details: Distribute a lightweight Standard Creator build with a precompiled engine, or an Expert / SDK build that bundles the C++ source and unlocks in-editor compilation.
  - title: Full QA Pipeline
    details: Covered by Vitest (renderer + Electron backend), isolated Playwright E2E flows, GoogleTest / CTest unit tests in C++, and GitHub Actions CI with vcpkg caching.
---

## Visual Showcase

### Map Editor & Workspace
Visual multi-layer tilemap workspace with entity inspection, undo/redo, and asset management.

![MonsterMaker Map Editor](/img/MonsterMaker.png)

### Debug Mode & Live Engine Terminal
Run the compiled C++ engine directly from the editor with collision overlays and real-time stdout/stderr log streaming.

![MonsterMaker Debug Terminal](/img/Engine.png)

### In-Game UI, Dialogs & Localization
Integrated tools for HTML/CSS RmlUi interfaces, branching dialog chains, and multi-language localization tables.

![UI Manager](/img/UI.png)
![Dialog Editor](/img/Dialog.png)
![Localization Editor](/img/Locales.png)
