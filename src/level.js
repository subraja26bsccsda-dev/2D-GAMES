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
      this.rotation = options.rotation || 0;
      this.transform = null;
      this.transformFlash = 0;
      this.color = options.color;
      this.enabled = options.enabled !== undefined
        ? options.enabled
        : this.type !== 'switch';
      this.renderOpacity = this.enabled ? 1 : 0;
      this.destroyed = false;
      this.dx = 0;
      this.dy = 0;
      this.switchId = options.switchId || null;
      this.path = options.path || null;
      this.oneWay = options.oneWay === undefined
        ? this.type === 'disappearing'
        : Boolean(options.oneWay);
      this.pathIndex = 0;
      this.pathDirection = 1;
      this.speed = options.speed === undefined ? 100 : options.speed;
      this.disappearDelay = options.disappearDelay === undefined ? 0.45 : options.disappearDelay;
      this.respawnDelay = options.respawnDelay === undefined ? 2 : options.respawnDelay;
      this.dangerous = Boolean(options.dangerous);
      this.damage = options.damage === undefined ? 1 : options.damage;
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
      if (this.dangerous && (!Number.isFinite(this.damage) || this.damage <= 0)) {
        throw new Error(`Dangerous platform "${this.id}" requires positive damage.`);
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

    resetForRespawn() {
      if (this.destroyed) {
        return;
      }
      if (this.type === 'moving' && this.path) {
        this.x = this.path[0].x;
        this.y = this.path[0].y;
        this.pathIndex = 0;
        this.pathDirection = 1;
      }
      if (this.type === 'disappearing') {
        if (this.respawnTimer !== null) {
          this.enabled = true;
          this.renderOpacity = 1;
        }
        this.disappearTimer = null;
        this.respawnTimer = null;
      }
      this.dx = 0;
      this.dy = 0;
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
        this.switchActive = controllingSwitch.activated;
      }

      if (this.type === 'disappearing') {
        if (this.disappearTimer !== null) {
          this.disappearTimer -= dt;
          if (this.disappearTimer <= 0) {
            this.disable();
            this.renderOpacity = 0;
            this.disappearTimer = null;
            this.respawnTimer = this.respawnDelay;
          }
        } else if (!this.enabled && this.respawnTimer !== null) {
          this.respawnTimer -= dt;
          if (this.respawnTimer <= 0) {
            this.enable();
            this.renderOpacity = 1;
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

  class Hazard {
    constructor(options) {
      this.id = options.id;
      this.type = options.type || 'environmental';
      this.x = options.x;
      this.y = options.y;
      this.width = options.width;
      this.height = options.height;
      this.color = options.color || '#ff5577';
      this.damage = options.damage === undefined ? 1 : options.damage;
      this.enabled = options.enabled !== false;
      this.active = this.enabled;
      this.destroyed = false;
      this.path = options.path || null;
      this.movementPattern = options.movementPattern || 'pingPong';
      this.pathIndex = 0;
      this.pathDirection = 1;
      this.speed = options.speed === undefined ? 100 : options.speed;
      this.cycle = options.cycle ? { ...options.cycle } : null;
      this.cycleElapsed = 0;
      this.warningDuration = options.warningDuration === undefined
        ? 0.6
        : options.warningDuration;
      this.warning = false;
      this.pendingActivation = false;
      this.activationDelayRemaining = 0;
      this.spawnProtection = true;
      this.dx = 0;
      this.dy = 0;

      if (!['spike', 'moving', 'environmental', 'block', 'timeTrap'].includes(this.type)) {
        throw new Error(`Unsupported hazard type "${this.type}".`);
      }
      if (![this.x, this.y, this.width, this.height, this.damage].every(Number.isFinite) ||
          this.width <= 0 || this.height <= 0 || this.damage <= 0 ||
          !Number.isFinite(this.warningDuration) || this.warningDuration < 0) {
        throw new Error(`Hazard "${this.id}" requires valid bounds and positive damage.`);
      }
      if (!['pingPong', 'loop'].includes(this.movementPattern)) {
        throw new Error(`Hazard "${this.id}" has an unsupported movement pattern.`);
      }
      if (this.type === 'moving' && !this.path) {
        throw new Error(`Moving hazard "${this.id}" requires a path.`);
      }
      if (this.path &&
          (!Array.isArray(this.path) || this.path.length < 2 || !Number.isFinite(this.speed) ||
            this.speed <= 0 ||
            this.path.some((point, index) =>
              !point || !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
              (index > 0 && point.x === this.path[index - 1].x &&
                point.y === this.path[index - 1].y)))) {
        throw new Error(`Hazard "${this.id}" requires a valid path, pattern, and positive speed.`);
      }
      if (this.type === 'timeTrap' && !this.cycle) {
        throw new Error(`Timed hazard "${this.id}" requires an activation cycle.`);
      }
      if (this.cycle &&
          (![this.cycle.activeDuration, this.cycle.inactiveDuration].every(Number.isFinite) ||
            this.cycle.activeDuration <= 0 || this.cycle.inactiveDuration <= 0 ||
            (this.cycle.offset !== undefined && !Number.isFinite(this.cycle.offset)))) {
        throw new Error(`Hazard "${this.id}" requires valid active and inactive cycle durations.`);
      }
      if (this.cycle) {
        const phase = this._getCyclePhase();
        this.active = this.enabled && phase < this.cycle.activeDuration;
      }
    }

    disable() {
      this.enabled = false;
      this.active = false;
      this.pendingActivation = false;
      this.warning = false;
      this.activationDelayRemaining = 0;
      this.dx = 0;
      this.dy = 0;
    }

    destroy() {
      this.disable();
      this.destroyed = true;
    }

    resetForRespawn(players) {
      if (this.destroyed) {
        return;
      }
      if (this.path) {
        this.x = this.path[0].x;
        this.y = this.path[0].y;
        this.pathIndex = 0;
        this.pathDirection = 1;
      }
      this.cycleElapsed = 0;
      this.pendingActivation = false;
      this.activationDelayRemaining = 0;
      this.spawnProtection = true;
      this.active = this.enabled &&
        (!this.cycle || this._getCyclePhase() < this.cycle.activeDuration);
      this.warning = false;
      if (this.cycle && this.enabled) {
        const phase = this._getCyclePhase();
        const period = this.cycle.activeDuration + this.cycle.inactiveDuration;
        const timeToChange = this.active
          ? this.cycle.activeDuration - phase
          : period - phase;
        this.warning = timeToChange <= this.warningDuration;
      }
      if (this.active && this._overlapsPlayers(players || [])) {
        this.active = false;
        this.pendingActivation = true;
        this.activationDelayRemaining = Math.max(this.warningDuration, 0.6);
        this.warning = true;
        this.spawnProtection = false;
      }
      this.dx = 0;
      this.dy = 0;
    }

    requestActivation(delay) {
      if (this.destroyed) {
        return;
      }
      const activationDelay = delay === undefined ? this.warningDuration : delay;
      if (!Number.isFinite(activationDelay) || activationDelay < 0) {
        throw new Error(`Hazard "${this.id}" requires a non-negative activation warning.`);
      }
      this.enabled = true;
      this.active = false;
      this.pendingActivation = true;
      this.activationDelayRemaining = activationDelay;
      this.warning = true;
    }

    _getCyclePhase() {
      const period = this.cycle.activeDuration + this.cycle.inactiveDuration;
      const offset = this.cycle.offset || 0;
      return ((offset + this.cycleElapsed) % period + period) % period;
    }

    _overlapsPlayers(players) {
      return players.some((player) => player &&
        player.x < this.x + this.width &&
        player.x + player.width > this.x &&
        player.y < this.y + this.height &&
        player.y + player.height > this.y
      );
    }

    update(dt, players) {
      const previousX = this.x;
      const previousY = this.y;
      const activePlayers = players || [];
      if (this.enabled && this.path) {
        let remaining = this.speed * dt;
        while (remaining > 0) {
          let targetIndex = this.pathIndex + this.pathDirection;
          if (this.movementPattern === 'loop' && targetIndex >= this.path.length) {
            targetIndex = 0;
          }
          const target = this.path[targetIndex];
          const deltaX = target.x - this.x;
          const deltaY = target.y - this.y;
          const distance = Math.hypot(deltaX, deltaY);
          if (distance <= remaining || distance === 0) {
            this.x = target.x;
            this.y = target.y;
            remaining -= distance;
            if (this.movementPattern === 'loop') {
              this.pathIndex = targetIndex;
              this.pathDirection = 1;
            } else {
              const nextIndex = this.pathIndex + this.pathDirection;
              if (nextIndex === 0 || nextIndex === this.path.length - 1) {
                this.pathDirection *= -1;
              }
              this.pathIndex = nextIndex;
            }
          } else {
            const ratio = remaining / distance;
            this.x += deltaX * ratio;
            this.y += deltaY * ratio;
            remaining = 0;
          }
        }
      }

      if (this.cycle) {
        this.cycleElapsed += dt;
      }
      if (this.enabled && this.spawnProtection) {
        this.spawnProtection = false;
        if (this.active && this._overlapsPlayers(activePlayers)) {
          this.active = false;
          this.pendingActivation = true;
          this.activationDelayRemaining = Math.max(this.warningDuration, 0.6);
        }
      }

      let cycleActive = true;
      let cycleWarning = false;
      if (this.cycle) {
        const phase = this._getCyclePhase();
        cycleActive = phase < this.cycle.activeDuration;
        const period = this.cycle.activeDuration + this.cycle.inactiveDuration;
        const timeToChange = cycleActive
          ? this.cycle.activeDuration - phase
          : period - phase;
        cycleWarning = timeToChange <= this.warningDuration;
      }

      if (this.pendingActivation) {
        if (this._overlapsPlayers(activePlayers)) {
          this.activationDelayRemaining = Math.max(
            this.activationDelayRemaining,
            this.warningDuration
          );
        } else {
          this.activationDelayRemaining = Math.max(0, this.activationDelayRemaining - dt);
          if (this.activationDelayRemaining === 0) {
            this.pendingActivation = false;
          }
        }
      }

      const shouldBeActive = this.enabled && !this.pendingActivation && cycleActive;
      if (shouldBeActive && !this.active && this._overlapsPlayers(activePlayers)) {
        this.warning = true;
      } else {
        this.active = shouldBeActive;
        this.warning = this.enabled && (this.pendingActivation || cycleWarning);
      }
      if (!this.enabled) {
        this.active = false;
        this.warning = false;
      }
      this.dx = this.x - previousX;
      this.dy = this.y - previousY;
    }
  }

  /**
   * Owns level geometry, switch triggers, and per-frame platform updates.
   */
  class LevelLayout {
    constructor({
      id,
      name,
      levelNumber,
      floor,
      platforms,
      obstacles,
      walls,
      stageGeometry,
      switches,
      switchPuzzle,
      hazards,
      checkpoints,
      items,
      finishGate,
      timeLimit,
      instructions,
    }) {
      this.id = id;
      this.name = name || id;
      this.levelNumber = levelNumber === undefined ? null : levelNumber;
      this.instructions = instructions || '';
      this.floor = floor;
      this.platforms = (platforms || []).map((platform) =>
        platform instanceof Platform ? platform : new Platform(platform)
      );
      this.hazards = (hazards || []).map((hazard) =>
        hazard instanceof Hazard ? hazard : new Hazard(hazard)
      );
      this.checkpoints = (checkpoints || []).map((checkpoint) => ({ ...checkpoint }));
      for (const checkpoint of this.checkpoints) {
        if (![checkpoint.x, checkpoint.y, checkpoint.width, checkpoint.height].every(Number.isFinite) ||
            checkpoint.width <= 0 || checkpoint.height <= 0 ||
            (checkpoint.spawnX !== undefined && !Number.isFinite(checkpoint.spawnX)) ||
            (checkpoint.spawnY !== undefined && !Number.isFinite(checkpoint.spawnY))) {
          throw new Error(`Checkpoint "${checkpoint.id}" requires valid bounds and spawn position.`);
        }
        checkpoint.activated = Boolean(checkpoint.activated);
      }
      this.items = (items || []).map((item) => ({
        ...item,
        points: item.points === undefined ? 150 : item.points,
        collected: Boolean(item.collected),
      }));
      const itemIds = new Set();
      for (const item of this.items) {
        if (typeof item.id !== 'string' ||
            item.id.trim() === '' ||
            itemIds.has(item.id) ||
            ![item.x, item.y, item.width, item.height, item.points].every(Number.isFinite) ||
            item.width <= 0 ||
            item.height <= 0 ||
            !Number.isInteger(item.points) ||
            item.points <= 0) {
          throw new Error('Collectible items require unique ids, valid bounds, and positive integer points.');
        }
        itemIds.add(item.id);
      }
      this.obstacles = (obstacles || []).map((item) => ({ ...item }));
      this.walls = (walls || []).map((item) => ({ ...item }));
      this.stageGeometry = (stageGeometry || []).map((item) => ({ ...item }));
      this.transformableGeometry = [
        ...this.platforms,
        ...this.obstacles,
        ...this.walls,
        ...this.stageGeometry,
      ];
      this.transformationScratch = {};
      this.transformationCandidateBounds = {};
      this.transformationOtherBounds = {};
      for (const geometry of [...this.obstacles, ...this.walls, ...this.stageGeometry]) {
        geometry.rotation = geometry.rotation || 0;
        geometry.renderOpacity = geometry.enabled === false ? 0 : 1;
        geometry.transform = null;
        geometry.transformFlash = 0;
      }
      this.switches = (switches || []).map((item, index) => ({
        ...item,
        label: item.label || String(index + 1),
        activated: Boolean(item.activated),
        locked: Boolean(item.requires && item.requires.length && !item.activated),
        targets: item.targets || [],
      }));
      this.activationCount = this.switches.filter((item) => item.activated).length;
      this.switchPuzzle = switchPuzzle
        ? {
          ...switchPuzzle,
          sequence: Array.isArray(switchPuzzle.sequence)
            ? switchPuzzle.sequence.slice()
            : switchPuzzle.sequence,
          passThrough: Array.isArray(switchPuzzle.passThrough)
            ? switchPuzzle.passThrough.map((rule) => ({ ...rule }))
            : switchPuzzle.passThrough || [],
          resetOnWrongActivation: switchPuzzle.resetOnWrongActivation !== false,
          wrongActivationPenaltySeconds: switchPuzzle.wrongActivationPenaltySeconds === undefined
            ? 0
            : switchPuzzle.wrongActivationPenaltySeconds,
        }
        : null;
      this._validateSwitchPuzzle();
      this._updateSwitchPuzzleState();
      this.finishGate = finishGate ? { ...finishGate } : null;
      if (this.finishGate &&
          (![this.finishGate.x, this.finishGate.y, this.finishGate.width, this.finishGate.height]
            .every(Number.isFinite) ||
            this.finishGate.width <= 0 ||
            this.finishGate.height <= 0)) {
        throw new Error('Finish gate requires valid bounds.');
      }
      this.completed = false;
      this.timeLimit = timeLimit === undefined ? null : timeLimit;
      if (this.timeLimit !== null && (!Number.isFinite(this.timeLimit) || this.timeLimit <= 0)) {
        throw new Error('Level countdown must be a positive number of seconds.');
      }
      this.timeRemaining = this.timeLimit;
      this.initialSwitchPuzzleState = this.switchPuzzle
        ? this._captureSwitchPuzzleState()
        : null;
    }

    _validateSwitchPuzzle() {
      if (!this.switchPuzzle) {
        return;
      }

      const { sequence, resetOnWrongActivation, wrongActivationPenaltySeconds } =
        this.switchPuzzle;
      const switchIds = this.switches.map((switchObject) => switchObject.id);
      if (!Array.isArray(sequence) ||
          sequence.length !== this.switches.length ||
          new Set(switchIds).size !== switchIds.length ||
          new Set(sequence).size !== sequence.length ||
          sequence.some((switchId) =>
            typeof switchId !== 'string' ||
            switchId.trim() === '' ||
            !switchIds.includes(switchId)
          )) {
        throw new Error('Switch puzzle sequence must contain every switch exactly once.');
      }
      if (!Number.isFinite(wrongActivationPenaltySeconds) ||
          wrongActivationPenaltySeconds < 0 ||
          (!resetOnWrongActivation && wrongActivationPenaltySeconds === 0)) {
        throw new Error('Switch puzzle mistakes require a reset or a positive time penalty.');
      }
      if (this.activationCount !== 0) {
        throw new Error('Switch puzzle sequences must start with all switches inactive.');
      }

      const sequencePositions = new Map(
        sequence.map((switchId, index) => [switchId, index])
      );
      if (!Array.isArray(this.switchPuzzle.passThrough)) {
        throw new Error('Switch puzzle pass-through rules must be an array.');
      }
      for (const rule of this.switchPuzzle.passThrough) {
        const switchPosition = rule && sequencePositions.get(rule.switchId);
        const expectedPosition = rule && sequencePositions.get(rule.whileExpected);
        if (switchPosition === undefined ||
            expectedPosition === undefined ||
            switchPosition <= expectedPosition ||
            !['left', 'right'].includes(rule.direction)) {
          throw new Error('Switch puzzle pass-through rules must describe a later switch and direction.');
        }
      }
      for (const switchObject of this.switches) {
        const switchPosition = sequencePositions.get(switchObject.id);
        if (switchObject.requires !== undefined && !Array.isArray(switchObject.requires)) {
          throw new Error(`Switch "${switchObject.id}" requirements must be an array.`);
        }
        if (!Array.isArray(switchObject.targets)) {
          throw new Error(`Switch "${switchObject.id}" targets must be an array.`);
        }
        for (const requiredId of switchObject.requires || []) {
          const requiredPosition = sequencePositions.get(requiredId);
          if (requiredPosition === undefined || requiredPosition >= switchPosition) {
            throw new Error(
              `Switch "${switchObject.id}" requires a switch that is not earlier in its sequence.`
            );
          }
        }
        for (const target of switchObject.targets) {
          if (!target || typeof target.type !== 'string' || typeof target.id !== 'string') {
            throw new Error(`Switch "${switchObject.id}" contains an invalid target.`);
          }
          const targetsByType = {
            platform: this.platforms,
            obstacle: this.obstacles,
            wall: this.walls,
            stage: this.stageGeometry,
            hazard: this.hazards,
          };
          if (!targetsByType[target.type] ||
              !targetsByType[target.type].some((object) => object.id === target.id)) {
            throw new Error(
              `Switch "${switchObject.id}" references an unavailable target "${target.type}:${target.id}".`
            );
          }
        }
      }
    }

    _updateSwitchPuzzleState() {
      const nextSwitchId = this.getNextSwitchId();
      for (const switchObject of this.switches) {
        const requirementsMet = !switchObject.requires ||
          switchObject.requires.every((requiredId) =>
            this.switches.some((item) => item.id === requiredId && item.activated)
          );
        switchObject.nextInSequence = Boolean(
          this.switchPuzzle && switchObject.id === nextSwitchId
        );
        switchObject.locked = !switchObject.activated && (
          !requirementsMet ||
          Boolean(this.switchPuzzle && switchObject.id !== nextSwitchId)
        );
      }
    }

    getNextSwitchId() {
      return this.switchPuzzle
        ? this.switchPuzzle.sequence[this.activationCount] || null
        : null;
    }

    _captureSwitchPuzzleState() {
      const objects = [
        ...this.platforms,
        ...this.hazards,
        ...this.obstacles,
        ...this.walls,
        ...this.stageGeometry,
      ];
      const capture = (object) => ({ object, state: { ...object } });
      return {
        objects: objects.map(capture),
        switches: this.switches.map(capture),
        checkpoints: this.checkpoints.map(capture),
      };
    }

    _restoreSwitchPuzzleObjects(snapshots) {
      for (const { object, state } of snapshots) {
        for (const key of Object.keys(object)) {
          if (!Object.prototype.hasOwnProperty.call(state, key)) {
            delete object[key];
          }
        }
        Object.assign(object, state);
      }
    }

    resetSwitchPuzzle() {
      if (!this.switchPuzzle || !this.initialSwitchPuzzleState) {
        return false;
      }

      const initialState = this.initialSwitchPuzzleState;
      this._restoreSwitchPuzzleObjects(initialState.objects);
      this._restoreSwitchPuzzleObjects(initialState.switches);
      this._restoreSwitchPuzzleObjects(initialState.checkpoints);
      this.activationCount = 0;
      this.completed = false;
      this._updateSwitchPuzzleState();
      return true;
    }

    update(dt, players) {
      const activePlayers = players || [];
      for (const hazard of this.hazards) {
        hazard.update(dt, activePlayers);
      }
      for (const platform of this.platforms) {
        platform.update(dt, this.switches);
        if (
          platform.type === 'switch' &&
          platform.enabled !== platform.switchActive &&
          !platform.transform
        ) {
          this._queueTransformation(platform, { enabled: platform.switchActive }, 0.8);
        }
      }
      this.updateTransformations(dt, activePlayers);
      for (const switchObject of this.switches) {
        if (switchObject.activationFlash > 0) {
          switchObject.activationFlash = Math.max(0, switchObject.activationFlash - dt);
        }
      }
    }

    updateTransformations(dt, players) {
      const activePlayers = players || [];
      for (const object of this.transformableGeometry) {
        this._updateTransformation(object, dt, activePlayers);
      }
    }

    getActiveHazards() {
      const active = this.hazards.filter((hazard) => hazard.enabled && hazard.active);
      for (const platform of this.platforms) {
        if (platform.dangerous && platform.enabled && !platform.destroyed) {
          active.push(platform);
        }
      }
      for (const obstacle of this.obstacles) {
        if (obstacle.damageOnContact && obstacle.enabled !== false && !obstacle.destroyed) {
          active.push(obstacle);
        }
      }
      return active;
    }

    resetDynamicStateForRespawn(players) {
      for (const platform of this.platforms) {
        platform.resetForRespawn();
      }
      for (const hazard of this.hazards) {
        hazard.resetForRespawn(players || []);
      }
    }

    /**
     * Activates switches only when a player crosses the trigger's center line.
     * A switch is one-shot by default and cannot activate again after crossing.
     * @param {object} player
     * @param {number} previousX
     * @returns {{ activated: Array<object>, incorrect: object|null }}
     */
    processSwitchCrossings(player, previousX, players) {
      const result = { activated: [], incorrect: null };
      for (const switchObject of this.switches) {
        if (switchObject.activated || switchObject.enabled === false) {
          continue;
        }

        const triggerX = switchObject.x + switchObject.width / 2;
        const previousCenter = previousX + player.width / 2;
        const currentCenter = player.x + player.width / 2;
        const crossedRight = previousCenter <= triggerX && currentCenter > triggerX;
        const crossedLeft = previousCenter >= triggerX && currentCenter < triggerX;
        const triggerY = switchObject.triggerY === undefined
          ? switchObject.y
          : switchObject.triggerY;
        const triggerHeight = switchObject.triggerHeight === undefined
          ? switchObject.height
          : switchObject.triggerHeight;
        const intersectsVertically =
          player.y < triggerY + triggerHeight &&
          player.y + player.height > triggerY;

        if (!(crossedRight || crossedLeft) || !intersectsVertically) {
          continue;
        }

        const requirementsMet = !switchObject.requires ||
          switchObject.requires.every((requiredId) =>
            this.switches.some((item) => item.id === requiredId && item.activated)
          );
        const expectedSwitchId = this.getNextSwitchId();
        if (this.switchPuzzle &&
            (switchObject.id !== expectedSwitchId || !requirementsMet)) {
          const direction = crossedRight ? 'right' : 'left';
          const mayPassThrough = this.switchPuzzle.passThrough.some((rule) =>
            rule.switchId === switchObject.id &&
            rule.whileExpected === expectedSwitchId &&
            rule.direction === direction
          );
          if (mayPassThrough) {
            continue;
          }
          result.incorrect = { switchObject, expectedSwitchId };
          break;
        }
        if (!requirementsMet) {
          continue;
        }

        switchObject.activated = true;
        switchObject.activationFlash = 0.6;
        this.activationCount += 1;
        this._applySwitchTargets(switchObject.targets, players || [player]);
        this._updateSwitchPuzzleState();
        result.activated.push(switchObject);
      }
      return result;
    }

    _applySwitchTargets(targets, players) {
      const groups = {
        platform: this.platforms,
        obstacle: this.obstacles,
        wall: this.walls,
        stage: this.stageGeometry,
        hazard: this.hazards,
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
        const transform = { ...(target.transform || {}) };
        const action = target.action || 'toggle';
        if (action === 'enable') {
          transform.enabled = true;
        } else if (action === 'disable') {
          transform.enabled = false;
        } else if (action === 'toggle') {
          transform.enabled = object.enabled === false;
        } else if (action === 'destroy') {
          transform.destroyed = true;
          transform.enabled = false;
        } else if (action === 'move') {
          if (!target.transform) {
            throw new Error(`Switch target "${target.type}:${target.id}" requires a transform.`);
          }
        } else if (!target.transform) {
          throw new Error(`Unknown switch target action "${action}".`);
        }
        if (target.type === 'hazard' && transform.enabled !== undefined) {
          if (transform.destroyed) {
            object.destroy();
          } else if (transform.enabled) {
            object.requestActivation(target.warningDuration);
          } else {
            object.disable();
          }
          continue;
        }
        if (target.type === 'hazard') {
          throw new Error(`Hazard switch target "${target.id}" must enable, disable, or destroy.`);
        }
        this._queueTransformation(object, transform, target.duration || 0.9);
        object.pendingTransformationPlayers = players;
      }
    }

    _queueTransformation(object, transform, duration) {
      const current = {
        x: object.x,
        y: object.y,
        width: object.width,
        height: object.height,
        rotation: object.rotation || 0,
        opacity: object.renderOpacity === undefined
          ? object.enabled === false ? 0 : 1
          : object.renderOpacity,
      };
      const target = { ...current, ...transform };
      const targetEnabled = transform.enabled === undefined
        ? object.enabled !== false
        : transform.enabled;
      const targetDestroyed = Boolean(transform.destroyed);
      target.opacity = !targetEnabled || targetDestroyed
        ? 0
        : transform.opacity === undefined ? 1 : transform.opacity;

      object.transform = {
        from: current,
        to: target,
        elapsed: 0,
        duration: Math.max(0.01, duration),
      };
      object.transformFlash = 0.55;

      if (!targetEnabled || targetDestroyed) {
        if (typeof object.disable === 'function') {
          object.disable();
        } else {
          object.enabled = false;
        }
      } else if (object.enabled === false) {
        object._pendingEnable = true;
      }
      object._transitionTargetEnabled = targetEnabled;
      object._transitionTargetDestroyed = targetDestroyed;
      if (targetDestroyed) {
        object._destroyAfterTransform = true;
      }
    }

    _getSolidGeometry() {
      return this.transformableGeometry;
    }

    _updateTransformation(object, dt, players) {
      object.transformFlash = Math.max(0, (object.transformFlash || 0) - dt);
      if (!object.transform) {
        return;
      }

      const previousX = object.x;
      const previousY = object.y;
      const transition = object.transform;
      const nextElapsed = Math.min(transition.duration, transition.elapsed + dt);
      const linear = nextElapsed / transition.duration;
      const progress = linear * linear * (3 - 2 * linear);
      const next = this.transformationScratch;
      for (const key of ['x', 'y', 'width', 'height', 'rotation', 'opacity']) {
        next[key] = transition.from[key] + (transition.to[key] - transition.from[key]) * progress;
      }
      const candidate = this._collisionBounds(next, this.transformationCandidateBounds);
      const targetIsEnabled = object._transitionTargetEnabled &&
        !object._transitionTargetDestroyed;
      let candidateWouldTrap = false;
      let candidateWouldOverlap = false;
      if (targetIsEnabled) {
        for (const player of players) {
          if (player && this._intersects(candidate, player)) {
            candidateWouldTrap = true;
            break;
          }
        }
        if (!candidateWouldTrap) {
          for (const solid of this._getSolidGeometry()) {
            if (solid === object || solid.enabled === false || solid.destroyed) {
              continue;
            }
            if (this._intersects(
              candidate,
              this._collisionBounds(solid, this.transformationOtherBounds)
            )) {
              candidateWouldOverlap = true;
              break;
            }
          }
        }
      }

      if (!candidateWouldTrap && !candidateWouldOverlap) {
        object.x = next.x;
        object.y = next.y;
        object.width = next.width;
        object.height = next.height;
        object.rotation = next.rotation;
        object.renderOpacity = next.opacity;
        transition.elapsed = nextElapsed;
        if (targetIsEnabled) {
          object.enabled = true;
        }
      }

      object.dx = object.x - previousX;
      object.dy = object.y - previousY;

      if (transition.elapsed >= transition.duration) {
        Object.assign(object, transition.to);
        object.renderOpacity = transition.to.opacity;
        object.enabled = targetIsEnabled;
        object.destroyed = this._transitionTargetDestroyed;
        if (object._destroyAfterTransform && typeof object.destroy === 'function') {
          object.destroy();
        } else if (object._destroyAfterTransform) {
          object.destroyed = true;
          object.enabled = false;
        }
        object.transform = null;
        object._pendingEnable = false;
        object._destroyAfterTransform = false;
        object._transitionTargetEnabled = false;
        object._transitionTargetDestroyed = false;
        object.dx = object.x - previousX;
        object.dy = object.y - previousY;
      }
    }

    _collisionBounds(object, bounds) {
      const rotation = object.rotation || 0;
      const width = Math.abs(Math.cos(rotation)) * object.width +
        Math.abs(Math.sin(rotation)) * object.height;
      const height = Math.abs(Math.sin(rotation)) * object.width +
        Math.abs(Math.cos(rotation)) * object.height;
      bounds.x = object.x + (object.width - width) / 2;
      bounds.y = object.y + (object.height - height) / 2;
      bounds.width = width;
      bounds.height = height;
      return bounds;
    }

    _intersects(a, b) {
      return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
      );
    }

    static getCollisionBounds(object) {
      const rotation = object.rotation || 0;
      const width = Math.abs(Math.cos(rotation)) * object.width +
        Math.abs(Math.sin(rotation)) * object.height;
      const height = Math.abs(Math.sin(rotation)) * object.width +
        Math.abs(Math.cos(rotation)) * object.height;
      const centerX = object.x + object.width / 2;
      const centerY = object.y + object.height / 2;
      return {
        ...object,
        x: centerX - width / 2,
        y: centerY - height / 2,
        width,
        height,
      };
    }
  }

  SwitchRunner.Platform = Platform;
  SwitchRunner.Hazard = Hazard;
  SwitchRunner.LevelLayout = LevelLayout;
  window.SwitchRunner = SwitchRunner;
})();
