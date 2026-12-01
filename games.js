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
    id: 'neon-run',
    floor: Object.freeze({ x: 0, y: 593, width: CONFIG.WIDTH, height: CONFIG.HEIGHT - 593 }),
    switches: [
      {
        id: 'cyan-switch',
        x: 530,
        y: 570,
        width: 66,
        height: 18,
        color: CONFIG.THEME.primaryCyan,
        targets: [{
          type: 'stage',
          id: 'cyan-rear-ledge',
          action: 'enable',
          duration: 1.1,
          transform: { x: 420, y: 520, rotation: -0.08 },
        }],
      },
      {
        id: 'magenta-switch',
        x: 685,
        y: 570,
        width: 66,
        height: 18,
        color: CONFIG.THEME.secondaryMagenta,
        targets: [{
          type: 'wall',
          id: 'magenta-rear-wall',
          action: 'enable',
          duration: 0.8,
          transform: { x: 640, y: 518, rotation: 0.035 },
        }],
      },
    ],
    obstacles: [
      Object.freeze({
        x: 850,
        y: 522,
        width: 48,
        height: 70,
        color: '#ff5577',
        damageOnContact: true,
      }),
      Object.freeze({
        x: 1090,
        y: 485,
        width: 56,
        height: 82,
        color: '#ffb347',
        damageOnContact: true,
      }),
    ],
    walls: [
      {
        id: 'magenta-rear-wall',
        x: 666,
        y: 518,
        width: 18,
        height: 73,
        color: CONFIG.THEME.secondaryMagenta,
        enabled: false,
      },
    ],
    stageGeometry: [
      {
        id: 'cyan-rear-ledge',
        x: 370,
        y: 545,
        width: 95,
        height: 16,
        color: CONFIG.THEME.primaryCyan,
        enabled: false,
      },
    ],
    platforms: [
      { id: 'static-ledge', x: 410, y: 474, width: 150, height: 18, color: CONFIG.THEME.primaryCyan },
      {
        id: 'moving-lift',
        type: 'moving',
        x: 600,
        y: 450,
        width: 130,
        height: 16,
        color: '#76a8ff',
        speed: 80,
        path: [{ x: 600, y: 450 }, { x: 740, y: 400 }],
      },
      {
        id: 'vanishing-ledge',
        type: 'disappearing',
        x: 765,
        y: 460,
        width: 100,
        height: 16,
        color: '#ffb347',
        disappearDelay: 0.6,
        respawnDelay: 2,
      },
      {
        id: 'switch-bridge',
        type: 'switch',
        switchId: 'cyan-switch',
        x: 620,
        y: 390,
        width: 170,
        height: 18,
        color: CONFIG.THEME.secondaryMagenta,
      },
      { id: 'high-ledge', x: 950, y: 440, width: 205, height: 18, color: CONFIG.THEME.secondaryMagenta },
      {
        id: 'volatile-ledge',
        x: 1055,
        y: 360,
        width: 130,
        height: 18,
        color: '#ff5577',
        dangerous: true,
        damage: 1,
      },
    ],
    hazards: [
      {
        id: 'floor-spikes',
        type: 'spike',
        x: 475,
        y: 574,
        width: 104,
        height: 19,
        color: '#ff5577',
      },
      {
        id: 'patrol-drone',
        type: 'moving',
        x: 930,
        y: 365,
        width: 42,
        height: 36,
        color: '#ffb347',
        speed: 115,
        path: [{ x: 930, y: 365 }, { x: 1110, y: 365 }],
      },
      {
        id: 'electric-barrier',
        type: 'environmental',
        x: 1170,
        y: 504,
        width: 42,
        height: 89,
        color: '#ff2e88',
      },
    ],
    checkpoints: [
      {
        id: 'midpoint-checkpoint',
        x: 805,
        y: 548,
        width: 28,
        height: 45,
        spawnX: 910,
      },
    ],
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
          x: 222,
          groundY: 593,
          width: 48,
          height: 88,
          speed: 300,
          color: CONFIG.THEME.primaryCyan,
        }),
        new Player({
          x: 298,
          groundY: 593,
          width: 42,
          height: 73,
          speed: 280,
          color: CONFIG.THEME.secondaryMagenta,
        }),
      ];
      this.scene = this.level;
      this.scene.players = this.players;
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
          }
          this._updatePlayerCheckpoint(player);
          this._resolvePlayerHazards(player);
        }
      }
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
