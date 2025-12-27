import Phaser from 'phaser'
import type { InputState, PlayerObject } from '../types'
import { PLAYER } from '../config/constants'

/**
 * Handles player movement based on input state
 */
export class MovementSystem {
  private readonly direction = new Phaser.Math.Vector2()

  /**
   * Update player velocity based on input
   */
  update(player: PlayerObject, input: InputState): void {
    this.direction.set(0, 0)

    if (input.left) this.direction.x -= 1
    if (input.right) this.direction.x += 1
    if (input.up) this.direction.y -= 1
    if (input.down) this.direction.y += 1

    if (this.direction.lengthSq() > 0) {
      this.direction.normalize().scale(PLAYER.SPEED)
    }

    player.body.setVelocity(this.direction.x, this.direction.y)
  }
}
