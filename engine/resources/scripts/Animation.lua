
function onStart(self, props)
    local anim = self:getAnimation()
    if anim then
        anim:play(props.animation, true)
    end
end
 
function onUpdate(self, deltaTime, props)
end
 
function onDestroy(self, props)
end
 
function onCollision(self, collidedEntity, props)
end
 
function onTriggerEnter(self, other, props)
end
 
function onInteract(self, other, props)
end
