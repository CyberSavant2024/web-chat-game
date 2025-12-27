import Phaser from 'phaser'
import type { PlayerObject } from '../types'
import { PLAYER } from '../config/constants'
import { ChatBubble } from './ChatBubble'

/**
 * Local player class with chat bubble support
 */
export class LocalPlayer {
  readonly gameObject: PlayerObject
  private scene: Phaser.Scene
  private chatBubbles: ChatBubble[] = []
  private nameLabel: Phaser.GameObjects.Text

  constructor(scene: Phaser.Scene, x: number, y: number, color: number, username: string) {
    this.scene = scene

    // Create player rectangle
    const rect = scene.add.rectangle(x, y, PLAYER.SIZE, PLAYER.SIZE, color)
    rect.setStrokeStyle(PLAYER.STROKE_WIDTH, PLAYER.STROKE_COLOR)
    rect.setDepth(PLAYER.DEPTH)

    scene.physics.add.existing(rect)

    this.gameObject = rect as PlayerObject
    this.gameObject.body.setCollideWorldBounds(true)
    this.gameObject.body.setDrag(PLAYER.DRAG, PLAYER.DRAG)
    this.gameObject.body.useDamping = true

    // Create name label
    this.nameLabel = scene.add.text(x, y - 24, username, {
      fontSize: '12px',
      color: '#ffffff',
      backgroundColor: '#00000088',
      padding: { x: 4, y: 2 },
    })
    this.nameLabel.setOrigin(0.5, 1)
    this.nameLabel.setDepth(PLAYER.DEPTH + 1)
  }

  get x(): number {
    return this.gameObject.x
  }

  get y(): number {
    return this.gameObject.y
  }

  get body(): Phaser.Physics.Arcade.Body {
    return this.gameObject.body
  }

  setFillStyle(color: number): void {
    this.gameObject.setFillStyle(color)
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

  /**
   * Update positions each frame
   */
  update(): void {
    // Update name label position
    this.nameLabel.setPosition(this.gameObject.x, this.gameObject.y - 24)

    // Clean up destroyed bubbles and update positions
    this.chatBubbles = this.chatBubbles.filter((b) => b.isActive())
    this.updateBubblePositions()
  }

  private updateBubblePositions(): void {
    let offsetY = 0
    // Stack bubbles from bottom to top (newest at bottom)
    for (let i = this.chatBubbles.length - 1; i >= 0; i--) {
      const bubble = this.chatBubbles[i]
      bubble.setPosition(this.gameObject.x, this.gameObject.y - 24 - offsetY, PLAYER.SIZE)
      offsetY += bubble.getHeight() + 4 // 4px gap between bubbles
    }
  }

  /**
   * Clean up all game objects
   */
  destroy(): void {
    this.gameObject.destroy()
    this.nameLabel.destroy()
    this.chatBubbles.forEach((b) => b.destroy())
    this.chatBubbles = []
  }
}
