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
      { id: 'cyan-switch', x: 530, y: 570, width: 66, height: 18, color: CONFIG.THEME.primaryCyan },
      { id: 'magenta-switch', x: 685, y: 570, width: 66, height: 18, color: CONFIG.THEME.secondaryMagenta },
    ],
    obstacles: [
      Object.freeze({ x: 850, y: 522, width: 48, height: 70, color: '#ff5577' }),
      Object.freeze({ x: 1090, y: 485, width: 56, height: 82, color: '#ffb347' }),
    ],
    platforms: [
      { id: 'static-ledge', x: 410, y: 474, width: 150, height: 18, color: CONFIG.THEME.primaryCyan },
      {
        id: 'moving-lift',
        type: 'moving',
        x: 600,
        y: 500,
        width: 130,
        height: 16,
        color: '#76a8ff',
        speed: 80,
        path: [{ x: 600, y: 500 }, { x: 740, y: 450 }],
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
        this.level.update(dt);
        const input = {
          left: this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft'),
          right: this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight'),
          jump: this.pressedKeys.has('Space'),
        };
        for (const player of this.players) {
          player.update(dt, input, this.collisionSystem, this.scene);
          this.level.activateSwitches(player.touchingSwitches);
        }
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
        const point = this.canvasManager.toLogicalCoords(event.clientX, event.clientY);
        if (this.titleScreen.isPointInStartButton(point)) {
          this.state = CONFIG.STATES.READY;
          canvas.style.cursor = 'default';
        }
      });

      window.addEventListener('keydown', (event) => {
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
  }

  window.addEventListener('DOMContentLoaded', () => {
    const game = new SwitchRunnerGame('game-canvas');
    SwitchRunner.instance = game;
    game.start();
  });

  SwitchRunner.SwitchRunnerGame = SwitchRunnerGame;
  window.SwitchRunner = SwitchRunner;
})();
