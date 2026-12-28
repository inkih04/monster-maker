# Entity

`Entity` is the core ECS container passed to script lifecycle hooks (`onStart`, `onUpdate`, etc.) and returned by `getEntity()` and `World` queries.

Use colon syntax (`:`) for all methods.

## Identity & State

| Method | Return | Description |
|---|---|---|
| `entity:getId()` | `string` | Returns the unique entity identifier. |
| `entity:getTag()` | `EntityTag` | Returns the entity's semantic tag. |
| `entity:hasComponent(componentType)` | `bool` | Returns `true` if the entity owns the specified `ComponentsType`. |
| `entity:disable()` | `void` | Disables the entity in the world. |
| `entity:interact()` | `void` | Invokes `InteractionService::tryInteract()` from this entity. |

## Component Getters

All getters check existence and return `nil` (with a console warning) if the entity does not have the requested component.

| Method | Return |
|---|---|
| `entity:getPosition()` | `PositionComponent \| nil` |
| `entity:getMovement()` | `MovementComponent \| nil` |
| `entity:getRender()` | `RenderComponent \| nil` |
| `entity:getAnimation()` | `AnimationComponent \| nil` |
| `entity:getInteraction()` | `InteractionComponent \| nil` |
| `entity:getCollider()` | `CollisionComponent \| nil` |
| `entity:getPersistence()` | `PersistentComponent \| nil` |

## Component Adders

Every `add*` method attaches the newly created component to the entity and **consistently returns a pointer to it**.

| Method | Return | Description |
|---|---|---|
| `entity:addPosition(x, y)` | `PositionComponent` | Adds a position component initialized at `(x, y)`. |
| `entity:addRender(spriteSheetPath, x?, y?, w?, h?, width?, height?)` | `RenderComponent` | Adds a render component (resolves `Tags` automatically). Optional rect defaults to `-1`, size defaults to `32×32`. |
| `entity:addMovement()` | `MovementComponent` | Adds a coordinator movement component. |
| `entity:addInteraction()` | `InteractionComponent` | Adds an interaction component. |
| `entity:addAnimation()` | `AnimationComponent` | Adds an animation component. |
| `entity:addCollider(width, height, offsetX?, offsetY?, trigger?)` | `CollisionComponent` | Adds a collider/trigger box (`offsetX`/`offsetY` default `0`, `trigger` defaults `false`). |
| `entity:addPersistence(saveFlag)` | `PersistentComponent` | Adds persistence linked to a `Save` flag name. |

## Example: Spawning an Entity at Runtime

```lua
local npc = World:createEntity(EntityTag.NPC, Layer.ENTITIES)
local pos = npc:addPosition(128, 96)
pos.direction = Direction.BOTTOM

npc:addRender(Tags.npcSheet, 0, 0, 32, 32, 32, 32)
local col = npc:addCollider(24, 16, 4, 16, false)
World:registerCollider(npc)

print("Spawned collider trigger?", col:isTrigger())
```
