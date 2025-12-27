import Phaser from 'phaser'
import { WorldScene } from './scenes/WorldScene'
import { CAMERA } from './config/constants'

export interface GameConfig {
  parent: HTMLElement
  width?: number
  height?: number
}

/**
 * Main Phaser game wrapper with lifecycle management
 */
export class Game {
  private readonly phaserGame: Phaser.Game
  private destroyed = false

  constructor(config: GameConfig) {
    const { parent, width = 800, height = 600 } = config

    const phaserConfig: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent,
      width: parent.clientWidth || width,
      height: parent.clientHeight || height,
      backgroundColor: CAMERA.BACKGROUND_COLOR,
      pixelArt: true,
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scene: [WorldScene],
    }

    this.phaserGame = new Phaser.Game(phaserConfig)
  }

  resize(width: number, height: number): void {
    if (this.destroyed) return
    this.phaserGame.scale.resize(width, height)
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.phaserGame.destroy(true)
  }

  get isDestroyed(): boolean {
    return this.destroyed
  }

  get instance(): Phaser.Game | null {
    return this.destroyed ? null : this.phaserGame
  }
}
