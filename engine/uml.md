```mermaid
classDiagram

    Application "1"-- "1" Engine

    Application "1"--"1" StateManager
    StateManager "1"--"*" State

    State <|-- ExplorationState
 

    
    EntityManager "1"-- * State
    EntityManager "*"--"*" Entity
    Entity "*"--"*" Component

    State -- EntityLoader
    



    class ResourceManager {
        <<static>>
        -unordered_map~string, unique_ptr~Texture~~ m_textures
        -unordered_map~ShaderPath, unique_ptr~Shader~~ m_shaders
        -unordered_map~string, unique_ptr~Wav~~ m_sounds
        +loadTexture(string path) Texture*
        +loadShader(string vertexShaderPath, string fragmentShaderPath) Shader*
        +loadSound(string path) Wav*
    }

    class EntityLoader {
        <<static>>
        +loadEntitiesFromFile(string filePath, EntityManager& entityManager) void
        -parseEntity(json entityJson, EntityManager& entityManager) void
        -createScriptComponent(json data) unique_ptr~Component~
        -jsonToSolTable(json obj) sol::table
    }


    class Component {
        <<abstract>>
        -Entity* m_entity
        -bool m_isActive
        +update(int deltaTime) void
        +render() void
    }

    class EntityManager {
        -vector~unique_ptr~Entity~~ m_entities
        -unordered_map~EntityTag, vector~Entity*~~ m_entitiesByTag
        -unordered_map~EntityLayer, vector~Entity*~~ m_entitiesByLayer
        -vector~Entity*~ m_rawCollisionEntities
        -bool isCacheStarted
        -bool isBordersMapStarted
        +renderEntities() void
        +extractEntity(EntityTag tag, EntityLayer layer) unique_ptr~Entity~
        +adoptEntity(unique_ptr~Entity~ entity, EntityTag tag, EntityLayer layer) Entity*
        +registerCollisionEntity(Entity* entity) void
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

    class StateManager {
        -stack~unique_ptr~State~~ m_states
        +renderCurrentState() void
        +updateCurrentState(int deltaTime) void
        +pushState(unique_ptr~State~ state) void
        +popState() void
    }

    class State {
        <<abstract>>
        -StateManager* m_stateManager
        -unique_ptr~EntityManager~ m_entityManager
        -setEntityManager() void
        -applyScriptContext() void
        +render() void
        +update(int deltaTime) void
        +onEnter() void
    }

    class ExplorationState {
        -bool debugMode
        -bool showCollisionDebug
        -bool m_cKeyWasDown
        -changeMap(string mapPath) void
        -renderGround() void
        -renderDecoration() void
        -renderEntities() void
        -renderShadows() void
        -renderForeground() void
    }
    class Application {
        -unique_ptr~Engine~ m_engine
        -StateManager m_stateManager
        +update(int deltaTime) void
        +run() void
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
        -framebuffer_size_callback(GLFWwindow* window, int width, int height) void
        -onResize(int width, int height) void
        +startLoop(function~void(int)~ gameUpdate, function~void()~ gameRender) void
    }

    
```mermaid
