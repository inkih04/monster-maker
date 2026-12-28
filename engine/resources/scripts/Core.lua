Core = {}

function Core.toggleMenu(entity, menuId, menuTag, options)
    if UI:isOpen(menuId) then
        UI:close(menuId)
        BlockEntityComponentByTag.unblock({entity}, ComponentsType.MOVEMENT)
        return false, 0 
    else
        UI:open(menuId, menuTag, {
            menu_options = options,
            menu_index = 0
        })
        BlockEntityComponentByTag.block({entity}, ComponentsType.MOVEMENT)
        return true, 0 
    end
end

function Core.handleMenuNavigation(menuId, currentIndex, numOptions)
    local newIndex = currentIndex
    local dir = Input:getAxis2D(Keys.W, Keys.S, Keys.A, Keys.D, false)
    
    if Input:isKeyPressed(Keys.UP) or Input:isKeyPressed(Keys.W) then
        newIndex = newIndex - 1
    elseif Input:isKeyPressed(Keys.DOWN) or Input:isKeyPressed(Keys.S) then
        newIndex = newIndex + 1
    end

    if newIndex < 0 then newIndex = numOptions - 1 end
    if newIndex >= numOptions then newIndex = 0 end

    if newIndex ~= currentIndex then
        local doc = UI:get(menuId)
        if doc then doc:update({ menu_index = newIndex }) end
    end

    return newIndex
end

function Core.centerCameraOn(entity)
    if not MainCamera then return end
    
    local posComp = entity:getPosition()
    if not posComp then return end

    local halfW = MainCamera:getWidth() / 2
    local halfH = MainCamera:getHeight() / 2

    local clamped = Borders:clampCamera(Position.new(posComp.x, posComp.y), halfW, halfH)
    
    MainCamera:setPosition(clamped.x, clamped.y)
end