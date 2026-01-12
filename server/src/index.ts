import { Server } from 'socket.io'
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  Player,
  PlayerJoinEvent,
  AuthRequest,
} from './types.js'
import { ROOMS, DEFAULT_ROOM, getZoneAt } from './rooms.js'
import { registerUser, loginUser, verifyToken, updateUserAvatar, getUserById } from './auth.js'
import { getAvatar, getAvailableAvatars, DEFAULT_AVATAR_ID } from './avatars.js'

const PORT = 3001

// Username adjectives and nouns for random generation
const ADJECTIVES = ['Swift', 'Brave', 'Clever', 'Mighty', 'Silent', 'Golden', 'Crystal', 'Shadow']
const NOUNS = ['Fox', 'Wolf', 'Eagle', 'Dragon', 'Phoenix', 'Tiger', 'Falcon', 'Panther']

// Active players - maps socket.id to Player
const players = new Map<string, Player>()

// Maps authenticated user IDs to socket IDs (for reconnection handling)
const userSockets = new Map<string, string>()

function generateUsername(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)]
  const num = Math.floor(Math.random() * 100)
  return `${adj}${noun}${num}`
}

/**
 * Get squared distance between two positions (avoids sqrt for performance)
 */
function getDistanceSq(x1: number, y1: number, x2: number, y2: number): number {
  const dx = x1 - x2
  const dy = y1 - y2
  return dx * dx + dy * dy
}

// Default chat radius when both players are outside zones
const OUTSIDE_ZONE_CHAT_RADIUS = 400

/**
 * Get all players in the same room who can receive chat from sender
 * - If sender is in a zone, only players in the SAME zone can see the message
 * - If sender is NOT in any zone, players within 400px who are also NOT in any zone can see the message
 */
function getPlayersInProximity(senderId: string): string[] {
  const sender = players.get(senderId)
  if (!sender) return []

  // Find the zone the sender is in (if any)
  const senderZone = getZoneAt(sender.roomId, sender.x, sender.y)
  
  const nearbyIds: string[] = []

  for (const [id, player] of players) {
    // Always include sender
    if (id === senderId) {
      nearbyIds.push(id)
      continue
    }

    // Must be in same room
    if (player.roomId !== sender.roomId) continue

    // Find the zone the player is in (if any)
    const playerZone = getZoneAt(player.roomId, player.x, player.y)

    if (senderZone) {
      // Sender is in a zone - only include players in the SAME zone
      if (playerZone && playerZone.id === senderZone.id) {
        nearbyIds.push(id)
      }
    } else {
      // Sender is NOT in any zone - only include players also NOT in any zone and within radius
      if (!playerZone) {
        const chatRadiusSq = OUTSIDE_ZONE_CHAT_RADIUS * OUTSIDE_ZONE_CHAT_RADIUS
        if (getDistanceSq(sender.x, sender.y, player.x, player.y) <= chatRadiusSq) {
          nearbyIds.push(id)
        }
      }
    }
  }

  return nearbyIds
}

/**
 * Get all players in a specific room
 */
function getPlayersInRoom(roomId: string, excludeId?: string): PlayerJoinEvent[] {
  const result: PlayerJoinEvent[] = []

  for (const [id, p] of players) {
    if (p.roomId === roomId && id !== excludeId) {
      result.push({
        id: p.id,
        x: p.x,
        y: p.y,
        color: p.color,
        strokeColor: p.strokeColor,
        shape: p.shape,
        username: p.username,
        roomId: p.roomId,
        level: p.level,
      })
    }
  }

  return result
}

// Create Socket.IO server
const io = new Server<ClientToServerEvents, ServerToClientEvents>({
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
})

/**
 * Create a player for a user (authenticated or guest)
 */
