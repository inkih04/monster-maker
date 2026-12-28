# Engine UML Diagrams

These Mermaid UML diagrams are derived from `engine/uml.md` and the system design chapter of the MonsterMaker Bachelor's Thesis, updated to reflect the current C++17 codebase.

## Core Engine Class Diagram

```mermaid
classDiagram
    Application "1" *-- "1" Engine
    Application "1" *-- "1" StateManager
    StateManager "1" *-- "*" State
    State <|-- ExplorationState
    State "1" *-- "1" EntityManager
    EntityManager "1" *-- "*" Entity
    Entity "1" *-- "*" Component
    State ..> EntityLoader
    Application ..> ScriptEngine
    ScriptEngine ..> ScriptBindings
    Application ..> AudioService
    Engine ..> InputManager
    AudioService ..> ResourceManager

    class Application {
        -unique_ptr~Engine~ m_engine
        -StateManager m_stateManager
        +run() void
        +update(int deltaTime) void
        +render() void
    }

    class Engine {
        -GLFWwindow* m_window
        -float m_dpiScale
        -int m_width
        -int m_height
        -unique_ptr~Camera~ m_camera
        -string m_title
        -initGLFW() void
        -initGLEW() void
        -setUpShaders() void
        -setUpCamera(int width, int height) void
        +startLoop(updateFn, renderFn) void
    }

    class StateManager {
        -stack~unique_ptr~State~~ m_states
        +pushState(unique_ptr~State~ state) void
        +popState() void
        +updateCurrentState(int deltaTime) void
        +renderCurrentState() void
    }

    class State {
        <<abstract>>
        -StateManager* m_stateManager
        -unique_ptr~EntityManager~ m_entityManager
        -setEntityManager() void
        -applyScriptContext() void
        +onEnter() void
        +update(int deltaTime) void
        +render() void
    }

    class ExplorationState {
        -bool debugMode
        -bool showCollisionDebug
        -changeMap(string mapPath) void
        -renderGround() void
        -renderDecoration() void
        -renderEntities() void
        -renderShadows() void
        -renderForeground() void
    }

    class EntityManager {
        -vector~unique_ptr~Entity~~ m_entities
        -unordered_map~EntityTag, vector~Entity*~~ m_entitiesByTag
        -unordered_map~EntityLayer, vector~Entity*~~ m_entitiesByLayer
        -vector~Entity*~ m_rawCollisionEntities
        +createEntity(tag, layer, id) Entity*
        +destroyEntity(Entity* entity) void
        +extractEntity(tag, layer) unique_ptr~Entity~
        +adoptEntity(entity, tag, layer) Entity*
        +registerCollisionEntity(Entity* entity) void
        +renderEntities() void
    }

    class Entity {
        -unordered_map~ComponentsType, unique_ptr~Component~~ components
        -string m_id
        -EntityTag m_tag
        -CollisionService* m_collisionService
        +addTag(EntityTag tag) void
        +hasComponent(ComponentsType type) bool
        +update(int deltaTime) void
        +render() void
    }

    class Component {
        <<abstract>>
        -Entity* m_entity
        -bool m_isActive
        +update(int deltaTime) void
        +render() void
        +isActive() bool
        +setIsActive(bool active) void
    }

    class EntityLoader {
        <<static>>
        +loadEntitiesFromFile(filePath, entityManager) void
        -parseEntity(entityJson, entityManager) void
        -createScriptComponent(data) unique_ptr~Component~
        -jsonToSolTable(obj) sol::table
    }

    class ResourceManager {
        <<static>>
        -unordered_map~string, unique_ptr~Texture~~ m_textures
        -unordered_map~ShaderPath, unique_ptr~Shader~~ m_shaders
        -unordered_map~string, unique_ptr~Wav~~ m_sounds
        +loadTexture(string path) Texture*
        +loadShader(vertPath, fragPath) Shader*
        +loadSound(string path) Wav*
    }

    class ScriptEngine {
        <<singleton>>
        -sol::state m_lua
        -sol::environment m_mapEnv
        +getInstance() ScriptEngine&
        +init() void
        +setupBindingsStatic(session, save, data) void
        +setupBindingsDynamic(camera, em) void
        +runScript(string filePath) bool
    }

    class ScriptBindings {
        <<static>>
        +registerStatic(lua, session, save, data) void
        +registerConfigTags(lua) void
        +registerDynamic(lua, camera, em) void
    }

    class AudioService {
        <<singleton>>
        -SoLoud::Soloud m_soloud
        -SoLoud::Bus m_musicBus
        -SoLoud::Bus m_sfxBus
        -SoLoud::WavStream m_musicStream
        +getInstance() AudioService&
        +playMusic(path, loop) void
        +playSound(path) void
        +stopMusic() void
        +pauseMusic(bool paused) void
    }

    class InputManager {
        <<singleton>>
        +getInstance() InputManager&
        +isKeyDown(int key) bool
        +isKeyPressed(int key) bool
        +isKeyReleased(int key) bool
        +getAxis2D(up, down, left, right, norm) glm::vec2
    }
```

