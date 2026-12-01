(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};
  const { CONFIG } = SwitchRunner;

  /**
   * Draws a game scene in the shared 1280x720 logical coordinate space.
   */
  class GameRenderer {
    constructor() {
      this.gradientContext = null;
      this.backgroundGradient = null;
      this.horizonGlow = null;
      this.floorGradient = null;
    }

    _ensureGradients(ctx) {
      if (this.gradientContext === ctx) {
        return;
      }
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      this.gradientContext = ctx;
      this.backgroundGradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
      this.backgroundGradient.addColorStop(0, THEME.bgTop);
      this.backgroundGradient.addColorStop(0.58, '#101a32');
      this.backgroundGradient.addColorStop(1, '#070b18');

      this.horizonGlow = ctx.createRadialGradient(
        WIDTH / 2,
        410,
        8,
        WIDTH / 2,
        410,
        620
      );
      this.horizonGlow.addColorStop(0, 'rgba(0, 240, 255, 0.19)');
      this.horizonGlow.addColorStop(0.48, 'rgba(255, 46, 136, 0.07)');
      this.horizonGlow.addColorStop(1, 'rgba(5, 8, 20, 0)');

      this.floorGradient = ctx.createLinearGradient(0, 438, 0, HEIGHT);
      this.floorGradient.addColorStop(0, 'rgba(12, 31, 54, 0.82)');
      this.floorGradient.addColorStop(1, '#080d1b');
    }

    render(ctx, scene, elapsed, paused, gameState, hudStatus,
      overlayButtons, selectedButtonIndex, confirmation, visualEffects) {
      this._drawBackground(ctx, elapsed);
      this._drawFloor(ctx, elapsed);

      for (const platform of scene.platforms) {
        if (this._shouldDrawGeometry(platform)) {
          this._drawPlatform(ctx, platform);
        }
      }
      for (const geometry of scene.stageGeometry || []) {
        if (this._shouldDrawGeometry(geometry)) {
          this._drawPlatform(ctx, geometry);
        }
      }
      for (const switchObject of scene.switches) {
        this._drawSwitch(ctx, switchObject, elapsed);
      }
      for (const obstacle of scene.obstacles) {
        if (this._shouldDrawGeometry(obstacle)) {
          this._drawObstacle(ctx, obstacle);
        }
      }
      for (const wall of scene.walls || []) {
        if (this._shouldDrawGeometry(wall)) {
          this._drawWall(ctx, wall);
        }
      }
      if (scene.finishGate) {
        this._drawFinishGate(ctx, scene.finishGate, scene.activationCount, scene.switches.length);
      }
      for (const hazard of scene.hazards || []) {
        if (hazard.enabled) {
          this._drawHazard(ctx, hazard, elapsed);
        }
      }
      for (const item of scene.items || []) {
        if (!item.collected) {
          this._drawCollectible(ctx, item, elapsed);
        }
      }
      for (const checkpoint of scene.checkpoints || []) {
        this._drawCheckpoint(ctx, checkpoint);
      }
      for (const player of scene.players) {
        this._drawPlayer(ctx, player);
      }
      this._drawVisualEffects(ctx, visualEffects);
      this._drawHud(ctx, scene, hudStatus);
      if (gameState === CONFIG.STATES.VICTORY) {
        this._drawVictoryOverlay(ctx, hudStatus, confirmation ? [] : overlayButtons, selectedButtonIndex);
      } else if (gameState === CONFIG.STATES.LEVEL_COMPLETE) {
        this._drawCompletionOverlay(ctx, scene, hudStatus,
          confirmation ? [] : overlayButtons, selectedButtonIndex);
      } else if (gameState === CONFIG.STATES.GAME_OVER) {
        this._drawFailureOverlay(ctx, scene, confirmation ? [] : overlayButtons, selectedButtonIndex);
      } else if (paused) {
        this._drawPauseOverlay(ctx, confirmation ? [] : overlayButtons, selectedButtonIndex);
      }
      this._drawTutorialPopup(ctx, scene.tutorial);
      if (confirmation) {
        this._drawConfirmationOverlay(ctx, confirmation, overlayButtons, selectedButtonIndex);
      }
    }

    _shouldDrawGeometry(geometry) {
      return !geometry.destroyed && (
        geometry.enabled !== false ||
        (geometry.renderOpacity !== undefined && geometry.renderOpacity > 0)
      );
    }

    _drawCollectible(ctx, item, elapsed) {
      const bob = Math.sin(elapsed * 3 + item.x) * 4;
      ctx.save();
      ctx.translate(item.x + item.width / 2, item.y + item.height / 2 + bob);
      ctx.rotate(elapsed * 1.4);
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#fff2bd';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -item.height / 2);
      ctx.lineTo(item.width / 2, 0);
      ctx.lineTo(0, item.height / 2);
      ctx.lineTo(-item.width / 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _drawBackground(ctx, elapsed) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      this._ensureGradients(ctx);
      ctx.fillStyle = this.backgroundGradient;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      const horizonY = 410;
      ctx.fillStyle = this.horizonGlow;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      ctx.save();
      for (let i = 0; i < 42; i += 1) {
        const x = (i * 197 + 31) % WIDTH;
        const y = 52 + ((i * 83) % 320);
        const pulse = 0.35 + (Math.sin(elapsed * 1.5 + i) + 1) * 0.2;
        ctx.globalAlpha = pulse;
        ctx.fillStyle = i % 4 === 0 ? THEME.secondaryMagenta : THEME.primaryCyan;
        ctx.fillRect(x, y, i % 5 === 0 ? 3 : 2, 2);
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(118, 157, 211, 0.12)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i += 1) {
        const x = 70 + i * 165;
        const buildingHeight = 45 + ((i * 47) % 95);
        ctx.fillStyle = 'rgba(7, 13, 29, 0.55)';
        ctx.fillRect(x, horizonY - buildingHeight, 88, buildingHeight);
        ctx.strokeRect(x, horizonY - buildingHeight, 88, buildingHeight);
      }
    }

    _drawFloor(ctx, elapsed) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      const horizonY = 438;
      this._ensureGradients(ctx);
      ctx.fillStyle = this.floorGradient;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(WIDTH, horizonY);
      ctx.lineTo(WIDTH, HEIGHT);
      ctx.lineTo(0, HEIGHT);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = THEME.gridLine;
      ctx.lineWidth = 1;
      for (let i = -8; i <= 8; i += 1) {
        ctx.beginPath();
        ctx.moveTo(WIDTH / 2 + i * 24, horizonY);
        ctx.lineTo(WIDTH / 2 + i * 112, HEIGHT);
        ctx.stroke();
      }

      const offset = (elapsed * 54) % 54;
      for (let i = 0; i < 9; i += 1) {
        const progress = (i + offset / 54) / 9;
        const y = horizonY + progress * progress * (HEIGHT - horizonY);
        ctx.globalAlpha = 0.12 + progress * 0.45;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(WIDTH, horizonY);
      ctx.stroke();
    }

    _drawPlatform(ctx, platform) {
      const accent = platform.color || (
        platform.type === 'moving' ? '#76a8ff' : CONFIG.THEME.primaryCyan
      );
      ctx.save();
      ctx.globalAlpha = platform.renderOpacity === undefined ? 1 : platform.renderOpacity;
      const centerX = platform.x + platform.width / 2;
      const centerY = platform.y + platform.height / 2;
      ctx.translate(centerX, centerY);
      ctx.rotate(platform.rotation || 0);
      ctx.translate(-centerX, -centerY);
      if (platform.transformFlash > 0) {
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 28 * (platform.transformFlash / 0.55);
      }
      ctx.shadowColor = accent;
      ctx.shadowBlur = Math.max(ctx.shadowBlur, platform.dangerous
        ? 22
        : platform.type === 'disappearing' && platform.disappearTimer !== null ? 5 : 14);
      ctx.fillStyle = '#111d31';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.fillRect(platform.x, platform.y, platform.width, platform.height);
      ctx.strokeRect(platform.x, platform.y, platform.width, platform.height);
      ctx.shadowBlur = 0;
      ctx.fillStyle = accent;
      ctx.fillRect(platform.x + 8, platform.y + platform.height - 4, platform.width - 16, 3);
      if (platform.type === 'moving' || platform.type === 'disappearing' || platform.type === 'switch') {
        ctx.globalAlpha = platform.type === 'disappearing' && platform.disappearTimer !== null
          ? 0.35
          : 0.8;
        for (let x = platform.x + 14; x < platform.x + platform.width - 8; x += 24) {
          ctx.fillRect(x, platform.y + 4, 8, 2);
        }
      }
      if (platform.transformFlash > 0) {
        ctx.globalAlpha = platform.renderOpacity === undefined ? 1 : platform.renderOpacity;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 18 * (platform.transformFlash / 0.55);
        ctx.strokeRect(platform.x - 2, platform.y - 2, platform.width + 4, platform.height + 4);
      }
      ctx.restore();
    }

    _drawVisualEffects(ctx, effects) {
      if (!effects || effects.length === 0) {
        return;
      }
      ctx.save();
      for (const effect of effects) {
        const progress = 1 - effect.life / effect.duration;
        const alpha = Math.max(0, 1 - progress);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = effect.color;
        ctx.fillStyle = effect.color;
        if (effect.type === 'ring') {
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, 5 + progress * effect.size, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(effect.x, effect.y, Math.max(0.5, effect.size * alpha), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawFinishGate(ctx, gate, activationCount, switchCount) {
      const open = activationCount >= switchCount;
      const accent = open ? CONFIG.THEME.primaryCyan : CONFIG.THEME.secondaryMagenta;
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = open ? 16 : 10;
      ctx.lineWidth = 3;
      ctx.strokeRect(gate.x, gate.y, gate.width, gate.height);
      ctx.textAlign = 'center';
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(open ? 'EXIT OPEN' : 'FINISH', gate.x + gate.width / 2, gate.y - 10);
      if (open) {
        ctx.beginPath();
        ctx.moveTo(gate.x + gate.width / 2 - 12, gate.y + gate.height / 2);
        ctx.lineTo(gate.x + gate.width / 2 + 8, gate.y + gate.height / 2);
        ctx.lineTo(gate.x + gate.width / 2 + 1, gate.y + gate.height / 2 - 8);
        ctx.moveTo(gate.x + gate.width / 2 + 8, gate.y + gate.height / 2);
        ctx.lineTo(gate.x + gate.width / 2 + 1, gate.y + gate.height / 2 + 8);
        ctx.stroke();
      } else {
        for (let x = gate.x + 12; x < gate.x + gate.width; x += 16) {
          ctx.beginPath();
          ctx.moveTo(x, gate.y + 3);
          ctx.lineTo(x, gate.y + gate.height - 3);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawSwitch(ctx, switchObject, elapsed) {
      const accent = switchObject.activated
        ? CONFIG.THEME.primaryCyan
        : switchObject.nextInSequence
          ? '#ffd166'
          : switchObject.locked
            ? '#ff5577'
            : switchObject.color || CONFIG.THEME.secondaryMagenta;
      const pulse = switchObject.locked
        ? 0.45
        : 0.65 + (Math.sin(elapsed * 4 + switchObject.x) + 1) * 0.17;
      ctx.save();
      ctx.shadowColor = accent;
      ctx.shadowBlur = 18 * pulse;
      ctx.fillStyle = 'rgba(9, 19, 37, 0.95)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(switchObject.x, switchObject.y, switchObject.width, switchObject.height, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(switchObject.x + 8, switchObject.y + switchObject.height / 2 - 2, switchObject.width - 16, 4);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#eef6ff';
      ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(switchObject.label || '', switchObject.x + switchObject.width / 2, switchObject.y - 5);
      ctx.textBaseline = 'alphabetic';
      if (switchObject.locked || switchObject.nextInSequence) {
        ctx.fillStyle = switchObject.locked ? '#ff8b9e' : '#ffd166';
        ctx.font = '700 8px "Segoe UI", system-ui, sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(
          switchObject.locked ? 'LOCKED' : 'NEXT',
          switchObject.x + switchObject.width / 2,
          switchObject.y + switchObject.height + 2
        );
        ctx.textBaseline = 'alphabetic';
      }
      if (switchObject.activationFlash > 0) {
        ctx.globalAlpha = switchObject.activationFlash / 0.6;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(
          switchObject.x - 8,
          switchObject.y - 7,
          switchObject.width + 16,
          switchObject.height + 14,
          8
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawObstacle(ctx, obstacle) {
      const accent = obstacle.color || '#ff5577';
      ctx.save();
      ctx.globalAlpha = obstacle.renderOpacity === undefined ? 1 : obstacle.renderOpacity;
      const centerX = obstacle.x + obstacle.width / 2;
      const centerY = obstacle.y + obstacle.height / 2;
      ctx.translate(centerX, centerY);
      ctx.rotate(obstacle.rotation || 0);
      ctx.translate(-centerX, -centerY);
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#241526';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(obstacle.x + obstacle.width / 2, obstacle.y);
      ctx.lineTo(obstacle.x + obstacle.width, obstacle.y + obstacle.height);
      ctx.lineTo(obstacle.x, obstacle.y + obstacle.height);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (obstacle.transformFlash > 0) {
        ctx.globalAlpha = obstacle.transformFlash / 0.55;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 18 * (obstacle.transformFlash / 0.55);
        ctx.strokeRect(
          obstacle.x - 2,
          obstacle.y - 2,
          obstacle.width + 4,
          obstacle.height + 4
        );
      }
      ctx.restore();
    }

    _drawWall(ctx, wall) {
      const accent = wall.color || CONFIG.THEME.secondaryMagenta;
      ctx.save();
      ctx.globalAlpha = wall.renderOpacity === undefined ? 1 : wall.renderOpacity;
      const centerX = wall.x + wall.width / 2;
      const centerY = wall.y + wall.height / 2;
      ctx.translate(centerX, centerY);
      ctx.rotate(wall.rotation || 0);
      ctx.translate(-centerX, -centerY);
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#111d31';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.fillRect(wall.x, wall.y, wall.width, wall.height);
      ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
      if (wall.transformFlash > 0) {
        ctx.globalAlpha = wall.transformFlash / 0.55;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 18 * (wall.transformFlash / 0.55);
        ctx.strokeRect(wall.x - 2, wall.y - 2, wall.width + 4, wall.height + 4);
      }
      ctx.restore();
    }

    _drawHazard(ctx, hazard, elapsed) {
      ctx.save();
      ctx.globalAlpha = hazard.active === false ? 0.35 : 1;
      ctx.shadowColor = hazard.warning ? '#fff2a6' : hazard.color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#241526';
      ctx.strokeStyle = hazard.color;
      ctx.lineWidth = 2;
      if (hazard.type === 'spike') {
        const spikeWidth = Math.max(12, Math.min(20, hazard.height));
        for (let x = hazard.x; x < hazard.x + hazard.width; x += spikeWidth) {
          const width = Math.min(spikeWidth, hazard.x + hazard.width - x);
          ctx.beginPath();
          ctx.moveTo(x, hazard.y + hazard.height);
          ctx.lineTo(x + width / 2, hazard.y);
          ctx.lineTo(x + width, hazard.y + hazard.height);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (hazard.type === 'block' || hazard.type === 'timeTrap') {
        ctx.fillRect(hazard.x, hazard.y, hazard.width, hazard.height);
        ctx.strokeRect(hazard.x, hazard.y, hazard.width, hazard.height);
        ctx.shadowBlur = 0;
        ctx.beginPath();
        if (hazard.type === 'block') {
          ctx.moveTo(hazard.x + 4, hazard.y + 4);
          ctx.lineTo(hazard.x + hazard.width - 4, hazard.y + hazard.height - 4);
          ctx.moveTo(hazard.x + hazard.width - 4, hazard.y + 4);
          ctx.lineTo(hazard.x + 4, hazard.y + hazard.height - 4);
        } else {
          for (let x = hazard.x + 8; x < hazard.x + hazard.width; x += 10) {
            ctx.moveTo(x, hazard.y + 4);
            ctx.lineTo(x, hazard.y + hazard.height - 4);
          }
        }
        ctx.stroke();
      } else {
        ctx.fillRect(hazard.x, hazard.y, hazard.width, hazard.height);
        ctx.strokeRect(hazard.x, hazard.y, hazard.width, hazard.height);
        ctx.shadowBlur = 0;
        ctx.beginPath();
        if (hazard.type === 'moving') {
          ctx.moveTo(hazard.x + hazard.width * 0.2, hazard.y + hazard.height / 2);
          ctx.lineTo(hazard.x + hazard.width / 2, hazard.y + hazard.height * 0.18);
          ctx.lineTo(hazard.x + hazard.width * 0.8, hazard.y + hazard.height / 2);
          ctx.lineTo(hazard.x + hazard.width / 2, hazard.y + hazard.height * 0.82);
        } else {
          const segments = 5;
          for (let i = 0; i <= segments; i += 1) {
            const x = hazard.x + (hazard.width * i) / segments;
            const y = hazard.y + (i % 2 === 0 ? 8 : hazard.height - 8);
            if (i === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          }
        }
        ctx.stroke();
      }
      if (hazard.warning) {
        const pulse = 0.55 + (Math.sin(elapsed * 18) + 1) * 0.2;
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = '#fff2a6';
        ctx.shadowColor = '#fff2a6';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 2;
        ctx.strokeRect(
          hazard.x - 4,
          hazard.y - 4,
          hazard.width + 8,
          hazard.height + 8
        );
        const markerX = hazard.x + hazard.width / 2;
        const markerY = Math.max(26, hazard.y - 12);
        ctx.fillStyle = '#fff2a6';
        ctx.beginPath();
        ctx.moveTo(markerX, markerY - 7);
        ctx.lineTo(markerX + 7, markerY + 6);
        ctx.lineTo(markerX - 7, markerY + 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#241526';
        ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', markerX, markerY + 1);
      }
      ctx.restore();
    }

    _drawCheckpoint(ctx, checkpoint) {
      const accent = checkpoint.activated ? CONFIG.THEME.primaryCyan : '#76a8ff';
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = checkpoint.activated ? 16 : 8;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(checkpoint.x + 5, checkpoint.y + checkpoint.height);
      ctx.lineTo(checkpoint.x + 5, checkpoint.y);
      ctx.lineTo(checkpoint.x + checkpoint.width, checkpoint.y + 8);
      ctx.lineTo(checkpoint.x + 5, checkpoint.y + 17);
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }

    _drawPlayer(ctx, player) {
      if (player.invulnerabilityTimer > 0 &&
          Math.floor(player.invulnerabilityTimer * 12) % 2 === 0) {
        return;
      }
      const accent = player.color || CONFIG.THEME.primaryCyan;
      const phase = player.animationTime || 0;
      const running = player.state === 'running';
      const jumping = player.state === 'jumping';
      const bob = running ? Math.abs(Math.sin(phase * 12)) * 2 : Math.sin(phase * 3) * 1.5;
      const legSwing = running ? Math.sin(phase * 12) * 5 : jumping ? 3 : 0;
      const armSwing = running ? Math.sin(phase * 12) * 6 : jumping ? -5 : 0;
      const landingProgress = player.landingEffect > 0
        ? 1 - player.landingEffect / player.landingEffectDuration
        : 0;
      const landingSquash = Math.sin(landingProgress * Math.PI) * 0.09;

      ctx.save();
      ctx.translate(player.x + player.width / 2, player.groundY);
      ctx.scale(1 + landingSquash * 0.6, 1 - landingSquash);
      ctx.translate(-(player.x + player.width / 2), -player.groundY);
      ctx.globalAlpha = jumping ? 0.42 : 0.72;
      ctx.fillStyle = '#030711';
      ctx.beginPath();
      ctx.ellipse(
        player.x + player.width / 2,
        player.groundY + 2,
        player.width * (jumping ? 0.4 : 0.58),
        5,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      if (player.landingEffect > 0) {
        const progress = 1 - player.landingEffect / player.landingEffectDuration;
        ctx.globalAlpha = (1 - progress) * 0.75;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(
          player.x + player.width / 2,
          player.groundY + 2,
          player.width * (0.45 + progress * 0.5),
          2 + progress * 4,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.translate(player.x + player.width / 2, 0);
      ctx.scale(player.facing || 1, 1);
      ctx.translate(-(player.x + player.width / 2), 0);

      const top = player.y + bob;
      if (running) {
        ctx.globalAlpha = Math.min(0.45, Math.abs(player.velocity.x) / 700);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(player.x + 7, top + 39);
        ctx.lineTo(player.x - 13, top + 39);
        ctx.moveTo(player.x + 13, top + 50);
        ctx.lineTo(player.x - 5, top + 50);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.shadowColor = accent;
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#eaf5ff';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x + player.width / 2, top + 14, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#091323';
      ctx.beginPath();
      ctx.roundRect(player.x + player.width / 2 - 8, top + 11, 16, 7, 3);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(player.x + player.width / 2 - 5, top + 13, 10, 2);

      ctx.fillStyle = '#dcecff';
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.roundRect(player.x + 7, top + 29, player.width - 14, player.height - 52, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(player.x + 11, top + 43, player.width - 22, 4);

      ctx.strokeStyle = '#dcecff';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(player.x + 8, top + 37);
      ctx.lineTo(player.x + 4 + armSwing, top + (jumping ? 28 : 51));
      ctx.moveTo(player.x + player.width - 8, top + 37);
      ctx.lineTo(player.x + player.width - 4 - armSwing, top + (jumping ? 28 : 51));
      ctx.stroke();

      const legsY = top + player.height - 24;
      ctx.fillStyle = '#14243b';
      ctx.beginPath();
      ctx.roundRect(player.x + player.width / 2 - 12 + legSwing, legsY, 10, 19, 4);
      ctx.roundRect(player.x + player.width / 2 + 2 - legSwing, legsY, 10, 19, 4);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(player.x + player.width / 2 - 12 + legSwing, top + player.height - 7, 10, 3);
      ctx.fillRect(player.x + player.width / 2 + 2 - legSwing, top + player.height - 7, 10, 3);
      if (player.hitFlashTimer > 0) {
        ctx.globalAlpha = player.hitFlashTimer / 0.24;
        ctx.fillStyle = 'rgba(255, 65, 92, 0.45)';
        ctx.fillRect(player.x, player.y, player.width, player.height);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ff415c';
        ctx.lineWidth = 3;
        ctx.strokeRect(player.x - 2, player.y - 2, player.width + 4, player.height + 4);
      }
      ctx.restore();
    }

    _drawHud(ctx, scene, status) {
      const { WIDTH, THEME } = CONFIG;
      const switchesActivated = status ? status.switchesActivated : scene.activationCount || 0;
      const switchTotal = status ? status.switchTotal : scene.switches.length;
      const checkpointTotal = status ? status.checkpointTotal : (scene.checkpoints || []).length;
      const checkpointsActivated = status
        ? status.checkpointsActivated
        : (scene.checkpoints || []).filter((checkpoint) => checkpoint.activated).length;
      const itemsCollected = status ? status.itemsCollected : (scene.items || []).filter((item) => item.collected).length;
      const itemTotal = status ? status.itemTotal : (scene.items || []).length;
      const players = status ? status.players : scene.players || [];
      ctx.save();
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(5, 10, 22, 0.78)';
      ctx.fillRect(28, 26, 260, 42);
      ctx.strokeStyle = THEME.panelBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(28, 26, 260, 42);
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(status && status.levelName || scene.name || 'SWITCH RUNNER // TRAINING', 42, 47);
      if (scene.instructions) {
        ctx.fillStyle = 'rgba(5, 10, 22, 0.82)';
        ctx.fillRect(28, 80, 650, 42);
        ctx.strokeStyle = THEME.panelBorder;
        ctx.strokeRect(28, 80, 650, 42);
        ctx.textAlign = 'left';
        ctx.fillStyle = THEME.textPrimary;
        ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(scene.instructions, 42, 105, 622);
      }
      if (scene.switchPuzzle) {
        this._drawSwitchSequence(ctx, scene);
      }
      this._drawObjectivePanel(ctx, status, switchesActivated, switchTotal, itemsCollected, itemTotal,
        checkpointsActivated, checkpointTotal);

      ctx.fillStyle = THEME.textMuted;
      ctx.font = '500 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('ESC  //  PAUSE', WIDTH - 32, 48);
      ctx.fillStyle = THEME.primaryCyan;
      ctx.textAlign = 'right';
      ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`SWITCHES // ${switchesActivated}/${switchTotal}`, WIDTH - 32, 82);
      ctx.fillStyle = switchesActivated >= switchTotal
        ? THEME.primaryCyan
        : THEME.textMuted;
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        switchesActivated >= switchTotal ? 'GATE OPEN // REACH EXIT' : 'ACTIVATE ALL SWITCHES',
        WIDTH - 32,
        101
      );
      const timeRemaining = status ? status.timeRemaining : scene.timeRemaining;
      if (timeRemaining !== null && timeRemaining !== undefined) {
        const seconds = Math.ceil(timeRemaining);
        const minutes = Math.floor(seconds / 60);
        const remainder = String(seconds % 60).padStart(2, '0');
        ctx.fillStyle = seconds <= 15 ? '#ff5577' : THEME.primaryCyan;
        ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(`TIME // ${minutes}:${remainder}`, WIDTH - 32, 120);
      }
      for (let index = 0; index < players.length; index += 1) {
        const player = players[index];
        ctx.textAlign = 'right';
        ctx.fillStyle = player.hitFlashTimer > 0 ? '#ff415c' : player.color;
        ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(
          `${player.name || (index === 0 ? 'CYAN' : 'MAGENTA')} HP ${player.health}/${player.maxHealth}`,
          WIDTH - 32,
          150 + index * 20
        );
      }
      ctx.textAlign = 'right';
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`SCORE // ${String(status ? status.score : 0).padStart(5, '0')}`, WIDTH - 32, 194);
      ctx.fillStyle = THEME.textMuted;
      ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
      const activeCheckpointLabels = status && status.playerCheckpoints
        ? ` // C:${status.playerCheckpoints[0]} M:${status.playerCheckpoints[1]}`
        : '';
      ctx.fillText(
        `CHECKPOINTS // ${checkpointTotal
          ? `${checkpointsActivated}/${checkpointTotal}${activeCheckpointLabels}`
          : 'NONE'}`,
        WIDTH - 32,
        214
      );
      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.textMuted;
      ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('MOVE: A / LEFT ARROW, D / RIGHT ARROW     JUMP: SPACE     PAUSE: ESC', WIDTH / 2, 690);
      ctx.restore();
    }

    _drawObjectivePanel(ctx, status, switchesActivated, switchTotal, itemsCollected,
      itemTotal, checkpointsActivated, checkpointTotal) {
      const { THEME } = CONFIG;
      const objective = status ? status.objective : 'Activate switches and reach the finish gate.';
      ctx.fillStyle = 'rgba(5, 10, 22, 0.82)';
      ctx.fillRect(28, 174, 650, 50);
      ctx.strokeStyle = THEME.panelBorder;
      ctx.strokeRect(28, 174, 650, 50);
      ctx.textAlign = 'left';
      ctx.fillStyle = THEME.textMuted;
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('OBJECTIVE', 42, 185);
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(objective, 42, 199, 620);
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      const checkpointProgress = checkpointTotal
        ? `${checkpointsActivated}/${checkpointTotal}`
        : '--';
      ctx.fillText(
        `PROGRESS // SWITCHES ${switchesActivated}/${switchTotal}   ITEMS ${itemsCollected}/${itemTotal}   CHECKPOINTS ${checkpointProgress}`,
        42,
        213
      );
    }

    _drawSwitchSequence(ctx, scene) {
      const { sequence } = scene.switchPuzzle;
      const panelX = 28;
      const panelY = 132;
      const panelWidth = 450;
      const panelHeight = 36;
      ctx.fillStyle = 'rgba(5, 10, 22, 0.88)';
      ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
      ctx.strokeStyle = CONFIG.THEME.panelBorder;
      ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = CONFIG.THEME.textMuted;
      ctx.fillText('ORDER', panelX + 12, panelY + panelHeight / 2);

      const chipX = panelX + 86;
      const chipWidth = 28;
      const chipStep = 48;
      sequence.forEach((switchId, index) => {
        const switchObject = scene.switches.find((item) => item.id === switchId);
        const x = chipX + index * chipStep;
        const color = switchObject && switchObject.activated
          ? CONFIG.THEME.primaryCyan
          : index === scene.activationCount
            ? '#ffd166'
            : '#ff718d';
        ctx.fillStyle = 'rgba(9, 19, 37, 0.95)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x, panelY + 8, chipWidth, 20, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(switchObject ? switchObject.label : '?', x + chipWidth / 2, panelY + 18);
        if (index < sequence.length - 1) {
          ctx.fillStyle = CONFIG.THEME.textMuted;
          ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
          ctx.fillText('>', x + 38, panelY + 18);
        }
      });
      ctx.textBaseline = 'alphabetic';
    }

    _drawTutorialPopup(ctx, tutorial) {
      if (!tutorial) {
        return;
      }
      const popup = tutorial.toastTimer > 0 ? tutorial.toast : tutorial.hint;
      if (!popup) {
        return;
      }

      const alpha = tutorial.toastTimer > 0
        ? Math.min(1, tutorial.toastTimer / 0.35)
        : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(5, 10, 22, 0.9)';
      const isErrorToast = tutorial.toastTimer > 0 && tutorial.toast.type === 'error';
      ctx.strokeStyle = isErrorToast
        ? '#ff5577'
        : tutorial.toastTimer > 0
          ? CONFIG.THEME.primaryCyan
          : CONFIG.THEME.panelBorder;
      ctx.lineWidth = 2;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(28, 82, 430, 72, 8);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.textAlign = 'left';
      ctx.fillStyle = isErrorToast
        ? '#ff8b9e'
        : tutorial.toastTimer > 0
          ? CONFIG.THEME.primaryCyan
          : CONFIG.THEME.textPrimary;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(popup.title, 44, 108);
      ctx.fillStyle = CONFIG.THEME.textMuted;
      ctx.font = '500 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(popup.message, 44, 132, 398);
      ctx.restore();
    }

    _drawCompletionOverlay(ctx, scene, status, buttons, selectedButtonIndex) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      ctx.save();
      ctx.fillStyle = 'rgba(3, 7, 17, 0.68)';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = THEME.panelBg;
      ctx.strokeStyle = THEME.primaryCyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - 340, HEIGHT / 2 - 155, 680, 310, 12);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(scene.levelNumber
        ? `LEVEL ${scene.levelNumber} COMPLETE`
        : 'TRAINING COMPLETE', WIDTH / 2, HEIGHT / 2 - 116);
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('ALL SWITCHES ACTIVATED // EXIT REACHED', WIDTH / 2, HEIGHT / 2 - 88);
      this._drawScoreBreakdown(ctx, status && status.scoreSummary, WIDTH / 2, HEIGHT / 2 - 52);
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `LEVEL SCORE // ${String(status && status.scoreSummary ? status.scoreSummary.finalScore : 0).padStart(5, '0')}`,
        WIDTH / 2,
        HEIGHT / 2 + 52
      );
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`TOTAL SCORE // ${String(status ? status.score : 0).padStart(5, '0')}`,
        WIDTH / 2, HEIGHT / 2 + 76);
      this._drawActionButtons(ctx, buttons, selectedButtonIndex);
      ctx.restore();
    }

    _drawVictoryOverlay(ctx, status, buttons, selectedButtonIndex) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      ctx.save();
      ctx.fillStyle = 'rgba(3, 7, 17, 0.72)';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = THEME.panelBg;
      ctx.strokeStyle = THEME.primaryCyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - 340, HEIGHT / 2 - 155, 680, 310, 12);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('VICTORY', WIDTH / 2, HEIGHT / 2 - 116);
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('ALL FOUR LEVELS COMPLETE', WIDTH / 2, HEIGHT / 2 - 88);
      this._drawScoreBreakdown(ctx, status && status.scoreSummary, WIDTH / 2, HEIGHT / 2 - 52);
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(
        `LEVEL 4 SCORE // ${String(status && status.scoreSummary ? status.scoreSummary.finalScore : 0).padStart(5, '0')}`,
        WIDTH / 2,
        HEIGHT / 2 + 52
      );
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`FINAL SCORE // ${String(status ? status.score : 0).padStart(5, '0')}`,
        WIDTH / 2, HEIGHT / 2 + 76);
      this._drawActionButtons(ctx, buttons, selectedButtonIndex);
      ctx.restore();
    }

    _drawScoreBreakdown(ctx, summary, centerX, topY) {
      const { THEME } = CONFIG;
      const score = summary || {};
      const rows = [
        [
          `SWITCHES +${score.switchPoints || 0} (${score.switchesActivated || 0})`,
          `ITEMS +${score.itemPoints || 0} (${score.itemsCollected || 0})`,
        ],
        [
          `CHECKPOINTS +${score.checkpointPoints || 0} (${score.checkpointsActivated || 0})`,
          `TIME BONUS +${score.timeBonusPoints || 0}`,
        ],
        [
          `COMPLETION +${score.completionPoints || 0}`,
          `DAMAGE -${score.damagePenalty || 0} (${score.damageCount || 0})`,
        ],
        [
          `DEATHS -${score.deathPenalty || 0} (${score.deathCount || 0})`,
          '',
        ],
      ];
      ctx.textAlign = 'left';
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      rows.forEach((row, index) => {
        const y = topY + index * 22;
        ctx.fillText(row[0], centerX - 280, y);
        if (row[1]) {
          ctx.fillText(row[1], centerX + 30, y);
        }
      });
    }

    _drawFailureOverlay(ctx, scene, buttons, selectedButtonIndex) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      ctx.save();
      ctx.fillStyle = 'rgba(3, 7, 17, 0.72)';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = THEME.panelBg;
      ctx.strokeStyle = '#ff5577';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - 310, HEIGHT / 2 - 115, 620, 230, 12);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('GAME OVER', WIDTH / 2, HEIGHT / 2 - 55);
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`LEVEL ${scene.levelNumber} // TIMER EXPIRED`, WIDTH / 2, HEIGHT / 2 - 20);
      this._drawActionButtons(ctx, buttons, selectedButtonIndex);
      ctx.restore();
    }

    _drawPauseOverlay(ctx, buttons, selectedButtonIndex) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      ctx.save();
      ctx.fillStyle = 'rgba(3, 7, 17, 0.68)';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = THEME.panelBg;
      ctx.strokeStyle = THEME.primaryCyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - 310, HEIGHT / 2 - 120, 620, 240, 12);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '800 38px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PAUSED', WIDTH / 2, HEIGHT / 2 - 55);
      ctx.fillStyle = THEME.primaryCyan;
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('GAME PAUSED', WIDTH / 2, HEIGHT / 2 - 20);
      this._drawActionButtons(ctx, buttons, selectedButtonIndex);
      ctx.restore();
    }

    _drawActionButtons(ctx, buttons, selectedButtonIndex) {
      for (let index = 0; index < (buttons || []).length; index += 1) {
        const button = buttons[index];
        const selected = index === selectedButtonIndex;
        const color = button.danger ? '#ff718d' : CONFIG.THEME.primaryCyan;
        ctx.save();
        ctx.fillStyle = selected ? 'rgba(0, 240, 255, 0.2)' : 'rgba(8, 14, 28, 0.94)';
        ctx.strokeStyle = selected ? '#ffffff' : color;
        ctx.lineWidth = selected ? 2 : 1;
        ctx.shadowColor = color;
        ctx.shadowBlur = selected ? 14 : 0;
        ctx.beginPath();
        ctx.roundRect(button.x, button.y, button.width, button.height, 7);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = CONFIG.THEME.textPrimary;
        ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(button.label, button.x + button.width / 2,
          button.y + button.height / 2, button.width - 14);
        ctx.restore();
      }
    }

    _drawConfirmationOverlay(ctx, confirmation, buttons, selectedButtonIndex) {
      const { WIDTH, HEIGHT, THEME } = CONFIG;
      const restart = confirmation.action === 'restart';
      ctx.save();
      ctx.fillStyle = 'rgba(3, 7, 17, 0.76)';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = THEME.panelBg;
      ctx.strokeStyle = restart ? '#ff718d' : THEME.primaryCyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WIDTH / 2 - 300, HEIGHT / 2 - 115, 600, 230, 12);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.textPrimary;
      ctx.font = '800 28px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(restart ? 'RESTART LEVEL?' : 'RETURN TO MAIN MENU?',
        WIDTH / 2, HEIGHT / 2 - 50);
      ctx.fillStyle = THEME.textMuted;
      ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(confirmation.message, WIDTH / 2, HEIGHT / 2 - 15, 520);
      ctx.font = '500 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PRESS Y TO CONFIRM // N OR ESC TO CANCEL',
        WIDTH / 2, HEIGHT / 2 + 25);
      this._drawActionButtons(ctx, buttons, selectedButtonIndex);
      ctx.restore();
    }
  }

  SwitchRunner.GameRenderer = GameRenderer;
  window.SwitchRunner = SwitchRunner;
})();
