import Phaser from 'phaser'

const BUBBLE_CONFIG = {
  padding: 10,
  maxWidth: 150,
  fontSize: 14,
  borderRadius: 8,
  backgroundColor: 0xffffff,
  backgroundAlpha: 0.95,
  textColor: '#000000',
  tailHeight: 8,
  tailWidth: 12,
  offsetY: -8, // Gap between bubble and player
  displayDuration: 4000, // ms
  fadeOutDuration: 300, // ms
  depth: 1000,
}

/**
 * Speech bubble that appears above a player
 */
export class ChatBubble {
  private container: Phaser.GameObjects.Container
  private background: Phaser.GameObjects.Graphics
  private text: Phaser.GameObjects.Text
  private scene: Phaser.Scene
  private destroyTimer?: Phaser.Time.TimerEvent

  constructor(scene: Phaser.Scene, message: string) {
    this.scene = scene

    // Create container for bubble components
    this.container = scene.add.container(0, 0)
    this.container.setDepth(BUBBLE_CONFIG.depth)

    // Create text first to measure dimensions
    this.text = scene.add.text(0, 0, message, {
      fontSize: `${BUBBLE_CONFIG.fontSize}px`,
      fontFamily: 'system-ui, -apple-system, sans-serif',
      color: BUBBLE_CONFIG.textColor,
      wordWrap: { width: BUBBLE_CONFIG.maxWidth, useAdvancedWrap: true },
      align: 'center',
    })
    this.text.setOrigin(0.5, 1)

    // Calculate bubble dimensions
    const textWidth = this.text.width
    const textHeight = this.text.height
    const bubbleWidth = textWidth + BUBBLE_CONFIG.padding * 2
    const bubbleHeight = textHeight + BUBBLE_CONFIG.padding * 2

    // Create background with rounded corners and tail
    this.background = scene.add.graphics()
    this.drawBubble(bubbleWidth, bubbleHeight)

    // Position text inside bubble
    this.text.setPosition(0, -BUBBLE_CONFIG.tailHeight - BUBBLE_CONFIG.padding)

    // Add to container (background first, then text on top)
    this.container.add([this.background, this.text])

    // Start auto-destroy timer
    this.startDestroyTimer()
  }

  private drawBubble(width: number, height: number): void {
    const { borderRadius, backgroundColor, backgroundAlpha, tailHeight, tailWidth } = BUBBLE_CONFIG

    const halfWidth = width / 2
    const top = -tailHeight - height
    const bottom = -tailHeight

    this.background.fillStyle(backgroundColor, backgroundAlpha)
    this.background.lineStyle(2, 0x000000, 0.2)

    // Draw rounded rectangle
    this.background.beginPath()
    
    // Start from bottom-left, before the tail
    this.background.moveTo(-halfWidth + borderRadius, bottom)
    
    // Bottom-left to tail
    this.background.lineTo(-tailWidth / 2, bottom)
    
    // Tail point
    this.background.lineTo(0, 0)
    
    // Tail to bottom-right
    this.background.lineTo(tailWidth / 2, bottom)
    this.background.lineTo(halfWidth - borderRadius, bottom)
    
    // Bottom-right corner
    this.background.arc(halfWidth - borderRadius, bottom - borderRadius, borderRadius, Math.PI / 2, 0, true)
    
    // Right side
    this.background.lineTo(halfWidth, top + borderRadius)
    
    // Top-right corner
    this.background.arc(halfWidth - borderRadius, top + borderRadius, borderRadius, 0, -Math.PI / 2, true)
    
    // Top side
    this.background.lineTo(-halfWidth + borderRadius, top)
    
    // Top-left corner
    this.background.arc(-halfWidth + borderRadius, top + borderRadius, borderRadius, -Math.PI / 2, Math.PI, true)
    
    // Left side
    this.background.lineTo(-halfWidth, bottom - borderRadius)
    
    // Bottom-left corner
    this.background.arc(-halfWidth + borderRadius, bottom - borderRadius, borderRadius, Math.PI, Math.PI / 2, true)
    
    this.background.closePath()
    this.background.fillPath()
    this.background.strokePath()
  }

  private startDestroyTimer(): void {
    this.destroyTimer = this.scene.time.delayedCall(
      BUBBLE_CONFIG.displayDuration,
      () => {
        this.fadeOut()
      }
    )
  }

  private fadeOut(): void {
    this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      duration: BUBBLE_CONFIG.fadeOutDuration,
      onComplete: () => {
        this.destroy()
      },
    })
  }

  /**
   * Update bubble position to follow a target
   */
  setPosition(x: number, y: number, playerHeight: number): void {
    this.container.setPosition(x, y - playerHeight / 2 + BUBBLE_CONFIG.offsetY)
  }

  /**
   * Get the total height of the bubble (for stacking multiple bubbles)
   */
  getHeight(): number {
    return this.text.height + BUBBLE_CONFIG.padding * 2 + BUBBLE_CONFIG.tailHeight
  }

  /**
   * Check if bubble is still active
   */
  isActive(): boolean {
    return this.container.active
  }

  /**
   * Clean up all game objects
   */
  destroy(): void {
    if (this.destroyTimer) {
      this.destroyTimer.destroy()
    }
    this.container.destroy()
  }
}
