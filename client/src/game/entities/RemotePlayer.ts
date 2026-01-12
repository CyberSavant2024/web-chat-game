import Phaser from 'phaser'
import type { PlayerState } from '../network/types'
import { PLAYER } from '../config/constants'
import { ChatBubble } from './ChatBubble'

const INTERPOLATION_SPEED = 0.15

type PlayerShape = 'square' | 'circle' | 'triangle'

/**
 * Represents a remote player with client-side interpolation and chat bubbles
 */
export class RemotePlayer {
  readonly id: string
  private playerGraphic: Phaser.GameObjects.Shape
  readonly nameLabel: Phaser.GameObjects.Text

  private scene: Phaser.Scene
  private targetX: number
  private targetY: number
  private velocityX = 0
  private velocityY = 0
  private chatBubbles: ChatBubble[] = []
  private currentShape: PlayerShape

  constructor(
    scene: Phaser.Scene,
    id: string,
    x: number,
    y: number,
    color: number,
    strokeColor: number,
    shape: PlayerShape,
    username?: string
  ) {
    this.scene = scene
    this.id = id
    this.targetX = x
    this.targetY = y
    this.currentShape = shape

    // Create player shape
    this.playerGraphic = this.createShape(scene, x, y, color, strokeColor, shape)
    this.playerGraphic.setDepth(PLAYER.DEPTH - 1) // Slightly below local player

    // Create name label
    this.nameLabel = scene.add.text(x, y - 24, username || id.slice(0, 6), {
      fontSize: '12px',
      color: '#ffffff',
      backgroundColor: '#00000088',
      padding: { x: 4, y: 2 },
    })
    this.nameLabel.setOrigin(0.5, 1)
    this.nameLabel.setDepth(PLAYER.DEPTH)
  }

  private createShape(
    scene: Phaser.Scene,
    x: number,
    y: number,
    color: number,
    strokeColor: number,
    shape: PlayerShape
  ): Phaser.GameObjects.Shape {
    let shapeObj: Phaser.GameObjects.Shape

    switch (shape) {
      case 'circle':
        shapeObj = scene.add.circle(x, y, PLAYER.SIZE / 2, color)
        break
      case 'triangle':
        shapeObj = scene.add.triangle(
          x,
          y,
          PLAYER.SIZE / 2, 0,
          0, PLAYER.SIZE,
          PLAYER.SIZE, PLAYER.SIZE,
          color
        )
        break
      case 'square':
      default:
        shapeObj = scene.add.rectangle(x, y, PLAYER.SIZE, PLAYER.SIZE, color)
        break
    }

    shapeObj.setStrokeStyle(PLAYER.STROKE_WIDTH, strokeColor)
    return shapeObj
  }

  get gameObject(): Phaser.GameObjects.Shape {
    return this.playerGraphic
  }

  /**
   * Update target position from server
   */
  updateFromServer(state: PlayerState): void {
    this.targetX = state.x
    this.targetY = state.y
    this.velocityX = state.velocityX
    this.velocityY = state.velocityY
  }

  /**
   * Update player appearance (color, stroke, shape)
   */
  updateAppearance(color: number, strokeColor: number, shape: PlayerShape): void {
    if (shape !== this.currentShape) {
      // Need to recreate the shape
      const x = this.playerGraphic.x
      const y = this.playerGraphic.y

      this.playerGraphic.destroy()
      this.playerGraphic = this.createShape(this.scene, x, y, color, strokeColor, shape)
      this.playerGraphic.setDepth(PLAYER.DEPTH - 1)

      this.currentShape = shape
    } else {
      this.playerGraphic.setFillStyle(color)
      this.playerGraphic.setStrokeStyle(PLAYER.STROKE_WIDTH, strokeColor)
    }
  }

  /**
   * Interpolate position each frame
   */
  update(delta: number): void {
    // Predict position based on velocity
    const predictedX = this.targetX + this.velocityX * (delta / 1000)
    const predictedY = this.targetY + this.velocityY * (delta / 1000)

    // Interpolate towards predicted position
    const currentX = this.playerGraphic.x
    const currentY = this.playerGraphic.y

    const newX = Phaser.Math.Linear(currentX, predictedX, INTERPOLATION_SPEED)
    const newY = Phaser.Math.Linear(currentY, predictedY, INTERPOLATION_SPEED)

    this.playerGraphic.setPosition(newX, newY)
    this.nameLabel.setPosition(newX, newY - 24)

    // Clean up destroyed bubbles and update positions
    this.chatBubbles = this.chatBubbles.filter((b) => b.isActive())
    this.updateBubblePositions()
  }

  /**
   * Display a chat bubble above this player
   */
  showChatBubble(message: string): void {
    // Remove oldest bubble if we have too many
    if (this.chatBubbles.length >= 3) {
      const oldest = this.chatBubbles.shift()
      oldest?.destroy()
    }

    const bubble = new ChatBubble(this.scene, message)
    this.chatBubbles.push(bubble)
    this.updateBubblePositions()
  }

  private updateBubblePositions(): void {
    let offsetY = 0
    // Stack bubbles from bottom to top (newest at bottom)
    for (let i = this.chatBubbles.length - 1; i >= 0; i--) {
      const bubble = this.chatBubbles[i]
      bubble.setPosition(this.playerGraphic.x, this.playerGraphic.y - 24 - offsetY, 32)
      offsetY += bubble.getHeight() + 4
    }
  }

  /**
   * Clean up game objects
   */
  destroy(): void {
    this.playerGraphic.destroy()
    this.nameLabel.destroy()
    this.chatBubbles.forEach((b) => b.destroy())
    this.chatBubbles = []
  }
}
