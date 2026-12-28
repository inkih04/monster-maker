# Components

Every ECS component exposed to Lua inherits from `Component` and shares the same active-state API.

## Common Methods (All Components)

| Method | Return | Description |
|---|---|---|
| `comp:isActive()` | `bool` | Returns whether the component is currently enabled. |
| `comp:setActive(active)` | `void` | Enables or disables the component. |

---

## `PositionComponent`

| Member | Type / Return | Description |
|---|---|---|
| `pos.x` | `number` (read-only property) | Current X coordinate in world pixels. |
| `pos.y` | `number` (read-only property) | Current Y coordinate in world pixels. |
| `pos.direction` | `Direction` (read/write property) | Facing direction (`TOP`, `BOTTOM`, `LEFT`, `RIGHT`, `UNKNOWN`). |
| `pos:getPosition()` | `Position` | Returns a `Position` value object `(x, y)`. |
| `pos:setPosition(x, y)` | `void` | Sets coordinates directly from two numbers. |
| `pos:setPosition(position)` | `void` | Sets coordinates directly from a `Position` object. |

```lua
local pos = entity:getPosition()
if pos then
    pos.direction = Direction.LEFT
    pos:setPosition(pos.x + 16, pos.y)
end
```

---

## `MovementComponent`

Acts as the coordinator between collision detection, Lua callbacks, position updates, spatial hash updates, and default animations.

| Method | Return | Description |
|---|---|---|
| `move:move(position)` | `bool` | Attempts to move to `Position.new(x, y)`. Returns `true` if movement succeeded, `false` if blocked by a solid collider. |

```lua
local move = entity:getMovement()
local pos = entity:getPosition()
if move and pos then
    local moved = move:move(Position.new(pos.x + 2, pos.y))
end
```

---

## `RenderComponent`

Controls whether an entity's sprite/tile is drawn.

| Method | Return | Description |
|---|---|---|
| `render:isActive()` | `bool` | Returns visibility/active state. |
| `render:setActive(active)` | `void` | Toggles rendering on or off. |

---

## `CollisionComponent`

Defines the physical bounding box or trigger volume of an entity.

| Method | Return | Description |
|---|---|---|
| `collider:getWidth()` | `int` | Width of the collision box in pixels. |
| `collider:getHeight()` | `int` | Height of the collision box in pixels. |
| `collider:getOffsetX()` | `int` | Horizontal offset from entity origin. |
| `collider:getOffsetY()` | `int` | Vertical offset from entity origin. |
| `collider:isTrigger()` | `bool` | Returns `true` for non-blocking event trigger volumes. |
| `collider:isActive()` | `bool` | Inherited active state check. |
| `collider:setActive(active)` | `void` | Inherited active state setter. |

---

## `AnimationComponent`

Manages named animation sets and frame playback.

| Method | Return | Description |
|---|---|---|
| `anim:setActiveSet(setName)` | `void` | Switches the active animation set. |
| `anim:getActiveSet()` | `string` | Returns the name of the active animation set. |
| `anim:play(name, forceRestart?)` | `void` | Plays the named animation (`forceRestart` defaults to `false`). |
| `anim:pause()` | `void` | Pauses playback on the current frame. |
| `anim:resume()` | `void` | Resumes paused playback. |
| `anim:stop()` | `void` | Stops playback. |
| `anim:isPlaying()` | `bool` | Returns `true` if an animation is currently playing. |
| `anim:getCurrentAnimation()` | `string` | Returns the name of the currently active animation. |

```lua
local anim = entity:getAnimation()
if anim then
    anim:setActiveSet("default")
    anim:play("standdown", true)
end
```

---

## `InteractionComponent`

Marks an entity as interactable via `entity:interact()`.

| Method | Return | Description |
|---|---|---|
| `interact:isActive()` | `bool` | Inherited active state check. |
| `interact:setActive(active)` | `void` | Inherited active state setter. |

---

## `PersistentComponent`

Associates an entity with a persistent save flag managed by `SaveManager`.

| Method | Return | Description |
|---|---|---|
| `persist:getSaveFlag()` | `string` | Returns the save flag key linked to this entity. |
| `persist:isActive()` | `bool` | Inherited active state check. |
| `persist:setActive(active)` | `void` | Inherited active state setter. |

```lua
function onInteract(self, other)
    local persist = self:getPersistence()
    if persist then
        Save:setTrue(persist:getSaveFlag())
        Save:commit("resources/saves/save_test.data")
    end
    self:disable()
end
```
