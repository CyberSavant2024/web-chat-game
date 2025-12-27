import Phaser from 'phaser'
import type { PlayerObject } from '../types'
import { PLAYER } from '../config/constants'

/**
 * Creates and configures the local player game object
 */
export function createPlayer(scene: Phaser.Scene, x?: number, y?: number): PlayerObject {
  const spawnX = x ?? 400
  const spawnY = y ?? 300
  
  const rect = scene.add.rectangle(
    spawnX,
    spawnY,
    PLAYER.SIZE,
    PLAYER.SIZE,
    PLAYER.FILL_COLOR
  )
  rect.setStrokeStyle(PLAYER.STROKE_WIDTH, PLAYER.STROKE_COLOR)
  rect.setDepth(PLAYER.DEPTH)

  scene.physics.add.existing(rect)

  const player = rect as PlayerObject
  player.body.setCollideWorldBounds(true)
  player.body.setDrag(PLAYER.DRAG, PLAYER.DRAG)
  player.body.useDamping = true

  return player
}
