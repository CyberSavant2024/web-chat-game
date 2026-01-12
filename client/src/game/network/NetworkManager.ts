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
  AuthRequest,
  AuthResponse,
  AvatarUpdatedEvent,
} from './types'

export type NetworkSocket = Socket<ServerToClientEvents, ClientToServerEvents>

export interface NetworkCallbacks {
  onPlayerJoined?: (data: PlayerJoinEvent) => void
  onPlayerLeft?: (data: PlayerLeaveEvent) => void
  onPlayerMoved?: (data: PlayerState) => void
  onWorldState?: (data: WorldStateEvent) => void
  onConnected?: (id: string, color: number, strokeColor: number, shape: string, username: string, roomId: string, level: number) => void
  onDisconnected?: () => void
  onChatMessage?: (data: ChatMessage) => void
  onRoomEntered?: (data: RoomEnteredEvent) => void
  onAuthResponse?: (data: AuthResponse) => void
  onAvatarUpdated?: (data: AvatarUpdatedEvent) => void
}

export type ChatMessageHandler = (data: ChatMessage) => void
export type RoomChangeHandler = (data: RoomEnteredEvent) => void
export type AuthResponseHandler = (data: AuthResponse) => void
export type AvatarUpdateHandler = (data: AvatarUpdatedEvent) => void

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
  private playerStrokeColor: number = 0x22c55e
  private playerShape: string = 'square'
  private playerUsername: string = ''
  private playerRoomId: string = 'lobby'
  private playerLevel: number = 1
  private chatListeners: Set<ChatMessageHandler> = new Set()
  private roomChangeListeners: Set<RoomChangeHandler> = new Set()
  private authListeners: Set<AuthResponseHandler> = new Set()
  private avatarUpdateListeners: Set<AvatarUpdateHandler> = new Set()
  private authToken: string | null = null
  
  // Cache for world state so it can be replayed when scene subscribes
  private cachedWorldState: WorldStateEvent | null = null
  private cachedPlayers: Map<string, PlayerJoinEvent> = new Map()

  get id(): string | null {
    return this.playerId
  }

  get color(): number {
    return this.playerColor
  }

  get strokeColor(): number {
    return this.playerStrokeColor
  }

  get shape(): string {
    return this.playerShape
  }

  get username(): string {
    return this.playerUsername
  }

  get roomId(): string {
    return this.playerRoomId
  }

  get level(): number {
    return this.playerLevel
  }

  get isConnected(): boolean {
    return this.socket?.connected ?? false
  }

  get token(): string | null {
    return this.authToken
  }

  /**
   * Connect to the game server
   */
  connect(serverUrl: string, callbacks: NetworkCallbacks): void {
    this.callbacks = callbacks

    // If already connected with player data, trigger callback immediately
    if (this.socket?.connected && this.playerId) {
      console.log('[Network] Already connected with player, triggering callbacks')
      // Defer to next tick so caller can finish setup
      setTimeout(() => {
        callbacks.onConnected?.(
          this.playerId!,
          this.playerColor,
          this.playerStrokeColor,
          this.playerShape,
          this.playerUsername,
          this.playerRoomId,
          this.playerLevel
        )
        
        // Replay cached world state if available
        if (this.cachedWorldState) {
          console.log('[Network] Replaying cached world state:', this.cachedWorldState.players.length, 'players')
          callbacks.onWorldState?.(this.cachedWorldState)
        }
        
        // Replay any players that joined after world state
        for (const player of this.cachedPlayers.values()) {
          if (player.id !== this.playerId) {
            console.log('[Network] Replaying cached player:', player.username)
            callbacks.onPlayerJoined?.(player)
          }
        }
      }, 0)
      return
    }

    // If socket exists but not authenticated yet, just update callbacks
    if (this.socket?.connected) {
      console.log('[Network] Already connected, waiting for auth')
      return
    }

    if (this.socket) {
      this.disconnect()
    }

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

  /**
   * Send auth request (login, register, or guest)
   */
  authenticate(request: AuthRequest): void {
    console.log('[Network] Sending auth request:', request.type, 'connected:', this.socket?.connected)
    if (!this.socket?.connected) {
      console.log('[Network] Not connected, cannot send auth request')
      return
    }
    this.socket.emit('auth:request', request)
    console.log('[Network] Auth request sent')
  }

  /**
   * Login with email and password
   */
  login(email: string, password: string): void {
    this.authenticate({ type: 'login', email, password })
  }

  /**
   * Register a new account
   */
  register(email: string, username: string, password: string, avatarId?: string): void {
    this.authenticate({ type: 'register', email, username, password, avatarId })
  }

  /**
   * Join as guest
   */
  joinAsGuest(): void {
    this.authenticate({ type: 'guest' })
  }

  /**
   * Update avatar
   */
  updateAvatar(avatarId: string): void {
    if (!this.socket?.connected) return
    this.socket.emit('avatar:update', { avatarId })
  }

  /**
   * Subscribe to auth responses
   */
  onAuth(handler: AuthResponseHandler): () => void {
    this.authListeners.add(handler)
    return () => {
      this.authListeners.delete(handler)
    }
  }

  /**
   * Subscribe to avatar updates
   */
  onAvatarUpdate(handler: AvatarUpdateHandler): () => void {
    this.avatarUpdateListeners.add(handler)
    return () => {
      this.avatarUpdateListeners.delete(handler)
    }
  }

  /**
   * Store auth token locally
   */
  setToken(token: string | null): void {
    this.authToken = token
    if (token) {
      localStorage.setItem('metaverse_token', token)
    } else {
      localStorage.removeItem('metaverse_token')
    }
  }

  /**
   * Load stored auth token
   */
  loadStoredToken(): string | null {
    this.authToken = localStorage.getItem('metaverse_token')
    return this.authToken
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

    this.socket.on('connect:accepted', ({ id, color, strokeColor, shape, username, roomId, level }) => {
      console.log('[Network] Accepted with ID:', id, 'username:', username, 'room:', roomId, 'level:', level)
      this.playerId = id
      this.playerColor = color
      this.playerStrokeColor = strokeColor
      this.playerShape = shape
      this.playerUsername = username
      this.playerRoomId = roomId
      this.playerLevel = level
      this.callbacks.onConnected?.(id, color, strokeColor, shape, username, roomId, level)
    })

    this.socket.on('world:state', (data) => {
      console.log('[Network] World state:', data.players.length, 'players in', data.roomId)
      // Cache the world state for replay
      this.cachedWorldState = data
      // Also add to cached players map
      for (const player of data.players) {
        this.cachedPlayers.set(player.id, player)
      }
      this.callbacks.onWorldState?.(data)
    })

    this.socket.on('player:joined', (data) => {
      console.log('[Network] Player joined:', data.id, 'in room', data.roomId)
      // Cache the player
      this.cachedPlayers.set(data.id, data)
      this.callbacks.onPlayerJoined?.(data)
    })

    this.socket.on('player:left', (data) => {
      console.log('[Network] Player left:', data.id)
      // Remove from cache
      this.cachedPlayers.delete(data.id)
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
      // Clear and update cache for new room
      this.cachedPlayers.clear()
      this.cachedWorldState = { players: data.players, roomId: data.roomId }
      for (const player of data.players) {
        this.cachedPlayers.set(player.id, player)
      }
      this.callbacks.onRoomEntered?.(data)
      // Notify all room change listeners
      for (const listener of this.roomChangeListeners) {
        listener(data)
      }
    })

    this.socket.on('auth:response', (data) => {
      console.log('[Network] Auth response:', data.success ? 'success' : data.error)
      if (data.success && data.token) {
        this.setToken(data.token)
      }
      this.callbacks.onAuthResponse?.(data)
      // Notify all auth listeners
      for (const listener of this.authListeners) {
        listener(data)
      }
    })

    this.socket.on('avatar:updated', (data) => {
      console.log('[Network] Avatar updated:', data.playerId, data.avatarId)
      if (data.playerId === this.playerId) {
        this.playerColor = data.color
        this.playerStrokeColor = data.strokeColor
        this.playerShape = data.shape
      }
      this.callbacks.onAvatarUpdated?.(data)
      // Notify all avatar update listeners
      for (const listener of this.avatarUpdateListeners) {
        listener(data)
      }
    })
  }
}

// Singleton instance
export const networkManager = new NetworkManager()
