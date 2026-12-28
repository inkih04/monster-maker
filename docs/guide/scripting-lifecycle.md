# Lua Scripting & Lifecycle

MonsterMaker embeds **Lua** via **Sol2** (C++17) so designers can script movement, interactions, branching dialogs, menus, audio, persistence, and map transitions without recompiling the C++ engine.

## How `ScriptEngine` Works

`ScriptEngine` is a singleton managing the Lua state (`sol::state`) with four core mechanisms:

1. **Sandboxed standard libraries**: opens `base`, `package`, `math`, and `table` (no unrestricted OS/IO libraries by default).
2. **Bootstrap via `Core.lua`**: during `ScriptEngine::init()`, the engine executes `resources/scripts/Core.lua`, which sets up shared utilities (such as menu toggling, navigation helpers, and camera centering) before maps or entities load.
3. **Isolated environments (`sol::environment`)**: each map script and entity script runs inside its own environment inheriting from globals, preventing variable collisions between scripts.
4. **Per-entity `props` table**: every `ScriptComponent` stores a local `sol::table m_props` injected from the editor's JSON config and passed into every lifecycle hook.

## Lifecycle Hooks

Any script attached to an entity via `ScriptComponent` may implement any subset of the following optional callbacks:

| Hook | Signature | When it runs |
|---|---|---|
| `onStart` | `function onStart(self, props)` | Once on the first update frame while the component is active. Ideal for initializing local state or starting animations. |
| `onUpdate` | `function onUpdate(self, deltaTime, props)` | Every frame while active. `deltaTime` is the elapsed time in milliseconds. |
| `onDestroy` | `function onDestroy(self, props)` | Automatically when the entity is destroyed or the component is removed. |
| `onCollision` | `function onCollision(self, other, props)` | When the entity's solid collider impacts another solid entity (`other`). |
| `onTriggerEnter` | `function onTriggerEnter(self, other, props)` | When entering or intersecting a collider marked as a trigger (`isTrigger == true`). |
| `onInteract` | `function onInteract(self, other, props)` | When another entity (typically the player `other`) triggers interaction on `self`. |

## Example: Player Movement & Menu Toggle

Adapted from `default/scripts/move.lua` using the standardized API:

```lua
local speed = 2
local isMenuOpen = false
local menuIndex = 0
local menuOptions = { "Dex", "Team", Lang.get("inventory"), "Save", "Options", "Exit" }

function onUpdate(entity)
    local posComp = entity:getPosition()
    local moveComp = entity:getMovement()
    if not posComp or not moveComp then return end

    if Input:isKeyPressed(Keys.C) then
        isMenuOpen, menuIndex = Core.toggleMenu(entity, "pokemon_menu", Tags.menu, menuOptions)
    end

    if isMenuOpen then
        menuIndex = Core.handleMenuNavigation("pokemon_menu", menuIndex, #menuOptions)
        if Input:isKeyPressed(Keys.Z) then
            local choice = menuOptions[menuIndex + 1]
            if choice == "Save" then
                Save:set("player_x", posComp.x)
                Save:set("player_y", posComp.y)
                Save:commit("save_test.json")
            elseif choice == "Exit" then
                isMenuOpen, menuIndex = Core.toggleMenu(entity, "pokemon_menu")
            end
        end
        return
    end

    local dir = Input:getAxis2D(Keys.W, Keys.S, Keys.A, Keys.D, false)
    local hasMoved = moveComp:move(Position.new(posComp.x + dir.x * speed, posComp.y + dir.y * speed))

    if Input:isKeyPressed(Keys.Z) then
        entity:interact()
    end

    if hasMoved then
        Core.centerCameraOn(entity)
    end
end
```

## Example: Starting an Animation with `props`

From `default/scripts/Animation.lua`:

```lua
function onStart(self, props)
    local anim = self:getAnimation()
    if anim then
        anim:play(props.animation, true)
    end
end
```

## Example: Door / Teleport Trigger

```lua
function onInteract(self, other)
    if other:getTag() == EntityTag.PLAYER then
        Audio:playSound(Tags.doorSound)
        loadMap(Tags.nextMap)
    end
end
```

::: info API Naming Rules
All public bindings follow a single consistent convention:
- **PascalCase** for globals, modules, and enums (`Tags`, `World`, `UI`, `EntityTag`, `ComponentsType`).
- **camelCase** for functions and methods (`getEntity`, `loadMap`, `entity:getPosition()`).
- **No abbreviations** on public methods (`getPosition`, `getMovement`, `getAnimation`, `getInteraction`).
- **`is*()` / `setActive(bool)`** for boolean state checks and toggles.
:::
