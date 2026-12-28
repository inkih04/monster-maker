local speed = 2
local cameraSmoothing = 0.15

local isMenuOpen = false
local menuIndex = 0
local menuOptions = { "Pokédex", "Pokémon", Lang.get("inventario"), "Guardar", Lang.get("opciones"), "Salir" }

function onCollision(collidedEntity)
    print("OnCollision called in player move component")
end

function onStart(entity)

end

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
                local seleccion = menuOptions[menuIndex + 1]
                if seleccion == "Guardar" then
                    Save:set("player_x", entity:getPosition().x)
                    Save:set("player_y", entity:getPosition().y)
                    Save:commit("save_test.json")
                elseif seleccion == "Salir" then
                    isMenuOpen, menuIndex = Core.toggleMenu(entity, "pokemon_menu")
                end
            end
            return 
        end

    local dir = Input:getAxis2D(Keys.W, Keys.S, Keys.A, Keys.D, false)
    local newX = posComp.x + (dir.x * speed)
    local newY = posComp.y + (dir.y * speed)

    local hasMoved = moveComp:move(Position.new(newX, newY))

    if Input:isKeyPressed(Keys.Z) then
        entity:interact()
    end

  if hasMoved then
          Core.centerCameraOn(entity)
      end
end