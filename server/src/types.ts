/** Network message types - shared with client */

export interface PlayerState {
  id: string
  x: number
  y: number
  velocityX: number
  velocityY: number
  roomId: string
  timestamp: number
}

export interface PlayerJoinEvent {
  id: string
  x: number
  y: number
  color: number
  username: string
  roomId: string
}

export interface PlayerLeaveEvent {
  id: string
}

export interface WorldStateEvent {
  players: PlayerJoinEvent[]
  roomId: string
}

export interface PositionUpdateEvent {
  x: number
  y: number
  velocityX: number
  velocityY: number
}

export interface RoomChangeEvent {
  roomId: string
  x: number
  y: number
}

export interface RoomChangedEvent {
  playerId: string
  oldRoom: string
  newRoom: string
  x: number
  y: number
}

/** Chat message types */
export interface ChatMessage {
  id: string
  userId: string
  username: string
  message: string
  color: number
  timestamp: number
}

export interface SendChatEvent {
  message: string
}

/** Server -> Client events */
export interface ServerToClientEvents {
  'player:joined': (data: PlayerJoinEvent) => void
  'player:left': (data: PlayerLeaveEvent) => void
  'player:moved': (data: PlayerState) => void
  'world:state': (data: WorldStateEvent) => void
  'connect:accepted': (data: { id: string; color: number; username: string; roomId: string }) => void
  'chat:message': (data: ChatMessage) => void
  'room:changed': (data: RoomChangedEvent) => void
  'room:entered': (data: { roomId: string; players: PlayerJoinEvent[] }) => void
}

/** Client -> Server events */
export interface ClientToServerEvents {
  'player:move': (data: PositionUpdateEvent) => void
  'chat:send': (data: SendChatEvent) => void
  'room:change': (data: RoomChangeEvent) => void
}

/** Internal player data */
export interface Player {
  id: string
  x: number
  y: number
  velocityX: number
  velocityY: number
  color: number
  username: string
  roomId: string
}
