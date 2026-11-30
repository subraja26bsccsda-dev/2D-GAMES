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
      this.state = 'idle';
      this.color = color;
      this.facing = 1;
      this.groundY = groundY;
      this.animationTime = 0;
      this.isGrounded = true;
      this.jumpAvailable = true;
    }

    /**
     * Advances movement and animation state using directional input.
     * @param {number} dt
     * @param {{ left: boolean, right: boolean, jump: boolean }} input
     */
    update(dt, input) {
      const direction = Number(input.right) - Number(input.left);
      this.velocity.x = direction * this.speed;
      if (direction !== 0) {
        this.facing = direction;
      }

      this.x = Math.max(
        0,
        Math.min(CONFIG.WIDTH - this.width, this.x + this.velocity.x * dt)
      );

      if (!input.jump) {
        this.jumpAvailable = true;
      } else if (this.isGrounded && this.jumpAvailable) {
        this.velocity.y = -620;
        this.isGrounded = false;
        this.jumpAvailable = false;
      }

      if (!this.isGrounded) {
        this.velocity.y += 1700 * dt;
        this.y += this.velocity.y * dt;
        const groundPosition = this.groundY - this.height;
        if (this.y >= groundPosition) {
          this.y = groundPosition;
          this.velocity.y = 0;
          this.isGrounded = true;
        }
      }

      this.state = this.isGrounded
        ? direction === 0 ? 'idle' : 'running'
        : 'jumping';
      this.animationTime += dt;
    }
  }

  SwitchRunner.Player = Player;
  window.SwitchRunner = SwitchRunner;
})();
