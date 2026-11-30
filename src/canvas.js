(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};
  const { CONFIG } = SwitchRunner;

  /**
   * Initializes the HTML5 Canvas element, sets its logical 1280x720 resolution,
   * validates the 2D rendering context, and provides coordinate helpers.
   */
  class CanvasManager {
    /**
     * @param {string} canvasId
     */
    constructor(canvasId) {
      this.canvas = document.getElementById(canvasId);
      if (!(this.canvas instanceof HTMLCanvasElement)) {
        throw new Error(`Canvas element "#${canvasId}" was not found.`);
      }

      this.width = CONFIG.WIDTH;
      this.height = CONFIG.HEIGHT;
      this.canvas.width = this.width;
      this.canvas.height = this.height;

      const context = this.canvas.getContext('2d');
      if (!context) {
        throw new Error('Failed to initialize 2D Canvas rendering context.');
      }

      this.ctx = context;
      this.ctx.imageSmoothingEnabled = true;
    }

    /**
     * Clears the full logical canvas frame.
     */
    clear() {
      this.ctx.clearRect(0, 0, this.width, this.height);
    }

    /**
     * Maps pointer client coordinates to logical 1280x720 canvas coordinates.
     * @param {number} clientX
     * @param {number} clientY
     * @returns {{ x: number, y: number }}
     */
    toLogicalCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return { x: 0, y: 0 };
      }
      return {
        x: ((clientX - rect.left) / rect.width) * this.width,
        y: ((clientY - rect.top) / rect.height) * this.height,
      };
    }
  }

  SwitchRunner.CanvasManager = CanvasManager;
  window.SwitchRunner = SwitchRunner;
})();
