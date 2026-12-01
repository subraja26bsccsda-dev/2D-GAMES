(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};
  const { CONFIG } = SwitchRunner;

  /**
   * Player movement and animation state in the shared logical canvas space.
   */
  class Player {
    constructor({
      x,
      groundY,
      width,
      height,
      speed,
      color,
      maxHealth = 3,
      invulnerabilityDuration = 1,
    }) {
      this.x = x;
      this.y = groundY - height;
      this.width = width;
      this.height = height;
      this.velocity = { x: 0, y: 0 };
      this.baseSpeed = speed;
      this.speed = speed;
      this.acceleration = 2100;
      this.friction = 2500;
      this.gravity = 1700;
      this.jumpForce = 620;
      this.state = 'idle';
      this.color = color;
      this.facing = 1;
      this.groundY = groundY;
      this.animationTime = 0;
      this.isGrounded = true;
      this.jumpHeld = false;
      this.landingEffect = 0;
      this.landingEffectDuration = 0.22;
      this.maxHealth = maxHealth;
      this.health = maxHealth;
      this.invulnerabilityDuration = invulnerabilityDuration;
      this.invulnerabilityTimer = 0;
      this.hitFlashTimer = 0;
      this.safePosition = { x, y: this.y, groundY };
      this.checkpointId = null;
    }

    /**
     * Advances movement and animation state using directional input.
     * @param {number} dt
     * @param {{ left: boolean, right: boolean, jump: boolean }} input
     * @param {CollisionSystem} collisionSystem
     * @param {object} level
     */
    update(dt, input, collisionSystem, level) {
      this.invulnerabilityTimer = Math.max(0, this.invulnerabilityTimer - dt);
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.jumpStarted = false;
      const direction = Number(input.right) - Number(input.left);
      if (direction !== 0) {
        this.facing = direction;
      }

      const targetVelocity = direction * this.speed;
      const horizontalRate = direction === 0 ? this.friction : this.acceleration;
      const velocityChange = targetVelocity - this.velocity.x;
      const maxVelocityChange = horizontalRate * dt;
      this.velocity.x += Math.max(
        -maxVelocityChange,
        Math.min(maxVelocityChange, velocityChange)
      );

      const jumpPressed = input.jump && !this.jumpHeld;
      this.jumpHeld = input.jump;
      if (jumpPressed && this.isGrounded) {
        this.velocity.y = -this.jumpForce;
        this.isGrounded = false;
        this.jumpStarted = true;
      }

      this.landingEffect = Math.max(0, this.landingEffect - dt);
      if (!this.isGrounded) {
        this.velocity.y += this.gravity * dt;
      }

      collisionSystem.move(this, dt, level);
      this.state = this.isGrounded
        ? Math.abs(this.velocity.x) > 5 ? 'running' : 'idle'
        : 'jumping';
      this.animationTime += dt;
    }

    takeDamage(amount = 1) {
      if (this.invulnerabilityTimer > 0 || this.health <= 0) {
        return false;
      }
      this.health = Math.max(0, this.health - amount);
      this.invulnerabilityTimer = this.invulnerabilityDuration;
      this.hitFlashTimer = 0.24;
      this.velocity.x = -this.facing * 180;
      this.velocity.y = -220;
      this.isGrounded = false;
      return true;
    }

    setCheckpoint(checkpoint) {
      this.safePosition = {
        x: checkpoint.spawnX === undefined ? checkpoint.x : checkpoint.spawnX,
        y: checkpoint.spawnY === undefined
          ? this.safePosition.groundY - this.height
          : checkpoint.spawnY,
        groundY: checkpoint.spawnY === undefined
          ? this.safePosition.groundY
          : checkpoint.spawnY + this.height,
      };
      this.checkpointId = checkpoint.id;
    }

    recover() {
      this.x = this.safePosition.x;
      this.y = this.safePosition.y;
      this.groundY = this.safePosition.groundY;
      this.velocity.x = 0;
      this.velocity.y = 0;
      this.isGrounded = true;
      this.groundPlatformId = null;
      this.health = this.maxHealth;
      this.invulnerabilityTimer = this.invulnerabilityDuration;
      this.hitFlashTimer = 0.6;
      this.jumpHeld = false;
    }
  }

  SwitchRunner.Player = Player;
  window.SwitchRunner = SwitchRunner;
})();
