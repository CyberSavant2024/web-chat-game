import { io, Socket } from 'socket.io-client'
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  PlayerState,
  PlayerJoinEvent,
  PlayerLeaveEvent,
  WorldStateEvent,
  PositionUpdateEvent,
  ChatMessage,
  RoomEnteredEvent,
} from './types'

export type NetworkSocket = Socket<ServerToClientEvents, ClientToServerEvents>

export interface NetworkCallbacks {
  onPlayerJoined?: (data: PlayerJoinEvent) => void
  onPlayerLeft?: (data: PlayerLeaveEvent) => void
  onPlayerMoved?: (data: PlayerState) => void
  onWorldState?: (data: WorldStateEvent) => void
  onConnected?: (id: string, color: number, username: string, roomId: string) => void
  onDisconnected?: () => void
  onChatMessage?: (data: ChatMessage) => void
  onRoomEntered?: (data: RoomEnteredEvent) => void
}

export type ChatMessageHandler = (data: ChatMessage) => void
export type RoomChangeHandler = (data: RoomEnteredEvent) => void

const POSITION_UPDATE_INTERVAL = 50 // ms (20 updates/sec max)

/**
 * Manages WebSocket connection and multiplayer sync
 */
export class NetworkManager {
  private socket: NetworkSocket | null = null
  private callbacks: NetworkCallbacks = {}
  private lastPositionUpdate = 0
  private lastSentPosition: PositionUpdateEvent | null = null
  private playerId: string | null = null
  private playerColor: number = 0x4ade80
  private playerUsername: string = ''
  private playerRoomId: string = 'lobby'
  private chatListeners: Set<ChatMessageHandler> = new Set()
  private roomChangeListeners: Set<RoomChangeHandler> = new Set()

  get id(): string | null {
    return this.playerId
  }

  get color(): number {
    return this.playerColor
  }

  get username(): string {
    return this.playerUsername
  }

  get roomId(): string {
    return this.playerRoomId
  }

  get isConnected(): boolean {
    return this.socket?.connected ?? false
  }

  /**
   * Connect to the game server
   */
  connect(serverUrl: string, callbacks: NetworkCallbacks): void {
    if (this.socket) {
      this.disconnect()
    }

    this.callbacks = callbacks
    this.socket = io(serverUrl, {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    })

    this.setupEventListeners()
  }

  /**
   * Disconnect from the server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect()
      this.socket = null
    }
    this.playerId = null
    this.playerUsername = ''
  }

  /**
   * Send position update (throttled)
   */
  sendPositionUpdate(x: number, y: number, velocityX: number, velocityY: number): void {
    if (!this.socket?.connected) return

    const now = Date.now()
    if (now - this.lastPositionUpdate < POSITION_UPDATE_INTERVAL) return

    // Only send if position actually changed
    const update: PositionUpdateEvent = { x, y, velocityX, velocityY }
    if (this.lastSentPosition &&
        Math.abs(this.lastSentPosition.x - x) < 0.5 &&
        Math.abs(this.lastSentPosition.y - y) < 0.5 &&
        Math.abs(this.lastSentPosition.velocityX - velocityX) < 0.5 &&
        Math.abs(this.lastSentPosition.velocityY - velocityY) < 0.5) {
      return
    }

    this.lastPositionUpdate = now
    this.lastSentPosition = update
    this.socket.emit('player:move', update)
  }

  /**
   * Send a chat message
   */
  sendChatMessage(message: string): void {
    if (!this.socket?.connected) return
    const trimmed = message.trim()
    if (!trimmed) return
    this.socket.emit('chat:send', { message: trimmed })
  }

  /**
   * Subscribe to chat messages
   */
  onChat(handler: ChatMessageHandler): () => void {
    this.chatListeners.add(handler)
    return () => {
      this.chatListeners.delete(handler)
    }
  }

  /**
   * Subscribe to room changes
   */
  onRoomChange(handler: RoomChangeHandler): () => void {
    this.roomChangeListeners.add(handler)
    return () => {
      this.roomChangeListeners.delete(handler)
    }
  }

  /**
   * Request room change (portal teleport)
   */
  changeRoom(roomId: string, x: number, y: number): void {
    if (!this.socket?.connected) return
    this.socket.emit('room:change', { roomId, x, y })
  }

  private setupEventListeners(): void {
    if (!this.socket) return

    this.socket.on('connect', () => {
      console.log('[Network] Connected to server')
    })

    this.socket.on('disconnect', () => {
      console.log('[Network] Disconnected from server')
      this.callbacks.onDisconnected?.()
    })

    this.socket.on('connect:accepted', ({ id, color, username, roomId }) => {
      console.log('[Network] Accepted with ID:', id, 'username:', username, 'room:', roomId)
      this.playerId = id
      this.playerColor = color
      this.playerUsername = username
      this.playerRoomId = roomId
      this.callbacks.onConnected?.(id, color, username, roomId)
    })

    this.socket.on('world:state', (data) => {
      console.log('[Network] World state:', data.players.length, 'players in', data.roomId)
      this.callbacks.onWorldState?.(data)
    })

    this.socket.on('player:joined', (data) => {
      console.log('[Network] Player joined:', data.id, 'in room', data.roomId)
      this.callbacks.onPlayerJoined?.(data)
    })

    this.socket.on('player:left', (data) => {
      console.log('[Network] Player left:', data.id)
      this.callbacks.onPlayerLeft?.(data)
    })

    this.socket.on('player:moved', (data) => {
      this.callbacks.onPlayerMoved?.(data)
    })

    this.socket.on('chat:message', (data) => {
      console.log('[Network] Chat message:', data.username, data.message)
      this.callbacks.onChatMessage?.(data)
      // Notify all chat listeners
      for (const listener of this.chatListeners) {
        listener(data)
      }
    })

    this.socket.on('room:entered', (data) => {
      console.log('[Network] Entered room:', data.roomId, 'with', data.players.length, 'players')
      this.playerRoomId = data.roomId
      this.callbacks.onRoomEntered?.(data)
      // Notify all room change listeners
      for (const listener of this.roomChangeListeners) {
        listener(data)
      }
    })
  }
}

// Singleton instance
export const networkManager = new NetworkManager()
