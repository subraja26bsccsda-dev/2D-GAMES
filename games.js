(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};
  const { CONFIG, CanvasManager, TitleScreen } = SwitchRunner;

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
        this._renderReadyPlaceholder();
      }
    }

    _renderReadyPlaceholder() {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      const ctx = this.ctx;

      ctx.save();
      ctx.fillStyle = THEME.bgTop;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      ctx.strokeStyle = THEME.panelBorder;
      ctx.lineWidth = 2;
      ctx.strokeRect(48, 48, WIDTH - 96, HEIGHT - 96);

      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '700 32px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('ARENA INITIALIZED', WIDTH / 2, HEIGHT / 2 - 20);

      ctx.fillStyle = THEME.textMuted;
      ctx.font = '500 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('Press ESC to return to Title Screen', WIDTH / 2, HEIGHT / 2 + 26);
      ctx.restore();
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
