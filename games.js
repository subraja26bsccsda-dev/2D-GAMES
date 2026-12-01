(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};
  const {
    CONFIG,
    CanvasManager,
    TitleScreen,
    GameRenderer,
    Player,
    CollisionSystem,
    LevelLayout,
  } = SwitchRunner;

  const createDemoLevel = () => new LevelLayout({
    id: 'switch-runner-training',
    name: 'LEVEL 1 // SWITCH BASICS',
    floor: Object.freeze({ x: 0, y: 593, width: CONFIG.WIDTH, height: CONFIG.HEIGHT - 593 }),
    switches: [
      {
        id: 'training-switch-1',
        label: '1',
        x: 325,
        y: 570,
        width: 62,
        height: 18,
        triggerY: 350,
        triggerHeight: 243,
        color: CONFIG.THEME.primaryCyan,
        targets: [{
          type: 'stage',
          id: 'trail-platform-1',
          action: 'enable',
          duration: 0.55,
          transform: { x: 205, y: 485 },
        }],
      },
      {
        id: 'training-switch-2',
        label: '2',
        x: 635,
        y: 570,
        width: 62,
        height: 18,
        triggerY: 350,
        triggerHeight: 243,
        color: CONFIG.THEME.secondaryMagenta,
        targets: [{
          type: 'stage',
          id: 'trail-platform-2',
          action: 'enable',
          duration: 0.55,
          transform: { x: 535, y: 485 },
        }],
      },
      {
        id: 'training-switch-3',
        label: '3',
        x: 945,
        y: 570,
        width: 62,
        height: 18,
        triggerY: 350,
        triggerHeight: 243,
        color: '#ffb347',
        targets: [{
          type: 'stage',
          id: 'trail-platform-3',
          action: 'enable',
          duration: 0.55,
          transform: { x: 845, y: 485 },
        }, {
          type: 'wall',
          id: 'finish-gate-wall',
          action: 'disable',
          duration: 0.55,
        }],
      },
    ],
    obstacles: [],
    walls: [{
      id: 'finish-gate-wall',
      x: 1172,
      y: 470,
      width: 20,
      height: 123,
      color: CONFIG.THEME.secondaryMagenta,
    }],
    stageGeometry: [
      {
        id: 'trail-platform-1',
        x: 205,
        y: 485,
        width: 105,
        height: 16,
        color: CONFIG.THEME.primaryCyan,
        enabled: false,
      },
      {
        id: 'trail-platform-2',
        x: 535,
        y: 485,
        width: 105,
        height: 16,
        color: CONFIG.THEME.secondaryMagenta,
        enabled: false,
      },
      {
        id: 'trail-platform-3',
        x: 845,
        y: 485,
        width: 105,
        height: 16,
        color: '#ffb347',
        enabled: false,
      },
    ],
    platforms: [
      { id: 'jump-platform-1', x: 410, y: 485, width: 110, height: 16, color: CONFIG.THEME.primaryCyan },
      { id: 'jump-platform-2', x: 720, y: 485, width: 110, height: 16, color: CONFIG.THEME.secondaryMagenta },
      { id: 'jump-platform-3', x: 1040, y: 485, width: 110, height: 16, color: '#ffb347' },
    ],
    hazards: [],
    checkpoints: [],
    finishGate: { x: 1172, y: 470, width: 76, height: 123 },
  });

  const LEVEL_TIME_LIMITS = Object.freeze({
    2: 90,
    3: 65,
    4: 45,
  });

  const createTimedLevel = (levelNumber) => {
    const switchPositionsByLevel = {
      2: [245, 490, 735, 980],
      3: [205, 405, 605, 805, 1005],
      4: [175, 345, 515, 685, 855, 1025],
    };
    const switchPositions = switchPositionsByLevel[levelNumber];
    if (!switchPositions) {
      throw new Error(`Unsupported timed level "${levelNumber}".`);
    }
    const precisionRun = levelNumber === 3;
    const stageY = switchPositions.map((_, index) =>
      precisionRun ? 250 : [475, 450, 440, 455][index % 4]
    );
    const stageGeometry = switchPositions.map((x, index) => ({
      id: `shift-platform-${index + 1}`,
      x: x + 65,
      y: stageY[index],
      width: 100,
      height: 16,
      color: [CONFIG.THEME.primaryCyan, CONFIG.THEME.secondaryMagenta, '#ffb347', '#76a8ff'][index],
    }));
    const precisionSwitchEffects = [
      [
        { type: 'wall', id: 'precision-bulkhead-1', action: 'disable' },
        { type: 'platform', id: 'precision-narrow-1', action: 'enable', duration: 0.25 },
        { type: 'hazard', id: 'precision-time-trap', action: 'disable' },
      ],
      [
        { type: 'wall', id: 'precision-bulkhead-2', action: 'disable' },
        { type: 'platform', id: 'precision-disappearing-1', action: 'enable', duration: 0.25 },
        { type: 'hazard', id: 'precision-moving-spike', action: 'enable', warningDuration: 0.7 },
      ],
      [
        { type: 'wall', id: 'precision-bulkhead-3', action: 'disable' },
        { type: 'platform', id: 'precision-narrow-2', action: 'enable', duration: 0.25 },
        { type: 'hazard', id: 'precision-crusher-block', action: 'enable', warningDuration: 0.8 },
      ],
      [
        { type: 'wall', id: 'precision-bulkhead-4', action: 'disable' },
        { type: 'platform', id: 'precision-disappearing-2', action: 'enable', duration: 0.25 },
        { type: 'hazard', id: 'precision-crusher-block', action: 'disable' },
        { type: 'hazard', id: 'precision-time-trap', action: 'enable', warningDuration: 0.7 },
      ],
      [],
    ];
    const precisionPlatforms = precisionRun
      ? [
        {
          id: 'precision-narrow-1',
          type: 'static',
          x: 430,
          y: 505,
          width: 58,
          height: 12,
          oneWay: true,
          enabled: false,
          color: CONFIG.THEME.primaryCyan,
        },
        {
          id: 'precision-disappearing-1',
          type: 'disappearing',
          x: 640,
          y: 500,
          width: 64,
          height: 14,
          disappearDelay: 0.7,
          respawnDelay: 1.4,
          enabled: false,
          color: CONFIG.THEME.secondaryMagenta,
        },
        {
          id: 'precision-narrow-2',
          type: 'static',
          x: 830,
          y: 505,
          width: 54,
          height: 12,
          oneWay: true,
          enabled: false,
          color: '#ffb347',
        },
        {
          id: 'precision-disappearing-2',
          type: 'disappearing',
          x: 1020,
          y: 500,
          width: 66,
          height: 14,
          disappearDelay: 0.65,
          respawnDelay: 1.5,
          enabled: false,
          color: '#76a8ff',
        },
      ]
      : [];
    const precisionWalls = precisionRun
      ? [330, 530, 730, 930].map((x, index) => ({
        id: `precision-bulkhead-${index + 1}`,
        x,
        y: 535,
        width: 22,
        height: 58,
        color: CONFIG.THEME.secondaryMagenta,
      }))
      : [];
    const switches = switchPositions.map((x, index) => {
      const targets = [{
        type: 'stage',
        id: stageGeometry[index].id,
        action: 'move',
        duration: 0.65,
        transform: {
          x: x - 112,
          y: stageY[index],
        },
      }];
      if (precisionRun) {
        targets.push(...precisionSwitchEffects[index]);
      }
      return {
        id: `relay-switch-${index + 1}`,
        label: String(index + 1),
        x,
        y: 570,
        width: 62,
        height: 18,
        triggerY: 350,
        triggerHeight: 243,
        color: stageGeometry[index].color,
        targets,
      };
    });
    switches[switches.length - 1].targets.push({
      type: 'wall',
      id: 'relay-finish-gate',
      action: 'disable',
      duration: 0.65,
    });

    const movingPlatformStarts = levelNumber === 2
      ? [{ x: 395 }, { x: 820 }]
      : levelNumber === 3
        ? [{ x: 330 }, { x: 700 }, { x: 980 }]
        : [{ x: 275 }, { x: 545 }, { x: 815 }, { x: 1060 }];
    const movingPlatformY = precisionRun ? 285 : 405;
    const movingPlatforms = movingPlatformStarts.map((start, index) => ({
      id: `relay-lift-${index + 1}`,
      type: 'moving',
      x: start.x,
      y: movingPlatformY,
      width: levelNumber === 4 ? 88 : 105,
      height: 16,
      color: '#76a8ff',
      speed: 50 + levelNumber * 5 + index * 3,
      path: [
        { x: start.x, y: movingPlatformY },
        { x: start.x + 45, y: movingPlatformY + 15 },
      ],
    }));
    const hazardSpikes = switchPositions.slice(0, -1).map((x, index) => ({
      id: `relay-spikes-${index + 1}`,
      type: 'spike',
      x: x + 100,
      y: 574,
      width: levelNumber === 4 ? 48 : 54,
      height: 19,
      damage: 1,
    }));
    const movingHazards = precisionRun
      ? [325, 520, 720, 920].map((x, index) => ({
        id: `precision-sentinel-${index + 1}`,
        type: 'moving',
        x,
        y: 535,
        width: 28,
        height: 30,
        color: '#ffb347',
        damage: 1,
        speed: 74 + index * 4,
        path: [{ x, y: 535 }, { x: x + 55, y: 535 }],
      }))
      : Array.from({ length: levelNumber - 1 }, (_, index) => {
        const x = switchPositions[index + 1] + 35;
        const y = index % 2 === 0 ? 435 : 420;
        return {
          id: `relay-sentinel-${index + 1}`,
          type: 'moving',
          x,
          y,
          width: 30,
          height: 28,
          color: '#ffb347',
          damage: 1,
          speed: 65 + levelNumber * 3,
          path: [{ x, y }, { x: x + 65, y }],
        };
      });
    const precisionHazards = precisionRun
      ? [
        {
          id: 'precision-moving-spike',
          type: 'spike',
          x: 490,
          y: 520,
          width: 42,
          height: 16,
          damage: 1,
          enabled: false,
          speed: 82,
          movementPattern: 'pingPong',
          path: [{ x: 490, y: 520 }, { x: 540, y: 520 }],
        },
        {
          id: 'precision-crusher-block',
          type: 'block',
          x: 710,
          y: 475,
          width: 30,
          height: 34,
          damage: 1,
          enabled: false,
          speed: 68,
          movementPattern: 'pingPong',
          path: [{ x: 710, y: 475 }, { x: 710, y: 520 }],
        },
        {
          id: 'precision-time-trap',
          type: 'timeTrap',
          x: 930,
          y: 535,
          width: 42,
          height: 38,
          damage: 1,
          speed: 60,
          movementPattern: 'loop',
          path: [{ x: 930, y: 535 }, { x: 975, y: 535 }],
          cycle: {
            activeDuration: 1.2,
            inactiveDuration: 2.4,
            offset: 0.2,
          },
          warningDuration: 0.6,
        },
      ]
      : [];
    const checkpoints = precisionRun
      ? [
        { id: 'precision-checkpoint-1', x: 465, y: 460, width: 24, height: 45, spawnX: 495 },
        { id: 'precision-checkpoint-2', x: 865, y: 460, width: 24, height: 45, spawnX: 895 },
      ]
      : switchPositions
        .filter((_, index) => index > 0 && index % 2 === 0)
        .map((x, index) => ({
          id: `relay-checkpoint-${index + 1}`,
          x: x - 20,
          y: 548,
          width: 24,
          height: 45,
          spawnX: x + 8,
        }));

    return new LevelLayout({
      id: 'switch-runner-relay',
      name: precisionRun
        ? 'LEVEL 3 // PRECISION RUN'
        : `LEVEL ${levelNumber} // SHIFTING RELAY`,
      levelNumber,
      floor: Object.freeze({ x: 0, y: 593, width: CONFIG.WIDTH, height: CONFIG.HEIGHT - 593 }),
      instructions: precisionRun
        ? 'TIME EACH JUMP // USE SWITCHES TO OPEN BULKHEADS // DISAPPEARING PLATFORMS RESET'
        : `RUN THROUGH ${switchPositions.length} SWITCHES // TIME YOUR JUMPS // REACH THE GATE BEFORE TIME RUNS OUT`,
      timeLimit: LEVEL_TIME_LIMITS[levelNumber],
      switches,
      platforms: [...movingPlatforms, ...precisionPlatforms],
      stageGeometry,
      hazards: [...hazardSpikes, ...movingHazards, ...precisionHazards],
      checkpoints,
      walls: [...precisionWalls, {
        id: 'relay-finish-gate',
        x: 1170,
        y: 470,
        width: 20,
        height: 123,
        color: CONFIG.THEME.secondaryMagenta,
      }],
      finishGate: { x: 1170, y: 470, width: 78, height: 123 },
    });
  };

  /**
   * Main application controller for Switch Runner.
   * Coordinates initialization, game state, input events, and the render loop.
   */
  class SwitchRunnerGame {
    /**
     * @param {string} canvasId
     */
    constructor(canvasId) {
      this.canvasManager = new CanvasManager(canvasId);
      this.ctx = this.canvasManager.ctx;
      this.titleScreen = new TitleScreen();
      this.renderer = new GameRenderer();
      this.collisionSystem = new CollisionSystem();
      this.level = createDemoLevel();
      this.players = [
        new Player({
          x: 90,
          groundY: 593,
          width: 48,
          height: 88,
          speed: 300,
          color: CONFIG.THEME.primaryCyan,
        }),
        new Player({
          x: 150,
          groundY: 593,
          width: 42,
          height: 73,
          speed: 280,
          color: CONFIG.THEME.secondaryMagenta,
        }),
      ];
      this.scene = this.level;
      this.scene.players = this.players;
      this.tutorial = {
        guided: true,
        startPositions: this.players.map((player) => player.x),
        movementComplete: false,
        jumpComplete: false,
        switchMechanicComplete: false,
        hint: {
          title: 'MOVE',
          message: 'Press A / D or LEFT / RIGHT to run.',
        },
        toast: null,
        toastTimer: 0,
      };
      this.scene.tutorial = this.tutorial;
      this.pressedKeys = new Set();
      this.elapsed = 0;
      this.audioContext = null;
      this.state = CONFIG.STATES.TITLE;
      this.lastTimestamp = 0;
      this.rafId = null;

      this._bindEvents();
    }

    /**
     * Starts the main requestAnimationFrame loop.
     */
    start() {
      if (this.rafId !== null) {
        return;
      }
      this.lastTimestamp = performance.now();
      const tick = (timestamp) => {
        const rawDt = (timestamp - this.lastTimestamp) / 1000;
        this.lastTimestamp = timestamp;
        const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DELTA_SECONDS);

        this.update(dt);
        this.render();

        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    }

    /**
     * Updates the active game screen/state.
     * @param {number} dt
     */
    update(dt) {
      if (this.state === CONFIG.STATES.TITLE) {
        this.titleScreen.update(dt);
      } else if (this.state === CONFIG.STATES.READY) {
        this.elapsed += dt;
        if (this.level.timeRemaining !== null) {
          this.level.timeRemaining = Math.max(0, this.level.timeRemaining - dt);
          if (this.level.timeRemaining === 0) {
            this.state = CONFIG.STATES.FAILED;
            this.pressedKeys.clear();
            return;
          }
        }
        this.level.update(dt, this.players);
        const input = {
          left: this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft'),
          right: this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight'),
          jump: this.pressedKeys.has('Space'),
        };
        for (const player of this.players) {
          const previousX = player.x;
          player.update(dt, input, this.collisionSystem, this.scene);
          const activatedSwitches = this.level.processSwitchCrossings(
            player,
            previousX,
            this.players
          );
          for (const switchObject of activatedSwitches) {
            this._playSwitchSound();
            this._onSwitchActivated(switchObject);
          }
          this._updatePlayerCheckpoint(player);
          this._resolvePlayerHazards(player);
          if (this._checkFinish(player)) {
            break;
          }
        }
        this._updateTutorial(dt);
      } else if (this.state === CONFIG.STATES.COMPLETE) {
        this._updateTutorial(dt);
      }
    }

    _updateTutorial(dt) {
      if (this.tutorial.toastTimer > 0) {
        this.tutorial.toastTimer = Math.max(0, this.tutorial.toastTimer - dt);
        if (this.tutorial.toastTimer === 0) {
          this.tutorial.toast = null;
        }
      }

      if (!this.tutorial.guided) {
        return;
      }

      if (!this.tutorial.movementComplete &&
          this.players.some((player, index) =>
            Math.abs(player.x - this.tutorial.startPositions[index]) >= 24
          )) {
        this.tutorial.movementComplete = true;
      }
      if (!this.tutorial.jumpComplete &&
          this.players.some((player) => !player.isGrounded && player.velocity.y < 0)) {
        this.tutorial.jumpComplete = true;
      }

      const firstSwitch = this.level.switches[0];
      const approachingFirstSwitch = firstSwitch && this.players.some((player) =>
        player.x + player.width >= firstSwitch.x - 52
      );
      if (this.level.switches[0] && this.level.switches[0].activated) {
        this.tutorial.switchMechanicComplete = true;
      }

      if (!this.tutorial.movementComplete) {
        this.tutorial.hint = {
          title: 'MOVE',
          message: 'Press A / D or LEFT / RIGHT to run.',
        };
      } else if (approachingFirstSwitch && !this.tutorial.switchMechanicComplete) {
        this.tutorial.hint = {
          title: 'SWITCH MECHANIC',
          message: 'Run through each numbered switch to reshape the route behind you.',
        };
      } else if (!this.tutorial.jumpComplete && !this.tutorial.switchMechanicComplete) {
        this.tutorial.hint = {
          title: 'JUMP',
          message: 'Press SPACE to reach the raised platforms.',
        };
      } else {
        this.tutorial.hint = null;
      }
    }

    _onSwitchActivated(switchObject) {
      const switchNumber = this.level.switches.indexOf(switchObject) + 1;
      const isLastSwitch = this.level.activationCount === this.level.switches.length;
      if (this.tutorial.guided) {
        this.tutorial.switchMechanicComplete = true;
      }
      let message = 'A new platform appeared behind you.';
      if (isLastSwitch) {
        message = 'Gate open! Run to the finish.';
      } else if (this.level.levelNumber === 3) {
        message = 'Bulkhead open. Watch the newly deployed platform.';
      } else if (this.level.id === 'switch-runner-relay') {
        message = 'Relay shifted! Keep moving and watch your footing.';
      }
      this.tutorial.toast = {
        title: `SWITCH ${switchNumber} ACTIVATED`,
        message,
      };
      this.tutorial.toastTimer = 2.8;
    }

    _updatePlayerCheckpoint(player) {
      const checkpoints = this.level.checkpoints;
      const currentIndex = checkpoints.findIndex((checkpoint) =>
        checkpoint.id === player.checkpointId
      );
      for (let index = 0; index < checkpoints.length; index += 1) {
        const checkpoint = checkpoints[index];
        if (index <= currentIndex || !CollisionSystem.intersects(player, checkpoint)) {
          continue;
        }
        player.setCheckpoint(checkpoint);
        if (!checkpoint.activated) {
          checkpoint.activated = true;
          this._onCheckpointActivated(checkpoint);
        }
      }
    }

    _onCheckpointActivated(checkpoint) {
      const index = this.level.checkpoints.indexOf(checkpoint) + 1;
      this.tutorial.toast = {
        title: `CHECKPOINT ${index} SAVED`,
        message: 'Respawn point updated. Keep moving.',
      };
      this.tutorial.toastTimer = 2.8;
    }

    _resolvePlayerHazards(player) {
      const touchedHazard = this.level.getActiveHazards().find((hazard) => {
        const bounds = SwitchRunner.LevelLayout.getCollisionBounds(hazard);
        const previousX = bounds.x - (hazard.dx || 0);
        const previousY = bounds.y - (hazard.dy || 0);
        const touchingBounds = {
          x: Math.min(bounds.x, previousX),
          y: Math.min(bounds.y, previousY),
          width: bounds.width + Math.abs(hazard.dx || 0),
          height: bounds.height + Math.abs(hazard.dy || 0),
        };
        return CollisionSystem.intersects(player, touchingBounds) ||
          (hazard.dangerous && player.isGrounded && player.groundPlatformId === hazard.id);
      });
      if (touchedHazard && player.takeDamage(touchedHazard.damage || 1) &&
          player.health === 0) {
        player.recover();
        this.level.resetDynamicStateForRespawn(this.players);
      }
    }

    _checkFinish(player) {
      const finishGate = this.level.finishGate;
      if (!finishGate ||
          this.level.activationCount < this.level.switches.length ||
          !CollisionSystem.intersects(player, finishGate)) {
        return false;
      }
      this.level.completed = true;
      this.pressedKeys.clear();
      this.state = CONFIG.STATES.COMPLETE;
      return true;
    }

    _startTimedLevel(levelNumber) {
      this.level = createTimedLevel(levelNumber);
      this.scene = this.level;
      this.scene.players = this.players;
      for (let index = 0; index < this.players.length; index += 1) {
        const player = this.players[index];
        player.x = index === 0 ? 70 : 125;
        player.y = 593 - player.height;
        player.groundY = 593;
        player.velocity.x = 0;
        player.velocity.y = 0;
        player.isGrounded = true;
        player.groundPlatformId = null;
        player.health = player.maxHealth;
        player.invulnerabilityTimer = 0;
        player.hitFlashTimer = 0;
        player.jumpHeld = false;
        player.safePosition = { x: player.x, y: player.y, groundY: 593 };
        player.checkpointId = null;
      }
      this.tutorial = {
        guided: false,
        startPositions: [],
        movementComplete: true,
        jumpComplete: true,
        switchMechanicComplete: true,
        hint: null,
        toast: null,
        toastTimer: 0,
      };
      this.scene.tutorial = this.tutorial;
      this.elapsed = 0;
      this.pressedKeys.clear();
      this.state = CONFIG.STATES.READY;
    }

    _startLevelTwo() {
      this._startTimedLevel(2);
    }

    _retryCurrentLevel() {
      if (this.level.levelNumber >= 2 && this.level.levelNumber <= 4) {
        this._startTimedLevel(this.level.levelNumber);
      } else {
        this.level = createDemoLevel();
        this.scene = this.level;
        this.scene.players = this.players;
        this.players[0].x = 90;
        this.players[1].x = 150;
        for (const player of this.players) {
          player.y = 593 - player.height;
          player.groundY = 593;
          player.velocity.x = 0;
          player.velocity.y = 0;
          player.isGrounded = true;
          player.groundPlatformId = null;
          player.health = player.maxHealth;
          player.invulnerabilityTimer = 0;
          player.hitFlashTimer = 0;
          player.safePosition = { x: player.x, y: player.y, groundY: 593 };
        }
        this.elapsed = 0;
        this.state = CONFIG.STATES.READY;
      }
    }

    /**
     * Renders the active game screen/state to the 1280x720 canvas.
     */
    render() {
      this.canvasManager.clear();

      if (this.state === CONFIG.STATES.TITLE) {
        this.titleScreen.render(this.ctx);
      } else {
        this.renderer.render(
          this.ctx,
          this.scene,
          this.elapsed,
          this.state === CONFIG.STATES.PAUSED,
          this.state
        );
      }
    }

    _bindEvents() {
      const canvas = this.canvasManager.canvas;

      canvas.addEventListener('mousemove', (event) => {
        if (this.state !== CONFIG.STATES.TITLE) {
          canvas.style.cursor = 'default';
          return;
        }
        const point = this.canvasManager.toLogicalCoords(event.clientX, event.clientY);
        this.titleScreen.setPointerPosition(point);
        canvas.style.cursor = this.titleScreen.hoveredButton ? 'pointer' : 'default';
      });

      canvas.addEventListener('click', (event) => {
        if (this.state !== CONFIG.STATES.TITLE) {
          return;
        }
        this._initializeAudio();
        const point = this.canvasManager.toLogicalCoords(event.clientX, event.clientY);
        if (this.titleScreen.isPointInStartButton(point)) {
          this.state = CONFIG.STATES.READY;
          canvas.style.cursor = 'default';
        }
      });

      window.addEventListener('keydown', (event) => {
        if (!event.repeat) {
          this._initializeAudio();
        }
        if (event.code === 'Escape') {
          event.preventDefault();
          if (event.repeat) {
            return;
          }
          if (this.state === CONFIG.STATES.READY) {
            this.pressedKeys.clear();
            this.state = CONFIG.STATES.PAUSED;
          } else if (this.state === CONFIG.STATES.PAUSED) {
            this.state = CONFIG.STATES.READY;
          }
          return;
        }

        if (this.state === CONFIG.STATES.COMPLETE && event.code === 'Enter') {
          event.preventDefault();
          if (this.level.levelNumber >= 2 && this.level.levelNumber < 4) {
            this._startTimedLevel(this.level.levelNumber + 1);
          } else if (this.level.levelNumber === 4) {
            this._startTimedLevel(4);
          } else {
            this._startLevelTwo();
          }
          return;
        }
        if (this.state === CONFIG.STATES.FAILED &&
            (event.code === 'Enter' || event.code === 'KeyR')) {
          event.preventDefault();
          this._retryCurrentLevel();
          return;
        }

        const controlKeys = ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'Space'];
        if (event.repeat) {
          if (controlKeys.includes(event.code)) {
            event.preventDefault();
          }
          return;
        }

        if (this.state === CONFIG.STATES.TITLE && (event.code === 'Enter' || event.code === 'Space')) {
          event.preventDefault();
          this.pressedKeys.clear();
          this.state = CONFIG.STATES.READY;
          canvas.style.cursor = 'default';
        } else if (this.state === CONFIG.STATES.READY && controlKeys.includes(event.code)) {
          event.preventDefault();
          this.pressedKeys.add(event.code);
        } else if (this.state === CONFIG.STATES.PAUSED && controlKeys.includes(event.code)) {
          event.preventDefault();
        }
      });

      window.addEventListener('keyup', (event) => {
        this.pressedKeys.delete(event.code);
      });

      window.addEventListener('blur', () => {
        this.pressedKeys.clear();
      });
    }

    _initializeAudio() {
      if (!this.audioContext && window.AudioContext) {
        this.audioContext = new window.AudioContext();
        this.audioContext.resume();
      }
    }

    _playSwitchSound() {
      if (!this.audioContext) {
        return;
      }
      const oscillator = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();
      const now = this.audioContext.currentTime;
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(660, now);
      oscillator.frequency.exponentialRampToValueAtTime(990, now + 0.09);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      oscillator.connect(gain);
      gain.connect(this.audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.19);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    const game = new SwitchRunnerGame('game-canvas');
    SwitchRunner.instance = game;
    game.start();
  });

  SwitchRunner.SwitchRunnerGame = SwitchRunnerGame;
  window.SwitchRunner = SwitchRunner;
})();
