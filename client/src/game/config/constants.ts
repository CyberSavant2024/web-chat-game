/** Game configuration constants */

export const WORLD = {
  WIDTH: 2000,
  HEIGHT: 2000,
  TILE_SIZE: 64,
} as const

export const PLAYER = {
  SIZE: 32,
  SPEED: 200,
  DRAG: 800,
  FILL_COLOR: 0x4ade80,
  STROKE_COLOR: 0x16a34a,
  STROKE_WIDTH: 2,
  DEPTH: 10,
} as const

export const CAMERA = {
  LERP: 0.12,
  BACKGROUND_COLOR: '#0b1220',
} as const

export const GRID = {
  FILL_COLOR: 0x111827,
  FILL_ALPHA: 0,
  LINE_COLOR: 0x38bdf8,
  LINE_ALPHA: 0.7,
  DEPTH: -1,
} as const
