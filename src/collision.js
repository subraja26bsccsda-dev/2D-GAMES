(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};
  const { CONFIG } = SwitchRunner;
  const EPSILON = 0.001;

  /**
   * Reusable AABB collision queries and axis-separated movement resolution.
   */
  class CollisionSystem {
    static intersects(a, b) {
      return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
      );
    }

    /**
     * Moves a body against a level's solid geometry, resolving x before y.
     * Platforms, obstacles, floors, and walls are solid; switches are triggers.
     * @param {object} body
     * @param {number} dt
     * @param {object} level
     */
    move(body, dt, level) {
      const solids = this._getSolids(level);
      const wasGrounded = body.isGrounded;
      if (wasGrounded && body.groundPlatformId) {
        const ride = solids.find((solid) => solid.id === body.groundPlatformId);
        if (ride) {
          body.x += ride.dx || 0;
          body.y += ride.dy || 0;
        }
      }
      body.isGrounded = false;
      this._resolveInitialOverlaps(body, solids);
      this._moveHorizontally(body, body.velocity.x * dt, solids);
      const support = wasGrounded && body.velocity.y >= 0
        ? this._findSupport(body, solids)
        : null;
      if (support) {
        body.y = support.y - body.height;
        body.velocity.y = 0;
        body.isGrounded = true;
        body.groundY = support.y;
        body.groundPlatformId = support.id || null;
      } else {
        this._moveVertically(body, body.velocity.y * dt, solids);
      }
      body.touchingSwitches = (level.switches || []).filter((item) =>
        CollisionSystem.intersects(body, item)
      );
    }

    _getSolids(level) {
      const solids = [];
      if (level.floor) {
        solids.push({ ...level.floor, id: level.floor.id || 'level-floor', dx: 0, dy: 0 });
      }
      const activePlatforms = (level.platforms || []).filter((platform) =>
        platform.enabled !== false && !platform.destroyed
      ).map((platform) => this._withCollisionBounds(platform));
      const activeGeometry = (items) => (items || []).filter((item) =>
        item.enabled !== false && !item.destroyed
      ).map((item) => this._withCollisionBounds(item));
      for (const group of [
        activePlatforms,
        activeGeometry(level.obstacles),
        activeGeometry(level.walls),
        activeGeometry(level.stageGeometry),
      ]) {
        if (group) {
          solids.push(...group);
        }
      }
      return solids;
    }

    _withCollisionBounds(object) {
      const bounds = SwitchRunner.LevelLayout.getCollisionBounds(object);
      return {
        ...bounds,
        id: object.id,
        source: object,
        dx: object.dx || 0,
        dy: object.dy || 0,
        oneWay: object.oneWay,
        onPlayerLand: typeof object.onPlayerLand === 'function'
          ? () => object.onPlayerLand()
          : null,
      };
    }

    _findSupport(body, solids) {
      return solids.find((solid) =>
        Math.abs(body.y + body.height - solid.y) <= EPSILON &&
        body.x < solid.x + solid.width &&
        body.x + body.width > solid.x
      ) || null;
    }

    _resolveInitialOverlaps(body, solids) {
      for (let pass = 0; pass < solids.length; pass += 1) {
        let separated = false;
        for (const solid of solids) {
          if (solid.oneWay && body.y + body.height > solid.y + EPSILON) {
            continue;
          }
          if (!CollisionSystem.intersects(body, solid)) {
            continue;
          }

          const translations = [
            { axis: 'x', amount: solid.x - (body.x + body.width) },
            { axis: 'x', amount: solid.x + solid.width - body.x },
            { axis: 'y', amount: solid.y - (body.y + body.height) },
            { axis: 'y', amount: solid.y + solid.height - body.y },
          ];
          translations.sort((a, b) => Math.abs(a.amount) - Math.abs(b.amount));
          const correction = translations[0];
          if (correction.axis === 'x') {
            body.x += correction.amount;
            body.velocity.x = 0;
          } else {
            body.y += correction.amount;
            body.velocity.y = 0;
            if (correction.amount < 0) {
              body.isGrounded = true;
              body.groundY = solid.y;
              body.groundPlatformId = solid.id || null;
            }
          }
          separated = true;
        }
        if (!separated) {
          break;
        }
      }
    }

    _moveHorizontally(body, dx, solids) {
      const startX = body.x;
      let resolvedX = startX + dx;
      if (dx !== 0) {
        for (const solid of solids) {
          if (solid.oneWay) {
            continue;
          }
          const overlapsVertically =
            body.y < solid.y + solid.height && body.y + body.height > solid.y;
          if (!overlapsVertically) {
            continue;
          }

          if (
            dx > 0 &&
            startX + body.width <= solid.x + EPSILON &&
            resolvedX + body.width > solid.x
          ) {
            resolvedX = Math.min(resolvedX, solid.x - body.width);
          } else if (
            dx < 0 &&
            startX >= solid.x + solid.width - EPSILON &&
            resolvedX < solid.x + solid.width
          ) {
            resolvedX = Math.max(resolvedX, solid.x + solid.width);
          }
        }
      }

      const boundedX = Math.max(0, Math.min(CONFIG.WIDTH - body.width, resolvedX));
      if (boundedX !== resolvedX || boundedX !== startX + dx) {
        body.velocity.x = 0;
      }
      body.x = boundedX;
    }

    _moveVertically(body, dy, solids) {
      const startY = body.y;
      let resolvedY = startY + dy;
      let landedOn = null;
      let hitCeiling = false;

      for (const solid of solids) {
        if (solid.oneWay && dy < 0) {
          continue;
        }
        const overlapsHorizontally =
          body.x < solid.x + solid.width && body.x + body.width > solid.x;
        if (!overlapsHorizontally) {
          continue;
        }

        if (
          dy > 0 &&
          startY + body.height <= solid.y + EPSILON &&
          resolvedY + body.height >= solid.y
        ) {
          if (!landedOn || solid.y < landedOn.y) {
            landedOn = solid;
          }
        } else if (
          dy < 0 &&
          startY >= solid.y + solid.height - EPSILON &&
          resolvedY <= solid.y + solid.height
        ) {
          const underside = solid.y + solid.height;
          resolvedY = Math.max(resolvedY, underside);
          hitCeiling = true;
        }
      }

      if (landedOn) {
        resolvedY = Math.min(resolvedY, landedOn.y - body.height);
        body.velocity.y = 0;
        body.isGrounded = true;
        body.groundY = landedOn.y;
        body.groundPlatformId = landedOn.id || null;
        if (startY + body.height < landedOn.y - EPSILON) {
          body.landingEffect = body.landingEffectDuration;
          if (typeof landedOn.onPlayerLand === 'function') {
            landedOn.onPlayerLand();
          }
        }
      } else if (hitCeiling) {
        body.velocity.y = 0;
      }
      if (!landedOn && !body.isGrounded) {
        body.groundPlatformId = null;
      }
      body.y = resolvedY;
    }
  }

  SwitchRunner.CollisionSystem = CollisionSystem;
  window.SwitchRunner = SwitchRunner;
})();
