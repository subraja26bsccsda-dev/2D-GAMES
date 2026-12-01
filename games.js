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
      this.tutorial.switchMechanicComplete = true;
      this.tutorial.toast = {
        title: `SWITCH ${switchNumber} ACTIVATED`,
        message: isLastSwitch
          ? 'Gate open! Run to the finish.'
          : 'A new platform appeared behind you.',
      };
      this.tutorial.toastTimer = 2.8;
    }

    _updatePlayerCheckpoint(player) {
      for (const checkpoint of this.level.checkpoints) {
        if (CollisionSystem.intersects(player, checkpoint)) {
          player.setCheckpoint(checkpoint);
          checkpoint.activated = true;
        }
      }
    }

    _resolvePlayerHazards(player) {
      const touchedHazard = this.level.getActiveHazards().find((hazard) => {
        const bounds = SwitchRunner.LevelLayout.getCollisionBounds(hazard);
        const previousX = bounds.x - (hazard.dx || 0);
        const previousY = bounds.y - (hazard.dy || 0);
        const touchingBounds = {
          x: Math.min(bounds.x, previousX) - 2,
          y: Math.min(bounds.y, previousY) - 2,
          width: bounds.width + Math.abs(hazard.dx || 0) + 4,
          height: bounds.height + Math.abs(hazard.dy || 0) + 4,
        };
        return CollisionSystem.intersects(player, touchingBounds) ||
          (hazard.dangerous && player.isGrounded && player.groundPlatformId === hazard.id);
      });
      if (touchedHazard && player.takeDamage(touchedHazard.damage || 1) &&
          player.health === 0) {
        player.recover();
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
          this.state === CONFIG.STATES.PAUSED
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
