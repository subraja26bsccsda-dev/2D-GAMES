(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};

  /**
   * Platform geometry and lifecycle shared by all level layouts.
   */
  class Platform {
    constructor(options) {
      this.id = options.id;
      this.type = options.type || 'static';
      this.x = options.x;
      this.y = options.y;
      this.width = options.width;
      this.height = options.height;
      this.color = options.color;
      this.enabled = options.enabled !== undefined
        ? options.enabled
        : this.type !== 'switch';
      this.destroyed = false;
      this.dx = 0;
      this.dy = 0;
      this.switchId = options.switchId || null;
      this.path = options.path || null;
      this.pathIndex = 0;
      this.pathDirection = 1;
      this.speed = options.speed === undefined ? 100 : options.speed;
      this.disappearDelay = options.disappearDelay === undefined ? 0.45 : options.disappearDelay;
      this.respawnDelay = options.respawnDelay === undefined ? 2 : options.respawnDelay;
      this.disappearTimer = null;
      this.respawnTimer = null;
      this._validate();
    }

    _validate() {
      const supportedTypes = ['static', 'moving', 'disappearing', 'switch'];
      if (!supportedTypes.includes(this.type)) {
        throw new Error(`Unsupported platform type "${this.type}".`);
      }
      if (![this.x, this.y, this.width, this.height].every(Number.isFinite) ||
          this.width <= 0 || this.height <= 0) {
        throw new Error(`Platform "${this.id}" requires valid position and size.`);
      }
      if (this.type === 'moving' &&
          (!Array.isArray(this.path) || this.path.length < 2 || this.speed <= 0)) {
        throw new Error(`Moving platform "${this.id}" requires a path and positive speed.`);
      }
      if (this.type === 'moving' && this.path.some((point, index) =>
        !point || !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
        (index > 0 && point.x === this.path[index - 1].x && point.y === this.path[index - 1].y)
      )) {
        throw new Error(`Moving platform "${this.id}" requires distinct, valid path points.`);
      }
      if (this.type === 'switch' && !this.switchId) {
        throw new Error(`Switch platform "${this.id}" requires a switchId.`);
      }
    }

    enable() {
      if (!this.destroyed) {
        this.enabled = true;
        this.disappearTimer = null;
        this.respawnTimer = null;
      }
    }

    disable() {
      this.enabled = false;
      this.dx = 0;
      this.dy = 0;
      this.disappearTimer = null;
      this.respawnTimer = null;
    }

    destroy() {
      this.destroyed = true;
      this.disable();
    }

    onPlayerLand() {
      if (this.type === 'disappearing' && this.disappearTimer === null) {
        this.disappearTimer = this.disappearDelay;
      }
    }

    update(dt, switches) {
      const previousX = this.x;
      const previousY = this.y;
      this.dx = 0;
      this.dy = 0;
      if (this.destroyed) {
        return;
      }

      if (this.type === 'switch') {
        const controllingSwitch = switches.find((item) => item.id === this.switchId);
        if (!controllingSwitch) {
          throw new Error(`Platform "${this.id}" references missing switch "${this.switchId}".`);
        }
        this.enabled = controllingSwitch.activated;
      }

      if (this.type === 'disappearing') {
        if (this.disappearTimer !== null) {
          this.disappearTimer -= dt;
          if (this.disappearTimer <= 0) {
            this.disable();
            this.disappearTimer = null;
            this.respawnTimer = this.respawnDelay;
          }
        } else if (!this.enabled && this.respawnTimer !== null) {
          this.respawnTimer -= dt;
          if (this.respawnTimer <= 0) {
            this.enable();
            this.respawnTimer = null;
          }
        }
      }

      if (this.enabled && this.type === 'moving') {
        this._moveAlongPath(dt);
      }
      this.dx = this.x - previousX;
      this.dy = this.y - previousY;
    }

    _moveAlongPath(dt) {
      let remaining = this.speed * dt;
      while (remaining > 0) {
        const target = this.path[this.pathIndex + this.pathDirection];
        const deltaX = target.x - this.x;
        const deltaY = target.y - this.y;
        const distance = Math.hypot(deltaX, deltaY);

        if (distance <= remaining || distance === 0) {
          this.x = target.x;
          this.y = target.y;
          remaining -= distance;
          const nextIndex = this.pathIndex + this.pathDirection;
          if (nextIndex === 0 || nextIndex === this.path.length - 1) {
            this.pathDirection *= -1;
          }
          this.pathIndex = nextIndex;
        } else {
          const ratio = remaining / distance;
          this.x += deltaX * ratio;
          this.y += deltaY * ratio;
          remaining = 0;
        }
      }
    }
  }

  /**
   * Owns level geometry, switch triggers, and per-frame platform updates.
   */
  class LevelLayout {
    constructor({ id, floor, platforms, obstacles, walls, stageGeometry, switches }) {
      this.id = id;
      this.floor = floor;
      this.platforms = (platforms || []).map((platform) =>
        platform instanceof Platform ? platform : new Platform(platform)
      );
      this.obstacles = obstacles || [];
      this.walls = walls || [];
      this.stageGeometry = stageGeometry || [];
      this.switches = (switches || []).map((item) => ({
        ...item,
        activated: Boolean(item.activated),
        targets: item.targets || [],
      }));
      this.activationCount = this.switches.filter((item) => item.activated).length;
    }

    update(dt) {
      for (const platform of this.platforms) {
        platform.update(dt, this.switches);
      }
      for (const switchObject of this.switches) {
        if (switchObject.activationFlash > 0) {
          switchObject.activationFlash = Math.max(0, switchObject.activationFlash - dt);
        }
      }
    }

    /**
     * Activates switches only when a player crosses the trigger's center line.
     * A switch is one-shot by default and cannot activate again after crossing.
     * @param {object} player
     * @param {number} previousX
     * @returns {Array<object>}
     */
    processSwitchCrossings(player, previousX) {
      const activated = [];
      for (const switchObject of this.switches) {
        if (switchObject.activated || switchObject.enabled === false) {
          continue;
        }

        const triggerX = switchObject.x + switchObject.width / 2;
        const previousCenter = previousX + player.width / 2;
        const currentCenter = player.x + player.width / 2;
        const crossedRight = previousCenter <= triggerX && currentCenter > triggerX;
        const crossedLeft = previousCenter >= triggerX && currentCenter < triggerX;
        const intersectsVertically =
          player.y < switchObject.y + switchObject.height &&
          player.y + player.height > switchObject.y;

        if ((crossedRight || crossedLeft) && intersectsVertically) {
          switchObject.activated = true;
          switchObject.activationFlash = 0.6;
          this.activationCount += 1;
          this._applySwitchTargets(switchObject.targets);
          activated.push(switchObject);
        }
      }
      return activated;
    }

    _applySwitchTargets(targets) {
      const groups = {
        platform: this.platforms,
        obstacle: this.obstacles,
        wall: this.walls,
        stage: this.stageGeometry,
      };

      for (const target of targets) {
        const objects = groups[target.type];
        if (!objects) {
          throw new Error(`Unknown switch target type "${target.type}".`);
        }
        const object = objects.find((item) => item.id === target.id);
        if (!object) {
          throw new Error(`Switch target "${target.type}:${target.id}" was not found.`);
        }
        const action = target.action || 'toggle';
        if (action === 'enable') {
          if (typeof object.enable === 'function') {
            object.enable();
          } else {
            object.enabled = true;
          }
        } else if (action === 'disable') {
          if (typeof object.disable === 'function') {
            object.disable();
          } else {
            object.enabled = false;
          }
        } else if (action === 'toggle') {
          object.enabled = object.enabled === false;
        } else if (action === 'destroy') {
          if (typeof object.destroy === 'function') {
            object.destroy();
          } else {
            object.destroyed = true;
            object.enabled = false;
          }
        } else {
          throw new Error(`Unknown switch target action "${action}".`);
        }
      }
    }
  }

  SwitchRunner.Platform = Platform;
  SwitchRunner.LevelLayout = LevelLayout;
  window.SwitchRunner = SwitchRunner;
})();