function createPlayerForUser(
  socket: any,
  userId: string | undefined,
  username: string,
  avatarId: string,
  level: number,
  isGuest: boolean
) {
  const defaultRoom = ROOMS[DEFAULT_ROOM]
  const avatar = getAvatar(avatarId) || getAvatar(DEFAULT_AVATAR_ID)!

  const player: Player = {
    id: socket.id,
    visitorId: userId,
    x: defaultRoom.spawnX + Math.random() * 100 - 50,
    y: defaultRoom.spawnY + Math.random() * 100 - 50,
    velocityX: 0,
    velocityY: 0,
    color: avatar.color,
    strokeColor: avatar.strokeColor,
    shape: avatar.shape,
    username,
    roomId: DEFAULT_ROOM,
    level,
    isGuest,
  }
  players.set(socket.id, player)

  if (userId) {
    userSockets.set(userId, socket.id)
  }

  // Join Socket.IO room for efficient broadcasting
  socket.join(player.roomId)

  // Send acceptance with ID, color, username, and room
  socket.emit('connect:accepted', {
    id: socket.id,
    color: player.color,
    strokeColor: player.strokeColor,
    shape: player.shape,
    username: player.username,
    roomId: player.roomId,
    level: player.level,
  })

  // Send current world state (players in same room)
  const roomPlayers = getPlayersInRoom(player.roomId, socket.id)
  console.log(`[World] Sending world state to ${username}: ${roomPlayers.length} existing players`)
  socket.emit('world:state', { players: roomPlayers, roomId: player.roomId })

  // Notify other players in the room
  socket.to(player.roomId).emit('player:joined', {
    id: player.id,
    x: player.x,
    y: player.y,
    color: player.color,
    strokeColor: player.strokeColor,
    shape: player.shape,
    username: player.username,
    roomId: player.roomId,
    level: player.level,
  })

  console.log(`[Player] ${username} joined ${DEFAULT_ROOM} (${isGuest ? 'guest' : 'authenticated'})`)
}

