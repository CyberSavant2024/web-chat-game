import Phaser from 'phaser'
import type { WASDKeys, InputState } from '../types'

/**
 * Manages keyboard input for player movement
 */
export class InputManager {
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys | null = null
  private wasd: WASDKeys | null = null
  private readonly scene: Phaser.Scene

  constructor(scene: Phaser.Scene) {
    this.scene = scene
  }

  /**
   * Initialize keyboard bindings. Call in scene create().
   */
  init(): boolean {
    const keyboard = this.scene.input.keyboard
    if (!keyboard) return false

    this.cursors = keyboard.createCursorKeys()
    this.wasd = keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
    }) as WASDKeys

    return true
  }

  /**
   * Check if input is ready
   */
  isReady(): boolean {
    return this.cursors !== null && this.wasd !== null
  }

  /**
   * Get current input state
   */
  getState(): InputState {
    if (!this.cursors || !this.wasd) {
      return { left: false, right: false, up: false, down: false }
    }

    return {
      left: this.cursors.left?.isDown || this.wasd.left?.isDown || false,
      right: this.cursors.right?.isDown || this.wasd.right?.isDown || false,
      up: this.cursors.up?.isDown || this.wasd.up?.isDown || false,
      down: this.cursors.down?.isDown || this.wasd.down?.isDown || false,
    }
  }
}
