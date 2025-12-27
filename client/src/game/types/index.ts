import Phaser from 'phaser'

/** WASD key bindings */
export interface WASDKeys {
  up: Phaser.Input.Keyboard.Key
  down: Phaser.Input.Keyboard.Key
  left: Phaser.Input.Keyboard.Key
  right: Phaser.Input.Keyboard.Key
}

/** Player game object with arcade physics body */
export type PlayerObject = Phaser.GameObjects.Rectangle & {
  body: Phaser.Physics.Arcade.Body
}

/** Position in 2D space */
export interface Position {
  x: number
  y: number
}

/** Velocity vector */
export interface Velocity {
  x: number
  y: number
}

/** Input state for movement */
export interface InputState {
  left: boolean
  right: boolean
  up: boolean
  down: boolean
}