io.on('connection', (socket) => {
  console.log(`[Server] Client connected: ${socket.id}`)

  // Handle authentication requests
  socket.on('auth:request', async (data: AuthRequest) => {
    console.log(`[Auth] Received auth request:`, data.type)
    try {
      if (data.type === 'register') {
        if (!data.email || !data.username || !data.password) {
          socket.emit('auth:response', { success: false, error: 'Missing required fields' })
          return
        }

        // Note: registerUser expects (username, email, password, avatarId)
        const result = await registerUser(data.username, data.email, data.password, data.avatarId)
        if (result.error) {
          socket.emit('auth:response', { success: false, error: result.error })
          return
        }

        const user = result.user!
        socket.emit('auth:response', {
          success: true,
          token: result.token,
          user: {
            id: user.id,
            username: user.username,
            avatarId: user.avatarId,
            level: user.level,
          },
        })

        // Create player for authenticated user
        createPlayerForUser(socket, user.id, user.username, user.avatarId, user.level, false)

      } else if (data.type === 'login') {
        if (!data.email || !data.password) {
          socket.emit('auth:response', { success: false, error: 'Missing email or password' })
          return
        }

        const result = await loginUser(data.email, data.password)
        if (result.error) {
          socket.emit('auth:response', { success: false, error: result.error })
          return
        }

        const user = result.user!
        socket.emit('auth:response', {
          success: true,
          token: result.token,
          user: {
            id: user.id,
            username: user.username,
            avatarId: user.avatarId,
            level: user.level,
          },
        })

        // Create player for authenticated user
        createPlayerForUser(socket, user.id, user.username, user.avatarId, user.level, false)

      } else if (data.type === 'guest') {
        // Create guest player
        const avatar = getAvatar(DEFAULT_AVATAR_ID)!
        createPlayerForUser(socket, undefined, generateUsername(), DEFAULT_AVATAR_ID, 1, true)
        
        socket.emit('auth:response', {
          success: true,
          user: {
            id: socket.id,
            username: players.get(socket.id)?.username || 'Guest',
            avatarId: DEFAULT_AVATAR_ID,
            level: 1,
          },
        })
      }
    } catch (error) {
      console.error('[Auth] Error:', error)
      socket.emit('auth:response', { success: false, error: 'Authentication failed' })
    }
  })

  // Handle avatar updates
  socket.on('avatar:update', async (data) => {
    const player = players.get(socket.id)
    if (!player || player.isGuest) return

    if (!player.visitorId) return

    const user = await getUserById(player.visitorId)
    if (!user) return

    // Check if avatar is available for user's level
    const availableAvatars = getAvailableAvatars(user.level)
    const selectedAvatar = availableAvatars.find((a) => a.id === data.avatarId)
    if (!selectedAvatar) {
      return // Avatar not available for this level
    }

    // Update user's avatar in database
    await updateUserAvatar(user.id, data.avatarId)

    // Update player's appearance
    player.color = selectedAvatar.color
    player.strokeColor = selectedAvatar.strokeColor
    player.shape = selectedAvatar.shape

    // Broadcast avatar change to all players in room
    io.to(player.roomId).emit('avatar:updated', {
      playerId: socket.id,
      avatarId: data.avatarId,
      color: selectedAvatar.color,
      strokeColor: selectedAvatar.strokeColor,
      shape: selectedAvatar.shape,
    })

    console.log(`[Avatar] ${player.username} changed avatar to ${data.avatarId}`)
  })

  // Handle position updates
  socket.on('player:move', (data) => {
    const p = players.get(socket.id)
    if (!p) return

    p.x = data.x
    p.y = data.y
    p.velocityX = data.velocityX
    p.velocityY = data.velocityY

    // Broadcast to other players in same room
    socket.to(p.roomId).emit('player:moved', {
      id: socket.id,
      x: data.x,
      y: data.y,
      velocityX: data.velocityX,
      velocityY: data.velocityY,
      roomId: p.roomId,
      timestamp: Date.now(),
    })
  })

  // Handle room changes (via portals)
  socket.on('room:change', (data) => {
    const p = players.get(socket.id)
    if (!p) return

    const newRoom = ROOMS[data.roomId]
    if (!newRoom) return

    const oldRoomId = p.roomId

    // Leave old Socket.IO room
    socket.leave(oldRoomId)

    // Notify players in old room that player left
    socket.to(oldRoomId).emit('player:left', { id: socket.id })

    // Update player data
    p.roomId = data.roomId
    p.x = data.x
    p.y = data.y
    p.velocityX = 0
    p.velocityY = 0

    // Join new Socket.IO room
    socket.join(data.roomId)

    // Send new room state to player
    const newRoomPlayers = getPlayersInRoom(data.roomId, socket.id)
    socket.emit('room:entered', { roomId: data.roomId, players: newRoomPlayers })

    // Notify players in new room
    socket.to(data.roomId).emit('player:joined', {
      id: p.id,
      x: p.x,
      y: p.y,
      color: p.color,
      strokeColor: p.strokeColor,
      shape: p.shape,
      username: p.username,
      roomId: p.roomId,
      level: p.level,
    })

    console.log(`[Room] ${p.username} moved from ${oldRoomId} to ${data.roomId}`)
  })

  // Handle chat messages with room + proximity filtering
  socket.on('chat:send', (data) => {
    const sender = players.get(socket.id)
    if (!sender) return

    const message = data.message.trim()
    if (!message || message.length > 500) return

    // Get players in same room within chat proximity
    const nearbyPlayerIds = getPlayersInProximity(socket.id)

    console.log(
      `[Chat] ${sender.username} in ${sender.roomId}: "${message}" (visible to ${nearbyPlayerIds.length} players)`
    )

    // Create chat message payload
    const chatMessage = {
      id: `${socket.id}-${Date.now()}`,
      userId: socket.id,
      username: sender.username,
      message,
      color: sender.color,
      timestamp: Date.now(),
    }

    // Send only to nearby players in same room
    for (const playerId of nearbyPlayerIds) {
      io.to(playerId).emit('chat:message', chatMessage)
    }
  })

  // Handle disconnect
  socket.on('disconnect', () => {
    const p = players.get(socket.id)
    console.log(`[Server] Client disconnected: ${socket.id}`)

    if (p) {
      // Notify players in the same room
      socket.to(p.roomId).emit('player:left', { id: socket.id })

      // Clean up user socket mapping
      if (p.visitorId) {
        userSockets.delete(p.visitorId)
      }
    }

    players.delete(socket.id)
  })
})

io.listen(PORT)
console.log(`[Server] Listening on port ${PORT}`)