## ECS & Components Hierarchy

```mermaid
classDiagram
    Component <|-- PositionComponent
    Component <|-- MovementComponent
    Component <|-- RenderComponent
    Component <|-- CollisionComponent
    Component <|-- AnimationComponent
    Component <|-- InteractionComponent
    Component <|-- PersistentComponent
    Component <|-- ScriptComponent
    MovementComponent ..> PositionComponent : updates
    MovementComponent ..> AnimationComponent : syncs default anims
    MovementComponent ..> CollisionComponent : checks triggers
    MovementComponent ..> ScriptComponent : dispatches hooks

    class Component {
        <<abstract>>
        #Entity* m_entity
        #bool m_isActive
        +update(int deltaTime) void
        +render() void
    }

    class PositionComponent {
        -float m_x
        -float m_y
        -Direction m_direction
        +getPosition() Position
        +setPosition(x, y) void
        +getDirection() Direction
        +setDirection(dir) void
    }

    class MovementComponent {
        +move(Position pos) bool
        +updateAnimation(pos, oldPos) void
        +handleCollision(pos, service, collider, canMove) void
    }

    class RenderComponent {
        -string m_spriteSheetPath
        -SpriteRect m_rect
        -int m_shaderMode
    }

    class CollisionComponent {
        -int m_width
        -int m_height
        -int m_offsetX
        -int m_offsetY
        -bool isTrigger
        +getWidth() int
        +getHeight() int
        +getIsTrigger() bool
    }

    class AnimationComponent {
        +setActiveSet(string name) void
        +getActiveSet() string
        +play(name, forceRestart) void
        +pause() void
        +resume() void
        +stop() void
    }

    class InteractionComponent {
        +tryInteract() void
    }

    class PersistentComponent {
        -string m_saveFlag
        +get_save_flag() string
    }

    class ScriptComponent {
        -sol::environment m_env
        -sol::table m_props
        +executeOnStart() void
        +executeOnUpdate(int deltaTime) void
        +executeOnCollision(Entity* other) void
        +executeOnTriggerEnter(Entity* other) void
        +executeOnInteract(Entity* other) void
    }
```

## Three-Layer Memory Architecture

MonsterMaker splits runtime data into three distinct managers exposed to Lua (`Data`, `Session`, `Save`):

```mermaid
flowchart LR
    subgraph Memory["Engine Memory Layers"]
        Data["DataManager (Read-Only / Immutable)\nStatic definitions, item stats, base data"]
        Session["SessionManager (Volatile / In-RAM)\nTemporary flags cleared on exit"]
        Save["SaveManager (Persistent / JSON)\nPlayer progress serialized via commit()"]
    end

    DiskIn["Project JSON Files"] -->|"Data:load"| Data
    Lua["Lua Scripts"] -->|"Data:get / has"| Data
    Lua <-->|"Session:get / set / has"| Session
    Lua <-->|"Save:get / set / setTrue / setFalse"| Save
    Save <-->|"Save:load / commit"| DiskSave["Save File (.json / .data)"]
```

## RmlUi Subsystem UML

```mermaid
classDiagram
    UiManager "1" *-- "*" UiDocument
    UiManager ..> RmlRenderInterface
    UiManager ..> RmlSystemInterface
    UiManager ..> RmlFileInterface
    UiManager ..> UiDocumentLoader

    class UiManager {
        <<singleton>>
        +getInstance() UiManager&
        +openDocument(id, path, luaData) UiDocument*
        +closeDocument(id) void
        +isOpen(id) bool
        +getDocument(id) UiDocument*
    }

    class UiDocument {
        -unordered_map m_modelStrings
        -unordered_map m_modelInts
        +isOpen() bool
        +close() void
        +updateModel(sol::table data) void
    }

    class RmlRenderInterface {
        +RenderGeometry() void
        +LoadTexture() bool
    }

    class RmlSystemInterface {
        +GetElapsedTime() double
        +LogMessage() bool
    }

    class RmlFileInterface {
        +Open(path) FileHandle
        +Read() size_t
    }
```
