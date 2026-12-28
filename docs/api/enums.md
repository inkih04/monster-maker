# Enums & Keys

All enum tables and key constants are registered globally during `ScriptBindings::registerStatic()`.

## `EntityTag`

| Constant | Description |
|---|---|
| `EntityTag.PLAYER` | Player entity |
| `EntityTag.ENEMY` | Enemy entity |
| `EntityTag.NPC` | Non-player character |
| `EntityTag.ITEM` | Collectible or world item |
| `EntityTag.TILEMAP` | Visual tilemap entity |
| `EntityTag.TILEMAP_COLLIDER` | Static tilemap collision entity |
| `EntityTag.TRIGGER` | Non-blocking event trigger volume |
| `EntityTag.DOOR` | Door / transition entity |
| `EntityTag.SIGN` | Readable sign entity |
| `EntityTag.PARTICLE` | Visual particle effect |
| `EntityTag.PROJECTILE` | Projectile entity |
| `EntityTag.SPAWN_POINT` | Generic spawn marker |
| `EntityTag.PLAYER_SPAWN_POINT` | Player spawn marker |
| `EntityTag.UNKNOWN` | Default / untagged entity |

## `Layer` (`EntityLayer`)

Ordered rendering layers used by `ExplorationState` and `World:getEntitiesByLayer()`:

| Constant |
|---|
| `Layer.GROUND` |
| `Layer.DECORATION` |
| `Layer.ENTITIES` |
| `Layer.SHADOWS` |
| `Layer.FOREGROUND` |
| `Layer.EFFECTS_HIGH` |
| `Layer.UI_MENU` |
| `Layer.UNKNOWN` |

## `Direction`

| Constant |
|---|
| `Direction.TOP` |
| `Direction.BOTTOM` |
| `Direction.LEFT` |
| `Direction.RIGHT` |
| `Direction.UNKNOWN` |

## `ComponentsType`

Used with `entity:hasComponent()` and `BlockEntityComponentByTag`:

| Constant |
|---|
| `ComponentsType.POSITION` |
| `ComponentsType.RENDER` |
| `ComponentsType.COLLIDER` |
| `ComponentsType.ANIMATION` |
| `ComponentsType.MOVEMENT` |
| `ComponentsType.SCRIPT` |
| `ComponentsType.INTERACTION` |
| `ComponentsType.PERSISTENCE` |

## `Keys`

Mapped to GLFW key codes for `Input:isKeyDown()`, `Input:isKeyPressed()`, `Input:getAxis2D()`, and `Dialog.updateNavigation()`.

- **Letters**: `Keys.A` through `Keys.Z`
- **Arrow keys**: `Keys.UP`, `Keys.DOWN`, `Keys.LEFT`, `Keys.RIGHT`
