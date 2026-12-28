# Memory, Audio & Input

All services on this page are bound usertype singletons — use **colon syntax (`:`)**.

## `Data` (`DataManager` — Read-Only)

Stores immutable game definitions (stats, items, base tables) loaded from project JSON files.

| Method | Return | Description |
|---|---|---|
| `Data:load(category, filepath)` | `bool` | Loads JSON data from `filepath` under `category`. |
| `Data:get(category)` | `value` | Retrieves loaded data for `category`. |
| `Data:has(category)` | `bool` | Returns `true` if `category` is loaded. |

## `Session` (`SessionManager` — Volatile)

Stores temporary in-memory key-value flags cleared when the game closes.

| Method | Return | Description |
|---|---|---|
| `Session:set(key, value)` | `void` | Stores a value in volatile session memory. |
| `Session:get(key)` | `value` | Reads a value by key. |
| `Session:has(key)` | `bool` | Returns `true` if `key` exists. |
| `Session:remove(key)` | `void` | Deletes a single key. |
| `Session:clear()` | `void` | Clears all volatile session data. |

## `Save` (`SaveManager` — Persistent JSON)

Stores persistent game state serialized to disk with `Save:commit()`.

| Method | Return | Description |
|---|---|---|
| `Save:set(key, value)` | `void` | Stores a value in save memory. |
| `Save:get(key)` | `value` | Reads a saved value by key. |
| `Save:has(key)` | `bool` | Returns `true` if `key` exists. |
| `Save:remove(key)` | `void` | Removes `key` from save memory. |
| `Save:clear()` | `void` | Clears all in-memory save keys. |
| `Save:setTrue(key)` | `void` | Convenience helper equivalent to `Save:set(key, true)`. |
| `Save:setFalse(key)` | `void` | Convenience helper equivalent to `Save:set(key, false)`. |
| `Save:load(filepath)` | `bool` | Loads save data from disk. |
| `Save:commit(filepath)` | `bool` | Serializes current save state to disk. |

## `Audio` (`AudioService`)

Powered by **SoLoud** with separate music and SFX buses. Both `playMusic` and `playSound` resolve `Tags` keys automatically.

| Method | Return | Description |
|---|---|---|
| `Audio:playMusic(path, loop?)` | `void` | Streams background music (`loop` defaults to `true`). |
| `Audio:playSound(path)` | `void` | Plays a one-shot sound effect. |
| `Audio:stopMusic()` | `void` | Stops the active music stream. |
| `Audio:pauseMusic(paused)` | `void` | Pauses (`true`) or resumes (`false`) background music. |
| `Audio:setMasterVolume(volume)` | `void` | Sets global output volume (`0.0` – `1.0`). |
| `Audio:setMusicVolume(volume)` | `void` | Sets music bus volume (`0.0` – `1.0`). |
| `Audio:setSfxVolume(volume)` | `void` | Sets sound-effects bus volume (`0.0` – `1.0`). |

## `Config` (`EditorConfig`)

| Method | Return | Description |
|---|---|---|
| `Config:setLetterboxing(enabled)` | `void` | Enables or disables viewport letterboxing. |
| `Config:getLetterboxing()` | `bool` | Returns whether letterboxing is active. |
| `Config:getGameName()` | `string` | Returns the configured game title. |
| `Config:getGameVersion()` | `string` | Returns the configured game version string. |

## `Input` (`InputManager`)

| Method | Return | Description |
|---|---|---|
| `Input:isKeyDown(key)` | `bool` | Returns `true` while `key` (from `Keys`) is held down. |
| `Input:isKeyPressed(key)` | `bool` | Returns `true` only on the rising-edge frame when `key` is pressed. |
| `Input:getAxis2D(up, down, left, right, normalize?)` | `vec2` | Returns a 2D movement vector built from four key constants. |

```lua
local dir = Input:getAxis2D(Keys.W, Keys.S, Keys.A, Keys.D, false)
if Input:isKeyPressed(Keys.Z) then
    entity:interact()
end
```
