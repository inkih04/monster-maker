//
// Created by inkih on 26/1/26.
//

#ifndef POKEMONGAMEENGINE_COLLISIONSERVICE_H
#define POKEMONGAMEENGINE_COLLISIONSERVICE_H
#include <unordered_map>
#include <vector>
#include <functional>

#include "Direction.h"
#include "Position.h"

class Entity;

class CollisionService {
    private:
        std::unordered_multimap<Position, Entity*> m_collisionEntities;
        void forEachGridCell(int x, int y, int w, int h, const std::function<bool(const Position &)> &func);

    public:
        CollisionService() = default;
        bool isAreaFree(const Position &targetPos, int width, int height, const Entity *source);
        Entity* getEntityAtArea(const Position &targetPos, int width, int height, const Entity *source);
        void removeEntity(Entity *entity);
        void updatePositionCollisionCache(const Position& oldPos, const Position& newPos, Entity* entity);
        void initCollisionCache(const std::vector<Entity*>& collisionEntities);

        Entity *getEntityInLineOfSight(const Entity *source, Direction direction, int maxRange) const;
};

#endif //POKEMONGAMEENGINE_COLLISIONSERVICE_H