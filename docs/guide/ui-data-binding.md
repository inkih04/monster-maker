# UI & Lua Data Binding

Instead of building a proprietary immediate-mode UI toolkit from scratch, MonsterMaker integrates **RmlUi** so game interfaces (menus, HUDs, inventories, and dialog boxes) are authored using familiar **HTML (RML)** and **CSS (RCSS)** syntax.

## Engine Integration Interfaces

Because RmlUi is platform- and renderer-agnostic, MonsterMaker injects three custom bridge implementations managed by `UiManager`:

| Interface | Responsibility |
|---|---|
| `RmlRenderInterface` | Translates RmlUi geometry, textures, and scissor states into OpenGL 3.3 draw calls using dedicated VBOs and UI shaders. |
| `RmlSystemInterface` | Bridges elapsed time, animation synchronization, and redirects RmlUi warnings/errors to the editor's Debug Terminal. |
| `RmlFileInterface` | Routes `.rml` and `.rcss` asset loading through the engine's resource system so paths stay consistent with project files. |

## Universal Dynamic Lua ↔ RmlUi Data Binding

Native RmlUi data binding requires declaring every C++ variable statically and keeping raw pointers alive manually. MonsterMaker adds a dynamic abstraction layer inside `UiDocument` so Lua scripts can drive reactive UIs directly:

1. **Dynamic Table Inspection**: `UiManager` iterates over any `sol::table` passed from Lua at runtime — no C++ recompilation is needed to add new variables.
2. **Typed Persistent Cache**: Because RmlUi holds persistent pointers to bound values, `UiDocument` stores Lua values inside typed C++ maps (`m_modelStrings`, `m_modelInts`, etc.) and hands RmlUi safe references, eliminating dangling pointers and segmentation faults.
3. **Transparent Reactivity**: Calling `doc:update(table)` updates the C++ cache in place and notifies RmlUi's dirty-variable system automatically.
4. **Automatic Collection Support**: Lua array tables are detected automatically and registered as iterable containers for `data-for` templates.

```mermaid
flowchart LR
    Lua["Lua Script (sol::table)"] -->|"UI:open / doc:update"| Doc["UiDocument (Typed C++ Cache)"]
    Doc -->|"Stable Pointers + DirtyVariable"| Model["RmlUi Data Model ({{ var }} / data-for)"]
    Model --> DOM["RmlUi DOM & Layout"]
    DOM --> Render["RmlRenderInterface (OpenGL 3.3)"]
```

## Example: Menu Interface

### Opening and Updating from Lua
```lua
local options = { "Dex", "Team", "Bag", "Save", "Exit" }

-- Open with initial data table
local doc = UI:open("pokemon_menu", Tags.menu, {
    menu_options = options,
    menu_index = 0
})

-- Later, update reactive state
if doc then
    doc:update({ menu_index = 1 })
end

-- Check or close
if UI:isOpen("pokemon_menu") then
    UI:close("pokemon_menu")
end
```

### Binding in RML Template
```html
<rml>
  <body data-model="pokemon_menu">
    <div class="menu-box">
      <div class="menu-item"
           data-for="opt, i : menu_options"
           data-class-selected="i == menu_index">
        {{ opt }}
      </div>
    </div>
  </body>
</rml>
```
