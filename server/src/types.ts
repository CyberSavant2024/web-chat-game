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
  strokeColor: number
  shape: 'square' | 'circle' | 'triangle'
  username: string
  roomId: string
  level: number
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

/** Authentication types */
export interface AuthRequest {
  type: 'login' | 'register' | 'guest'
  email?: string
  username?: string
  password?: string
  avatarId?: string
  token?: string
}

export interface AuthResponse {
  success: boolean
  error?: string
  token?: string
  user?: {
    id: string
    username: string
    avatarId: string
    level: number
  }
}

export interface AvatarUpdateEvent {
  avatarId: string
}

/** Server -> Client events */
export interface ServerToClientEvents {
  'player:joined': (data: PlayerJoinEvent) => void
  'player:left': (data: PlayerLeaveEvent) => void
  'player:moved': (data: PlayerState) => void
  'world:state': (data: WorldStateEvent) => void
  'connect:accepted': (data: { id: string; color: number; strokeColor: number; shape: string; username: string; roomId: string; level: number }) => void
  'chat:message': (data: ChatMessage) => void
  'room:changed': (data: RoomChangedEvent) => void
  'room:entered': (data: { roomId: string; players: PlayerJoinEvent[] }) => void
  'auth:response': (data: AuthResponse) => void
  'avatar:updated': (data: { playerId: string; avatarId: string; color: number; strokeColor: number; shape: string }) => void
}

/** Client -> Server events */
export interface ClientToServerEvents {
  'player:move': (data: PositionUpdateEvent) => void
  'chat:send': (data: SendChatEvent) => void
  'room:change': (data: RoomChangeEvent) => void
  'auth:request': (data: AuthRequest) => void
  'avatar:update': (data: AvatarUpdateEvent) => void
}

/** Internal player data */
export interface Player {
  id: string
  visitorId?: string
  x: number
  y: number
  velocityX: number
  velocityY: number
  color: number
  strokeColor: number
  shape: 'square' | 'circle' | 'triangle'
  username: string
  roomId: string
  level: number
  isGuest: boolean
}
