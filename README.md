# MonsterMaker

**Editor de Fangames + Motor 2D en C++**

MonsterMaker es una herramienta completa de creación de fangames 2D estilo Pokémon, que combina un editor visual moderno construido con Electron y React, con un potente motor de juego desarrollado en C++ y OpenGL.
Creado como parte de mi trabajo de final de grado (TFG) en la Facultad de Ingieneria de Barcelona (UPC FIB)

![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![C++](https://img.shields.io/badge/C++-17/20-00599C.svg)
![Electron](https://img.shields.io/badge/Electron-latest-47848F.svg)
![React](https://img.shields.io/badge/React-18+-61DAFB.svg)
[![Docs (EN)](https://img.shields.io/badge/docs-English-8b5cf6.svg)](https://inkih04.github.io/monster-maker/)

> 📚 **Documentation (in English):** [https://inkih04.github.io/monster-maker/](https://inkih04.github.io/monster-maker/) — Guides, Architecture & UML Diagrams (Mermaid), and Lua API Reference.

---

## Tabla de Contenidos

- [Capturas de Pantalla](#-capturas-de-pantalla-interface)
- [Descripción](#descripción)
- [Características Principales](#características-principales)
- [Arquitectura del Proyecto](#arquitectura-del-proyecto)
- [Tecnologías Utilizadas](#tecnologías-utilizadas)
- [Requisitos del Sistema](#requisitos-del-sistema)
- [Instalación](#instalación)
- [Estructura del Proyecto](#estructura-del-proyecto)
- [Diagrama de Arquitectura](#diagrama-de-arquitectura)
- [Uso](#uso)
- [Documentación](#documentación)
- [Testing](#testing)
- [Contribuir](#contribuir)
- [Licencia](#licencia)

---

## 📸 Capturas de Pantalla (Interface)

<details>
  <summary><b>Haz clic aquí para desplegar las imágenes del editor 💻</b></summary>
  <br>

### Vista del Editor de Mapas
Representación del espacio de trabajo visual donde se gestionan las capas y el diseño de niveles del juego.
<img src="img/MonsterMaker.png" alt="MonsterMaker Editor de Mapas" width="100%">

### Gestor de UI
Módulo encargado de la creación de elementos de UI.
<img src="img/UI.png" alt="Gestor de UI" width="100%">

### Gestor de Locales
Módulo encargado de gestionar importar y exportar locales
<img src="img/Locales.png" alt="Editor de Locales" width="100%">

### Gestor de Dialogos
Módulo encargado de gestionar y crear diálogos.
<img src="img/Dialog.png" alt="Editor de diálogos" width="100%">

### Modo Debug
Modo debug junto con su terminal al incializar el motor permite ver colisiones y triggers 
<img src="img/Engine.png" alt="Editor de diálogos" width="100%">
</details>

---

## Descripción

MonsterMaker es una herramienta especializada para crear videojuegos 2D estilo Pokémon sin necesidad de programar en C++. El proyecto está diseñado como un Trabajo de Fin de Grado (TFG) y se compone de dos componentes principales que trabajan en conjunto:

### 🖥️ Editor Visual (Game Editor)

Aplicación de escritorio desarrollada con Electron y React que proporciona una interfaz gráfica intuitiva para:

- Crear y editar mapas 2D basados en tiles
- Gestionar sprites, tilesets y animaciones
- Configurar entidades, eventos y comportamientos del juego
- Administrar todos los recursos (assets) del proyecto
- Generar archivos de configuración en formato JSON
- Compilar automáticamente el proyecto final

### ⚙️ Motor del Juego (Game Engine)

Motor 2D de alto rendimiento escrito en C++ con OpenGL que:

- Renderiza gráficos 2D: tilemaps, sprites y efectos visuales
- Ejecuta la lógica del juego mediante un sistema de estados
- Carga y procesa los datos generados por el editor
- Soporta scripting en Lua para lógica personalizada
- Produce ejecutables finales optimizados del juego

El editor genera archivos JSON que el motor C++ lee y procesa, permitiendo al usuario compilar su fangame directamente desde la interfaz del editor.

---

## Características Principales

### Editor de Juegos

- **Editor de Tilemaps**: Construcción visual de mapas con sistema de capas
- **Gestor de Assets**: Organización centralizada de sprites, tilesets y recursos
- **Sistema de Eventos**: Configuración de triggers y comportamientos sin código
- **Previsualización en Tiempo Real**: Visualiza cambios instantáneamente
- **Exportación de Proyectos**: Genera estructura completa y compilable
- **Gestión de Estado con Zustand**: Manejo eficiente del estado de la aplicación

### Motor del Juego

- **Renderizado OpenGL**: Gráficos 2D optimizados y eficientes
- **Sistema ECS**: Arquitectura Entity-Component-System para máxima flexibilidad
- **Gestión de Estados**: Sistema robusto para exploración, combate, menús, etc.
- **Scripting con Lua**: Extensión de lógica del juego mediante scripts
- **Sistema de Audio**: Integración con SoLoud para música y efectos de sonido
- **Gestión de Recursos**: Carga optimizada de texturas, sonidos y fuentes
- **Sistema de Input**: Manejo completo de teclado y ratón
- **UI con RmlUI**: Interfaz de usuario declarativa y personalizable

---

## Arquitectura del Proyecto

MonsterMaker sigue una arquitectura de dos capas claramente diferenciadas:

```
┌─────────────────────────────────────────────────────────────┐
│                      EDITOR (Electron)                       │
│  ┌────────────┐  ┌──────────┐  ┌─────────────────────────┐ │
│  │   React    │  │ Zustand  │  │      Node.js            │ │
│  │    UI      │─▶│  State   │─▶│  File Management        │ │
│  └────────────┘  └──────────┘  └─────────────────────────┘ │
│         │                                    │               │
│         └────────────────┬───────────────────┘               │
└──────────────────────────┼─────────────────────────────────┘
                           │ JSON Files
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                   MOTOR (C++ / OpenGL)                       │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌────────────┐ │
│  │ Renderer │  │   ECS    │  │  States  │  │    Lua     │ │
│  │ (OpenGL) │  │  System  │  │  Manager │  │  Scripting │ │
│  └──────────┘  └──────────┘  └──────────┘  └────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### Flujo de Trabajo

1. El usuario crea y edita su juego en el **Editor Visual**
2. El editor genera archivos **JSON** con la configuración del juego
3. El **Motor C++** lee estos archivos y construye el juego
4. El motor se **compila automáticamente** desde el editor
5. Se genera un **ejecutable final** jugable

---

## Tecnologías Utilizadas

### Editor Visual (Frontend)

| Tecnología | Propósito |
|-----------|-----------|
| **Electron** | Aplicación de escritorio multiplataforma |
| **React 18+** | Interfaz de usuario modular y reactiva |
| **TypeScript** | Tipado estático para mayor robustez |
| **Zustand** | Gestión de estado global simplificada |
| **HTML/CSS** | Diseño y estilos de la interfaz |

### Backend del Editor

| Tecnología | Propósito |
|-----------|-----------|
| **Node.js** | Procesos del sistema y gestión de archivos |
| **File System API** | Lectura y escritura de proyectos |

### Motor del Juego (Game Engine)

| Tecnología | Propósito |
|-----------|-----------|
| **C++17/20** | Lenguaje base del motor |
| **OpenGL** | Renderizado de gráficos 2D |
| **GLFW** | Gestión de ventanas y entrada |
| **GLM** | Matemáticas para gráficos |
| **stb_image** | Carga de imágenes |
| **SoLoud** | Sistema de audio |
| **Lua** | Scripting para eventos y lógica personalizada |
| **sol2** | Bindings C++ ↔ Lua |
| **nlohmann/json** | Parseo de archivos JSON |
| **RmlUI** | Sistema de interfaz de usuario |
| **CMake** | Sistema de compilación |
| **vcpkg** | Gestión de dependencias |

### Documentación y Testing

| Herramienta | Propósito |
|------------|-----------|
| **VitePress** | Documentación técnica, arquitectura UML (Mermaid) y referencia de la API Lua |
| **Vitest** | Tests unitarios del editor (React + backend Electron) |
| **Playwright** | Testing E2E automatizado del editor |
| **GoogleTest** | Tests unitarios del motor en C++ |

---

## Requisitos del Sistema

### Para el Editor

- **Sistema Operativo**: Windows 10/11, macOS 10.15+, Linux
- **Node.js**: v18 o superior
- **npm**: v9 o superior
- **RAM**: Mínimo 4GB (recomendado 8GB)

### Para el Motor

- **Compilador**: 
  - Windows: Visual Studio 2019+ con C++17
  - Linux: GCC 9+ o Clang 10+
  - macOS: Xcode 12+ con Command Line Tools
- **CMake**: v3.20 o superior
- **vcpkg**: Última versión
- **OpenGL**: 3.3 o superior
- **RAM**: Mínimo 2GB

---

## Instalación

### 1. Clonar el Repositorio

```bash
git clone https://github.com/usuario/monstermaker.git
cd monstermaker
```

### 2. Instalar el Editor

```bash
cd editor
npm install
npm run build
```

### 3. Configurar el Motor

#### Instalar vcpkg (si no está instalado)

```bash
git clone https://github.com/Microsoft/vcpkg.git
cd vcpkg
./bootstrap-vcpkg.sh  # Linux/macOS
# o
bootstrap-vcpkg.bat   # Windows
```

#### Compilar el Motor

```bash
cd engine
mkdir build && cd build
cmake .. -DCMAKE_TOOLCHAIN_FILE=[ruta-a-vcpkg]/scripts/buildsystems/vcpkg.cmake
cmake --build . --config Release
```

### 4. Ejecutar el Editor

```bash
cd editor
npm start
```

### Arquitectura del Motor (UML)

```mermaid
classDiagram

    Application "1"-- "1" Engine
    Engine -- InputManager
    Application "1"--"1" StateManager
    StateManager "1"--"*" State

    State <|-- ExplorationState
    State <|-- CombatState
    State <|-- MenuState
    State <|-- InventoryState
    State <|-- MenuPokemonState
    State <|-- PokemonState
    
    EntityManager "1"-- * State
    EntityManager "*"--"*" Entity
    Entity "*"--"*" Component
    Application "1"-- "1" ScriptEngine
    ScriptBindings "1"-- "1" ScriptEngine
    State -- EntityLoader
    
    Application  -- AudioService
    AudioService ..> ResourceManager 
    AudioService  --  ScriptBindings 

    class AudioService {
        <<singleton>>
        -Soloud m_soloud
        -Bus m_musicBus
        -Bus m_sfxBus
        -WavStream m_musicStream
        -int m_musicHandle
        +getInstance()$ AudioService&
        +init() void
        +shutdown() void
        +setMasterVolume(float volume) void
        +setMusicVolume(float volume) void
        +setSfxVolume(float volume) void
        +playMusic(string path, bool loop) void
        +stopMusic() void
        +pauseMusic(bool paused) void
        +playSound(string path) void
    }

    class ResourceManager {
        <<static>>
        -unordered_map~string, unique_ptr~Wav~~ m_sounds
        +loadTexture(string path)$ Texture*
        +loadSound(string path)$ Wav*
        +loadFont(string path, int size)$ TextRenderer*
    }
   
    class EntityLoader {
        <<static>>
        +loadEntitiesFromFile(string filePath, EntityManager& entityManager) void
        -parseEntity(json entityJson, EntityManager& entityManager) void
        -createPositionComponent(json data) unique_ptr~Component~
        -createRenderComponent(json data) unique_ptr~Component~
        -createColliderComponent(json data) unique_ptr~Component~
    }
    
    class ScriptEngine {
        <<singleton>>
        -sol::state m_lua
        +getInstance()$ ScriptEngine&
        +init() void
        +setupBindingsStatic() void
        +setupBindingsDynamic(Camera* cam, EntityManager& em) void
        +runScript(string filePath) bool
        +getState() sol::state&
    }

    class ScriptBindings {
        <<static>>
        +registerStatic(sol::state& lua)$ void
        +registerDynamic(sol::state& lua, Camera* cam, EntityManager& em)$ void
        -registerKeys(sol::state& lua)
        -registerEntity(sol::state& lua)
        -registerComponents(sol::state& lua)
    }
    
    class Component {
        <<abstract>>
        -Entity* m_entity
        +update(int  deltaTime)*
        +getOwner() Entity*
        +setOwner(Entity* entity) void
        +render()*  
    }
    
    class EntityManager {
        -vector~unique_ptr~Entity~~ m_entities
        +EntityManager()
        +createEntity() Entity*
        +updateEntities(int deltaTime)
        +renderEntities()
        +getEntitiesByComponent(ComponentsType type) vector~Entity*~
    }
    
    class Entity {
        -unordered_map~ComponentsType, unique_ptr~Component~ m_components
        +addComponent(unique_ptr~Component~, ComponentsType type) void
        +getComponent(ComponentsType type) Component*
        +update(int deltaTime)
        +hasComponent(ComponentsType type) bool
        +render() 
    }

    class StateManager {
        -stack m_stateStack
        +renderCurrentState()
        +updateCurrentState(int deltaTime)
        +pushState(State* state)
        +popState()
        +getCurrentState() State*
    }

    class State {
        <<abstract>>
        -StateManager* m_stateManager
        -EntityManager* m_entityManager
        -setEntityManager()*
        +onEnter() void*
        +render()*
        +update(int deltaTime)*
        +setStateManager(StateManager* stateManager) void*
        +getEntityManager() EntityManager*
    }

    class ExplorationState {
        +update(int deltaTime) override
        +render() override
        +setEntityManager() override
    }

    class CombatState {
    }
    
    class MenuState {
    }
    
    class InventoryState {
    }

    class MenuPokemonState {
    }

    class PokemonState {
    }

    class Application{
        -StateManager m_stateManager
        -Engine m_engine 
        +render()
        +update()
        +run()
    }
    
    class Engine{
        -int m_width
        -int m_height
        -string m_title
        -std::unique_ptr<Camera> m_camera
        -GLFWwindow m_window
        -void setUpShaders()
        -void setUpCamera()
        +Engine()
        +startLoop()
    }

    class InputManager {
        -InputManager* instance$
        -GLFWwindow* window
        -unordered_map~int, bool~ currentKeyState
        -unordered_map~int, bool~ previousKeyState
        -InputManager(GLFWwindow* window)
        -updateKeyStates()
        +initialize(GLFWwindow* window)$ void
        +getInstance()$ InputManager&
        +resetInstance()$ void
        +isKeyDown(int key) bool
        +isKeyPressed(int key) bool
        +isKeyReleased(int key) bool
        +update() void
        +getMousePosition() glm::vec2
        +isMouseButtonDown(int button) bool
    }
```

### Componentes Principales

#### Application
Punto de entrada principal del motor. Gestiona el ciclo de vida de la aplicación y coordina el `Engine`, `StateManager`, `ScriptEngine` y `AudioService`.

#### Engine
Núcleo del motor gráfico. Maneja la ventana GLFW, la cámara, los shaders y el bucle principal de renderizado.

#### StateManager
Gestiona una pila de estados del juego (exploración, combate, menús, etc.), permitiendo transiciones fluidas entre diferentes modos de juego.

#### Entity Component System (ECS)
- **Entity**: Contenedor genérico de componentes
- **Component**: Comportamientos modulares (posición, renderizado, colisión, etc.)
- **EntityManager**: Gestiona el ciclo de vida de todas las entidades

#### ScriptEngine
Motor de scripting Lua que permite extender la funcionalidad del juego sin recompilar. Incluye bindings para entidades, componentes y sistemas del motor.

#### AudioService
Sistema de audio basado en SoLoud con soporte para música de fondo, efectos de sonido y control de volumen independiente.

#### ResourceManager
Gestión centralizada de recursos (texturas, sonidos, fuentes) con caché automático para optimizar el rendimiento.

---

## Uso

### Crear un Nuevo Proyecto

1. Abre el editor MonsterMaker
2. Selecciona "Nuevo Proyecto"
3. Configura el nombre y la ubicación del proyecto
4. El editor generará la estructura base del proyecto

### Editar Mapas

1. Navega a la sección "Maps" en el editor
2. Carga un tileset desde "Assets"
3. Utiliza las herramientas de pincel para construir tu mapa
4. Configura colisiones y propiedades de tiles
5. Guarda el mapa (se generará un archivo JSON)

### Añadir Eventos

1. Selecciona un tile o área del mapa
2. Haz clic en "Add Event"
3. Configura el trigger (interacción, colisión, etc.)
4. Escribe el script Lua asociado o selecciona una acción predefinida

### Ejemplo de Script Lua

```lua
-- Script de evento: puerta que cambia de mapa
function onInteract(self, other)
    if other:getTag() == EntityTag.PLAYER then
        Audio:playSound(Tags.doorSound)
        loadMap(Tags.townInterior)
    end
end
```

### Compilar el Juego

1. Haz clic en "Build" en el menú principal
2. El editor invocará CMake para compilar el motor
3. Se generará un ejecutable en la carpeta `build/`
4. El juego estará listo para distribuir

---

## Documentación

La documentación técnica completa (en inglés, pensada para portfolio y referencia rápida) está construida con **VitePress** y diagramas **Mermaid**, y se publica automáticamente en GitHub Pages:

- 🌐 **Web publicada**: [https://inkih04.github.io/monster-maker/](https://inkih04.github.io/monster-maker/)
- **Guide**: Instalación, modos Standard vs SDK, recorrido del editor, ciclo de vida Lua y Data Binding con RmlUi
- **Architecture**: Arquitectura híbrida Editor ↔ Motor, diagramas UML en Mermaid, patrones de diseño y optimizaciones OpenGL / Spatial Hash
- **Lua API Reference**: Documentación completa y sincronizada con `ScriptBindings.cpp`

Para ejecutarla o compilarla en local:

```bash
npm --prefix docs install
npm run docs:dev
npm run docs:build
```

---

## Testing

### Tests Unitarios del Editor (Vitest)

```bash
npm run test:run
```

Ejecuta los tests de ambos proyectos Vitest (`renderer` en `jsdom` y `electron` en `node`).

### Tests E2E del Editor (Playwright)

```bash
npm run e2e
```

Ejecuta flujos completos en directorios temporales aislados:
- Creación de proyectos desde la plantilla `/default`
- Edición de mapas y persistencia
- Edición de entidades
- Configuración y UI
- Ejecución del motor

### Tests del Motor (C++ / GoogleTest)

```bash
cmake -S engine -B engine/build -DCMAKE_TOOLCHAIN_FILE="$VCPKG_ROOT/scripts/buildsystems/vcpkg.cmake" -DCMAKE_BUILD_TYPE=Release
cmake --build engine/build --target UnitTests -j 4
ctest --test-dir engine/build --output-on-failure
```

## Contribuir

Este proyecto es parte de un Trabajo de Fin de Grado (TFG) y actualmente no acepta contribuciones externas. Sin embargo, puedes:

- Reportar bugs a través de Issues
- Sugerir características nuevas
- Hacer fork del proyecto para tus propios propósitos educativos

---

## Licencia

Este proyecto está licenciado bajo la Licencia MIT. Consulta el archivo `LICENSE` para más detalles.

**MonsterMaker** - Creando fangames con pasión y tecnología moderna.

