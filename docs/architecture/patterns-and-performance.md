# Design Patterns & Performance

This page summarizes the key software engineering patterns and low-level optimizations documented in the MonsterMaker Bachelor's Thesis.

## Design Patterns

| Pattern | Where it is used | Why it was chosen |
|---|---|---|
| **ECS (Entity-Component-System)** | `Entity`, `Component`, `EntityManager` | Composition over inheritance makes the engine content-agnostic: new gameplay behaviors emerge from combining components loaded from JSON rather than hardcoding `Player`/`Enemy` class hierarchies. |
| **State Machine (Stack)** | `StateManager`, `State`, `ExplorationState` | Each game mode owns its own `EntityManager`. Pushing a future `CombatState` on top of `ExplorationState` preserves the exact world state underneath and restores it instantaneously on pop. |
| **Singleton** | `DataManager`, `SessionManager`, `SaveManager`, `InputManager`, `AudioService`, `UiManager`, `ScriptEngine` | Pragmatic trade-off to avoid excessive reference *prop drilling* across deeply nested ECS components and Lua bindings while keeping a single source of truth for global hardware/memory subsystems. |
| **Facade** | `Application`, `Engine`, `Renderer` | Hides low-level GLFW, GLEW, OpenGL, and windowing boilerplate behind clean high-level APIs (`startLoop()`, `drawSprite()`). Replacing GLFW with SDL only touches the facade internals. |
| **Bridge / HAL** | `/graphics` (`Renderer`, `Camera`, `Shader`, `Texture`) | Isolates all raw OpenGL calls from gameplay and scripting modules so alternative backends (e.g., OpenGL ES / Vulkan for Android) can be swapped via CMake in the future. |
| **Observer** | `EngineCommandListener` | Listens asynchronously to external pipe commands sent by the Electron editor (`PAUSE`, `RESUME`) without coupling the engine core to the editor UI. |

::: note Design Status of `CombatState`
The `StateManager` stack was intentionally designed for pushing/popping a `CombatState` over `ExplorationState`. While full combat rules were scoped out of the MVP, the stack architecture supports adding it later with zero changes to the engine core.
:::

## Performance Optimizations

### 1. `O(1)` Spatial Hash Collision Service
Instead of iterating through every solid entity in the map (`O(n)`) or running continuous floating-point sweeps each frame, `CollisionService` maps solid entities onto discrete grid cells stored in a hash map:

- Logical grid cell size: **`8 px`** (`GameConfig::GridSize`), completely independent of visual tile size (`16×16`, `32×32`, etc.).
- Enables **sub-tile hitboxes** (e.g., colliding only with a tree trunk or cliff edge).
- `forEachGridCell` transforms bounding boxes into integer grid keys inside `std::unordered_map<Position, Entity*>`.
- Lookups via `getEntityAtArea()` run in **`O(1)` constant time**, making collision cost independent of total entity count on the map.

### 2. Coordinator `MovementComponent`
Calling `moveComp:move(pos)` from Lua runs a unified 4-stage pipeline:
1. **Collision & Trigger check** against the `O(1)` `CollisionService`. Solid obstacles cancel translation.
2. **Automatic Lua event dispatch** (`onCollision` for solids, `onTriggerEnter` for triggers).
3. **Spatial state & hash update** (`PositionComponent` direction/coordinates + `updatePositionCollisionCache()`).
4. **Visual animation sync** using the `default` animation set (walk or idle stand pose matching facing direction).

For custom cinematics, teleports, or cutscenes, Lua scripts can still bypass `move()` and drive `PositionComponent:setPosition()` and `AnimationComponent:play()` directly.

### 3. `ResourceManager` Shared Cache (`O(1)`)
- Indexes textures, GLSL shaders, and SoLoud `Wav` sounds by file path in `std::unordered_map`.
- **Lazy loading**: disk I/O and GPU uploads happen only on the first request.
- **Exclusive ownership**: resources are stored in `std::unique_ptr` inside `ResourceManager`; components only borrow non-owning raw pointers, eliminating duplicate VRAM copies and accidental double-frees.

### 4. Map-Scoped Entity Lifetime & Persistence
On map transitions inside `ExplorationState`, `EntityManager` flushes the previous map's entities to keep RAM usage flat regardless of game size. Entities marked with `PersistentComponent` (such as the player) are extracted and adopted into the new map context without losing state.

## OpenGL 3.3 Core Pixel-Art Pipeline

| Technique | Problem Solved |
|---|---|
| **Shared Unit Quad (single VAO/VBO)** | All sprites draw by transforming one static `[0,1]` quad (interleaved `vec2 pos` + `vec2 uv`, stride `4 * sizeof(float)`), minimizing VAO/buffer state switches. |
| **`std::floor` coordinate snapping** | Both `Camera::updateViewMatrix()` and `Renderer::drawSprite()` truncate positions to integer pixels to eliminate **sub-pixel shimmering** in pixel art. |
| **`GL_NEAREST` filtering** | Prevents blurry bilinear interpolation so retro pixel edges stay crisp at any zoom level. |
| **`GL_CLAMP_TO_EDGE` wrapping** | Prevents texture **color bleeding** along tile borders when sampling atlases. |
| **Normalized `vec4 uvRect` atlas slicing** | Converts pixel rectangles `(x, y, w, h)` to `[u_min, v_min, u_size, v_size]` directly on the GPU for sprite sheets and tilesets. |
| **Uniform location cache (`m_uniformCache`)** | Caches `glGetUniformLocation` results inside `Shader` to avoid driver overhead every frame. |
| **Extensible `u_mode` shaders** | Allows live shader effects edited in the editor (`0` = standard sprite, `1` = animated water distortion & caustics) without recompiling C++. |

### Model Matrix Order
```text
M_model = T_pos * T_center * R_z * T_-center * S_scale
```
Translating by `0.5 * size` before rotating ensures sprites rotate around their geometric center instead of their top-left corner.

### Camera Projection
`Camera` uses an orthographic projection `glm::ortho(0, width, height, 0, -1, 1)` placing `(0, 0)` at the **top-left corner** with `+Y` pointing downward, matching 2D screen and tilemap coordinates.
