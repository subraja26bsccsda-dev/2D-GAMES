(() => {
  'use strict';

  const SwitchRunner = window.SwitchRunner || {};
  const { CONFIG } = SwitchRunner;

  /**
   * Player movement and animation state in the shared logical canvas space.
   */
  class Player {
    constructor({ x, groundY, width, height, speed, color }) {
      this.x = x;
      this.y = groundY - height;
      this.width = width;
      this.height = height;
      this.velocity = { x: 0, y: 0 };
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
    }

    /**
     * Advances movement and animation state using directional input.
     * @param {number} dt
     * @param {{ left: boolean, right: boolean, jump: boolean }} input
     */
    update(dt, input) {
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

      const maxX = CONFIG.WIDTH - this.width;
      const nextX = this.x + this.velocity.x * dt;
      if (nextX <= 0) {
        this.x = 0;
        if (this.velocity.x < 0) {
          this.velocity.x = 0;
        }
      } else if (nextX >= maxX) {
        this.x = maxX;
        if (this.velocity.x > 0) {
          this.velocity.x = 0;
        }
      } else {
        this.x = nextX;
      }

      const jumpPressed = input.jump && !this.jumpHeld;
      this.jumpHeld = input.jump;
      if (jumpPressed && this.isGrounded) {
        this.velocity.y = -this.jumpForce;
        this.isGrounded = false;
      }

      this.landingEffect = Math.max(0, this.landingEffect - dt);
      if (!this.isGrounded) {
        this.velocity.y += this.gravity * dt;
        this.y += this.velocity.y * dt;
        const groundPosition = this.groundY - this.height;
        if (this.velocity.y >= 0 && this.y >= groundPosition) {
          this.y = groundPosition;
          this.velocity.y = 0;
          this.isGrounded = true;
          this.landingEffect = this.landingEffectDuration;
        }
      }

      this.state = this.isGrounded
        ? Math.abs(this.velocity.x) > 5 ? 'running' : 'idle'
        : 'jumping';
      this.animationTime += dt;
    }
  }

  SwitchRunner.Player = Player;
  window.SwitchRunner = SwitchRunner;
})();
