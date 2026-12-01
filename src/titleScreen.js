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
      this.page = 'MAIN_MENU';
      this.selectedButtonIndex = 0;
      this.hoveredButtonIndex = -1;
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

    getMenuButtons(settings) {
      const soundEnabled = settings ? settings.soundEnabled : true;
      if (this.page === 'MAIN_MENU') {
        return [
          { id: 'start', action: 'start', label: 'START GAME', x: 260, y: 455, width: 360, height: 52 },
          { id: 'levels', action: 'levels', label: 'LEVEL SELECT', x: 660, y: 455, width: 360, height: 52 },
          { id: 'controls', action: 'controls', label: 'CONTROLS', x: 260, y: 520, width: 360, height: 52 },
          { id: 'settings', action: 'settings', label: 'SETTINGS', x: 660, y: 520, width: 360, height: 52 },
        ];
      }
      if (this.page === 'LEVELS') {
        return [
          { id: 'level-1', action: 'select-level', levelNumber: 1, label: 'LEVEL 1 // SWITCH BASICS', description: 'TRAINING // NO TIMER', x: 260, y: 390, width: 360, height: 70 },
          { id: 'level-2', action: 'select-level', levelNumber: 2, label: 'LEVEL 2 // SHIFTING RELAY', description: '90 SECOND COUNTDOWN', x: 660, y: 390, width: 360, height: 70 },
          { id: 'level-3', action: 'select-level', levelNumber: 3, label: 'LEVEL 3 // PRECISION RUN', description: '65 SECOND COUNTDOWN', x: 260, y: 480, width: 360, height: 70 },
          { id: 'level-4', action: 'select-level', levelNumber: 4, label: 'LEVEL 4 // ULTIMATE CHALLENGE', description: '12 SECOND COUNTDOWN', x: 660, y: 480, width: 360, height: 70 },
          { id: 'back', action: 'back', label: 'BACK', x: 490, y: 575, width: 300, height: 48 },
        ];
      }
      if (this.page === 'CONTROLS') {
        return [{ id: 'back', action: 'back', label: 'BACK TO MENU', x: 490, y: 575, width: 300, height: 48 }];
      }
      return [
        {
          id: 'sound',
          action: 'toggle-sound',
          label: `SOUND // ${soundEnabled ? 'ON' : 'OFF'}`,
          x: 440,
          y: 440,
          width: 400,
          height: 56,
        },
        { id: 'back', action: 'back', label: 'BACK TO MENU', x: 490, y: 535, width: 300, height: 48 },
      ];
    }

    /**
     * Updates hover and keyboard selection from a logical pointer position.
     * @param {{ x: number, y: number }} point
     */
    setPointerPosition(point, settings) {
      const buttons = this.getMenuButtons(settings);
      this.hoveredButtonIndex = buttons.findIndex((button) =>
        point.x >= button.x &&
        point.x <= button.x + button.width &&
        point.y >= button.y &&
        point.y <= button.y + button.height
      );
      if (this.hoveredButtonIndex >= 0) {
        this.selectedButtonIndex = this.hoveredButtonIndex;
      }
    }

    getButtonAt(point, settings) {
      return this.getMenuButtons(settings).find((button) =>
        point.x >= button.x &&
        point.x <= button.x + button.width &&
        point.y >= button.y &&
        point.y <= button.y + button.height
      ) || null;
    }

    moveSelection(direction, settings) {
      const buttonCount = this.getMenuButtons(settings).length;
      this.selectedButtonIndex = (
        this.selectedButtonIndex + direction + buttonCount
      ) % buttonCount;
      this.hoveredButtonIndex = -1;
    }

    getSelectedButton(settings) {
      return this.getMenuButtons(settings)[this.selectedButtonIndex] || null;
    }

    setPage(page) {
      this.page = page;
      this.selectedButtonIndex = 0;
      this.hoveredButtonIndex = -1;
    }

    /**
     * Renders the complete title screen.
     * @param {CanvasRenderingContext2D} ctx
     */
    render(ctx, settings) {
      this._drawBackdrop(ctx);
      this._drawPerspectiveGrid(ctx);
      this._drawAmbientNodes(ctx);
      this._drawHudFrame(ctx);
      this._drawTitleBlock(ctx);
      if (this.page === 'MAIN_MENU') {
        this._drawControlsGuide(ctx);
      } else {
        this._drawSubpageContent(ctx);
      }
      this._drawMenuButtons(ctx, settings);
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
      ctx.fillText('MOVE: A / LEFT ARROW     D / RIGHT ARROW', WIDTH / 2, 397);
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('JUMP: SPACE     PAUSE / RESUME: ESC', WIDTH / 2, 420);
      ctx.restore();
    }

    _drawSubpageContent(ctx) {
      const { WIDTH, THEME } = CONFIG;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
      const headings = {
        LEVELS: 'SELECT A LEVEL',
        CONTROLS: 'MOVEMENT AND SWITCH CONTROLS',
        SETTINGS: 'GAME SETTINGS',
      };
      ctx.fillText(headings[this.page], WIDTH / 2, 376);
      if (this.page === 'CONTROLS') {
        ctx.fillStyle = THEME.textPrimary;
        ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
        [
          'A / LEFT ARROW     MOVE LEFT',
          'D / RIGHT ARROW     MOVE RIGHT',
          'SPACE     JUMP',
          'RUN THROUGH SWITCHES TO CHANGE THE ROUTE',
          'ESC     PAUSE / RESUME',
        ].forEach((line, index) => ctx.fillText(line, WIDTH / 2, 410 + index * 27));
      } else if (this.page === 'SETTINGS') {
        ctx.fillStyle = THEME.textMuted;
        ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('TOGGLE SWITCH ACTIVATION SOUND EFFECTS.', WIDTH / 2, 408);
      }
      ctx.restore();
    }

    _drawMenuButtons(ctx, settings) {
      const buttons = this.getMenuButtons(settings);
      buttons.forEach((button, index) => {
        const selected = index === this.selectedButtonIndex ||
          index === this.hoveredButtonIndex;
        const { THEME } = CONFIG;
        ctx.save();
        ctx.fillStyle = selected ? 'rgba(0, 240, 255, 0.18)' : THEME.panelBg;
        ctx.strokeStyle = selected ? '#ffffff' : THEME.panelBorder;
        ctx.lineWidth = selected ? 2 : 1;
        ctx.shadowColor = THEME.primaryCyan;
        ctx.shadowBlur = selected ? 16 : 0;
        ctx.beginPath();
        ctx.roundRect(button.x, button.y, button.width, button.height, 8);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = THEME.textPrimary;
        ctx.font = button.description
          ? '700 13px "Segoe UI", system-ui, sans-serif'
          : '700 17px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(button.label, button.x + button.width / 2,
          button.description ? button.y + 25 : button.y + button.height / 2, button.width - 18);
        if (button.description) {
          ctx.fillStyle = THEME.textMuted;
          ctx.font = '500 10px "Segoe UI", system-ui, sans-serif';
          ctx.fillText(button.description, button.x + button.width / 2, button.y + 49);
        }
        ctx.restore();
      });
    }

    _drawFooterHints(ctx) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      ctx.save();
      ctx.fillStyle = THEME.textMuted;
      ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ARROWS / TAB TO NAVIGATE     ENTER / SPACE TO SELECT     ESC TO GO BACK',
        WIDTH / 2, HEIGHT - 56);
      ctx.restore();
    }
  }

  SwitchRunner.TitleScreen = TitleScreen;
  window.SwitchRunner = SwitchRunner;
})();
