# Globals & World

This page documents global functions, math value types, resource tags, and world/camera/border services exposed by `ScriptBindings.cpp`.

## Global Functions

| Signature | Return | Description |
|---|---|---|
| `getEntity(tag)` | `Entity \| nil` | Returns the first entity matching the given `EntityTag`, or `nil` if none exists. |
| `loadMap(path)` | `void` | Schedules a map transition. Resolves `Tags` keys automatically via `EditorConfig::getTag(path)`. |

```lua
local player = getEntity(EntityTag.PLAYER)
if player then
    print("Player ID:", player:getId())
end

loadMap(Tags.townMap)
```

## `Tags`

A read-only Lua table populated from `.engineConfig.json` mapping short tag aliases to project file paths.

```lua
local uiPath = Tags.menu
Audio:playMusic(Tags.overworldTheme, true)
loadMap(Tags.route1)
```

## Value Types

### `Position`
Constructors: `Position.new()` or `Position.new(x, y)`.

| Field | Type | Access |
|---|---|---|
| `x` | `number` | Read / Write |
| `y` | `number` | Read / Write |

### `vec2`
Constructors: `vec2.new()` or `vec2.new(x, y)`.

| Field | Type | Access |
|---|---|---|
| `x` | `number` | Read / Write |
| `y` | `number` | Read / Write |

## `World` (`EntityManager`)

Use colon syntax (`:`) for all methods on `World`.

| Method | Return | Description |
|---|---|---|
| `World:getEntitiesByTag(tag)` | `Entity[]` | Returns all entities matching an `EntityTag`. |
| `World:getEntitiesByLayer(layer)` | `Entity[]` | Returns all entities belonging to a `Layer`. |
| `World:createEntity(tag, layer)` | `Entity*` | Creates and registers a new entity in the current map. |
| `World:destroyEntity(entity)` | `void` | Destroys the entity (logs a warning if `nil`). |
| `World:registerCollider(entity)` | `void` | Registers the entity in the `O(1)` spatial hash collision service. |
| `World:getEntityInLineOfSight(entity, direction, maxRange?)` | `Entity \| nil` | Casts a line of sight from `entity` in `direction` up to `maxRange` tiles (default `10`). |

```lua
local target = World:getEntityInLineOfSight(entity, Direction.BOTTOM, 20)
if target and target:getTag() == EntityTag.PLAYER then
    print("Player spotted!")
end
```

## `MainCamera` (`Camera`)

Use colon syntax (`:`) for all methods on `MainCamera`.

| Method | Return | Description |
|---|---|---|
| `MainCamera:setPosition(x, y)` | `void` | Moves the camera center/origin to `(x, y)`. |
| `MainCamera:getPosition()` | `vec2` | Returns the current camera position. |
| `MainCamera:setZoom(zoom)` | `void` | Sets the orthographic camera zoom level. |
| `MainCamera:getZoom()` | `number` | Returns the current zoom level. |
| `MainCamera:getWidth()` | `number` | Returns the viewport width. |
| `MainCamera:getHeight()` | `number` | Returns the viewport height. |

## `Borders` (`BordersMapService`)

Use colon syntax (`:`) for all methods on `Borders`.

| Method | Return | Description |
|---|---|---|
| `Borders:isOutOfBounds(pos, offsetX, offsetY)` | `bool` | Returns `true` if `pos` plus `(offsetX, offsetY)` lies outside map bounds. |
| `Borders:clampCamera(pos, halfW, halfH)` | `Position` | Clamps a desired camera target position so the viewport never scrolls past map edges. |

```lua
local halfW = MainCamera:getWidth() / 2
local halfH = MainCamera:getHeight() / 2
local clamped = Borders:clampCamera(Position.new(pos.x, pos.y), halfW, halfH)
MainCamera:setPosition(clamped.x, clamped.y)
```

## `BlockEntityComponentByTag`

Static utility usertype for temporarily enabling or disabling a component type across a list of entities (e.g., freezing player movement while a menu or dialog is open).

| Method | Return | Description |
|---|---|---|
| `BlockEntityComponentByTag.block(entities, componentType)` | `bool` | Deactivates the specified `ComponentsType` on every entity in `entities`. |
| `BlockEntityComponentByTag.unblock(entities, componentType)` | `bool` | Reactivates the specified `ComponentsType` on every entity in `entities`. |

```lua
BlockEntityComponentByTag.block({ player }, ComponentsType.MOVEMENT)
-- ... open menu or dialog ...
BlockEntityComponentByTag.unblock({ player }, ComponentsType.MOVEMENT)
```
