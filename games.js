(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};
  const { CONFIG, CanvasManager, TitleScreen, GameRenderer } = SwitchRunner;

  const DEMO_SCENE = Object.freeze({
    players: Object.freeze([
      Object.freeze({ x: 222, y: 505, width: 48, height: 88, color: CONFIG.THEME.primaryCyan }),
      Object.freeze({ x: 298, y: 520, width: 42, height: 73, color: CONFIG.THEME.secondaryMagenta }),
    ]),
    switches: Object.freeze([
      Object.freeze({ x: 530, y: 570, width: 66, height: 18, color: CONFIG.THEME.primaryCyan }),
      Object.freeze({ x: 685, y: 570, width: 66, height: 18, color: CONFIG.THEME.secondaryMagenta }),
    ]),
    obstacles: Object.freeze([
      Object.freeze({ x: 850, y: 522, width: 48, height: 70, color: '#ff5577' }),
      Object.freeze({ x: 1090, y: 485, width: 56, height: 82, color: '#ffb347' }),
    ]),
    platforms: Object.freeze([
      Object.freeze({ x: 410, y: 474, width: 150, height: 18, color: CONFIG.THEME.primaryCyan }),
      Object.freeze({ x: 950, y: 440, width: 205, height: 18, color: CONFIG.THEME.secondaryMagenta }),
    ]),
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
        this.renderer.render(this.ctx, DEMO_SCENE, performance.now() / 1000);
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
        if (this.state === CONFIG.STATES.TITLE && (event.code === 'Enter' || event.code === 'Space')) {
          event.preventDefault();
          this.state = CONFIG.STATES.READY;
          canvas.style.cursor = 'default';
        } else if (this.state === CONFIG.STATES.READY && event.code === 'Escape') {
          this.state = CONFIG.STATES.TITLE;
        }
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
