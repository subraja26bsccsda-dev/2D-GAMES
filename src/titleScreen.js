(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};
  const { CONFIG } = SwitchRunner;

  /**
   * Renders and animates the dark futuristic Title Screen on the 1280x720 canvas.
   */
  class TitleScreen {
    constructor() {
      this.elapsed = 0;
      this.hoveredButton = false;
      this.startButton = {
        x: CONFIG.WIDTH / 2 - 160,
        y: 455,
        width: 320,
        height: 58,
      };
      this.nodes = this._createAmbientNodes(28);
    }

    /**
     * Creates subtle drifting background particles.
     * @param {number} count
     * @returns {Array<{x: number, y: number, r: number, speed: number, alpha: number, cyan: boolean}>}
     */
    _createAmbientNodes(count) {
      const nodes = [];
      for (let i = 0; i < count; i += 1) {
        nodes.push({
          x: ((i * 197) % CONFIG.WIDTH),
          y: ((i * 89) % 410),
          r: 1.2 + (i % 3) * 0.8,
          speed: 14 + (i % 5) * 6,
          alpha: 0.2 + (i % 4) * 0.14,
          cyan: i % 2 === 0,
        });
      }
      return nodes;
    }

    /**
     * Advances title screen animations.
     * @param {number} dt
     */
    update(dt) {
      this.elapsed += dt;
      for (const node of this.nodes) {
        node.x -= node.speed * dt;
        if (node.x < -8) {
          node.x = CONFIG.WIDTH + 8;
        }
      }
    }

    /**
     * Checks whether a logical point lies inside the start button.
     * @param {{ x: number, y: number }} point
     * @returns {boolean}
     */
    isPointInStartButton(point) {
      const b = this.startButton;
      return (
        point.x >= b.x &&
        point.x <= b.x + b.width &&
        point.y >= b.y &&
        point.y <= b.y + b.height
      );
    }

    /**
     * Updates hover state based on logical pointer position.
     * @param {{ x: number, y: number }} point
     */
    setPointerPosition(point) {
      this.hoveredButton = this.isPointInStartButton(point);
    }

    /**
     * Renders the complete title screen.
     * @param {CanvasRenderingContext2D} ctx
     */
    render(ctx) {
      this._drawBackdrop(ctx);
      this._drawPerspectiveGrid(ctx);
      this._drawAmbientNodes(ctx);
      this._drawHudFrame(ctx);
      this._drawTitleBlock(ctx);
      this._drawControlsGuide(ctx);
      this._drawStartButton(ctx);
      this._drawFooterHints(ctx);
    }

    _drawBackdrop(ctx) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      bg.addColorStop(0, THEME.bgTop);
      bg.addColorStop(0.65, THEME.bgBottom);
      bg.addColorStop(1, '#050711');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      const horizonY = 420;
      const glow = ctx.createRadialGradient(
        WIDTH / 2,
        horizonY,
        20,
        WIDTH / 2,
        horizonY,
        520
      );
      glow.addColorStop(0, THEME.horizonGlow);
      glow.addColorStop(0.55, 'rgba(255, 46, 136, 0.06)');
      glow.addColorStop(1, 'rgba(5, 8, 20, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    _drawPerspectiveGrid(ctx) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      const horizonY = 430;
      const bottomY = HEIGHT;
      const centerX = WIDTH / 2;

      ctx.save();
      ctx.strokeStyle = THEME.gridLine;
      ctx.lineWidth = 1;

      // Horizon line
      ctx.beginPath();
      ctx.strokeStyle = THEME.gridHorizon;
      ctx.moveTo(0, horizonY);
      ctx.lineTo(WIDTH, horizonY);
      ctx.stroke();

      // Radiating perspective lines
      ctx.strokeStyle = THEME.gridLine;
      const rayCount = 16;
      for (let i = -rayCount; i <= rayCount; i += 1) {
        const topX = centerX + i * 38;
        const bottomX = centerX + i * 155;
        ctx.beginPath();
        ctx.moveTo(topX, horizonY);
        ctx.lineTo(bottomX, bottomY);
        ctx.stroke();
      }

      // Scrolling horizontal depth lines
      const rowCount = 9;
      const scrollOffset = (this.elapsed * 0.45) % 1;
      for (let i = 0; i < rowCount; i += 1) {
        const t = (i + scrollOffset) / rowCount;
        const eased = t * t;
        const y = horizonY + eased * (bottomY - horizonY);
        ctx.globalAlpha = 0.15 + eased * 0.55;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawAmbientNodes(ctx) {
      const { THEME } = CONFIG;
      ctx.save();
      for (const node of this.nodes) {
        ctx.globalAlpha = node.alpha;
        ctx.fillStyle = node.cyan ? THEME.primaryCyan : THEME.secondaryMagenta;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawHudFrame(ctx) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      const pad = 28;
      const corner = 26;

      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
      ctx.lineWidth = 2;

      const corners = [
        [pad, pad + corner, pad, pad, pad + corner, pad],
        [WIDTH - pad - corner, pad, WIDTH - pad, pad, WIDTH - pad, pad + corner],
        [pad, HEIGHT - pad - corner, pad, HEIGHT - pad, pad + corner, HEIGHT - pad],
        [WIDTH - pad - corner, HEIGHT - pad, WIDTH - pad, HEIGHT - pad, WIDTH - pad, HEIGHT - pad - corner],
      ];

      for (const [x1, y1, x2, y2, x3, y3] of corners) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.stroke();
      }

      // Top metadata strip
      ctx.fillStyle = THEME.textMuted;
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('SYSTEM // 1280x720 60FPS', pad + 16, pad + 20);

      ctx.textAlign = 'right';
      ctx.fillText(CONFIG.VERSION, WIDTH - pad - 16, pad + 20);
      ctx.restore();
    }

    _drawTitleBlock(ctx) {
      const { WIDTH, THEME } = CONFIG;
      const centerX = WIDTH / 2;

      ctx.save();
      ctx.textAlign = 'center';

      // Dual-polarity emblem above title
      const emblemY = 175;
      ctx.lineWidth = 3;
      ctx.strokeStyle = THEME.primaryCyan;
      ctx.shadowColor = THEME.primaryCyan;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(centerX - 36, emblemY);
      ctx.lineTo(centerX, emblemY - 22);
      ctx.lineTo(centerX - 6, emblemY);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = THEME.secondaryMagenta;
      ctx.shadowColor = THEME.secondaryMagenta;
      ctx.beginPath();
      ctx.moveTo(centerX + 36, emblemY);
      ctx.lineTo(centerX, emblemY + 22);
      ctx.lineTo(centerX + 6, emblemY);
      ctx.closePath();
      ctx.stroke();

      // Main Title
      ctx.shadowColor = 'rgba(0, 240, 255, 0.45)';
      ctx.shadowBlur = 24;
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '800 78px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(CONFIG.TITLE, centerX, 285);

      // Subtitle
      ctx.shadowBlur = 0;
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(CONFIG.SUBTITLE, centerX, 326);

      // Accent divider
      const lineGrad = ctx.createLinearGradient(centerX - 180, 0, centerX + 180, 0);
      lineGrad.addColorStop(0, 'rgba(0, 240, 255, 0)');
      lineGrad.addColorStop(0.5, THEME.primaryCyan);
      lineGrad.addColorStop(1, 'rgba(255, 46, 136, 0)');
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(centerX - 180, 352);
      ctx.lineTo(centerX + 180, 352);
      ctx.stroke();

      ctx.restore();
    }

    _drawControlsGuide(ctx) {
      const { WIDTH, THEME } = CONFIG;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 14, 28, 0.72)';
      ctx.strokeStyle = THEME.panelBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - 310, 374, 620, 66, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MOVE: A / LEFT ARROW     MOVE: D / RIGHT ARROW', WIDTH / 2, 397);
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('JUMP: SPACE     PAUSE / RESUME: ESC', WIDTH / 2, 420);
      ctx.restore();
    }

    _drawStartButton(ctx) {
      const { THEME } = CONFIG;
      const b = this.startButton;
      const pulse = 0.72 + Math.sin(this.elapsed * 3.6) * 0.28;

      ctx.save();
      ctx.fillStyle = this.hoveredButton
        ? 'rgba(0, 240, 255, 0.16)'
        : THEME.panelBg;
      ctx.strokeStyle = this.hoveredButton ? '#ffffff' : THEME.primaryCyan;
      ctx.lineWidth = 2;
      ctx.shadowColor = THEME.primaryCyan;
      ctx.shadowBlur = this.hoveredButton ? 22 : 12 * pulse;

      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.width, b.height, 8);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('START GAME', b.x + b.width / 2, b.y + b.height / 2);
      ctx.restore();
    }

    _drawFooterHints(ctx) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      ctx.save();
      ctx.fillStyle = THEME.textMuted;
      ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PRESS ENTER / SPACE OR CLICK START', WIDTH / 2, HEIGHT - 56);
      ctx.restore();
    }
  }

  SwitchRunner.TitleScreen = TitleScreen;
  window.SwitchRunner = SwitchRunner;
})();
