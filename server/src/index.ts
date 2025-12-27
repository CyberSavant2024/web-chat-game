import { Server } from 'socket.io'
import type {
  ServerToClientEvents,
  ClientToServerEvents,
  Player,
  PlayerJoinEvent,
} from './types.js'
import { ROOMS, DEFAULT_ROOM, getChatRadiusAt } from './rooms.js'

const PORT = 3001

// Player colors palette
const PLAYER_COLORS = [
  0x4ade80, // green
  0x60a5fa, // blue
  0xfbbf24, // yellow
  0xf87171, // red
  0xa78bfa, // purple
  0x2dd4bf, // teal
  0xfb923c, // orange
  0xf472b6, // pink
]

// Username adjectives and nouns for random generation
const ADJECTIVES = ['Swift', 'Brave', 'Clever', 'Mighty', 'Silent', 'Golden', 'Crystal', 'Shadow']
const NOUNS = ['Fox', 'Wolf', 'Eagle', 'Dragon', 'Phoenix', 'Tiger', 'Falcon', 'Panther']

// Active players
const players = new Map<string, Player>()
let colorIndex = 0

function getNextColor(): number {
  const color = PLAYER_COLORS[colorIndex % PLAYER_COLORS.length]
  colorIndex++
  return color
}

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

/**
 * Get all players in the same room within proximity radius of sender
 */
function getPlayersInProximity(senderId: string): string[] {
  const sender = players.get(senderId)
  if (!sender) return []

  // Get effective chat radius based on sender's position in room
  const chatRadius = getChatRadiusAt(sender.roomId, sender.x, sender.y)
  const chatRadiusSq = chatRadius * chatRadius

  const nearbyIds: string[] = []

  for (const [id, player] of players) {
    // Always include sender
    if (id === senderId) {
      nearbyIds.push(id)
      continue
    }

    // Must be in same room
    if (player.roomId !== sender.roomId) continue

    // Check if within proximity radius
    if (getDistanceSq(sender.x, sender.y, player.x, player.y) <= chatRadiusSq) {
      nearbyIds.push(id)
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
        username: p.username,
        roomId: p.roomId,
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

io.on('connection', (socket) => {
  console.log(`[Server] Client connected: ${socket.id}`)

  const defaultRoom = ROOMS[DEFAULT_ROOM]

  // Assign player data with initial room
  const player: Player = {
    id: socket.id,
    x: defaultRoom.spawnX + Math.random() * 100 - 50,
    y: defaultRoom.spawnY + Math.random() * 100 - 50,
    velocityX: 0,
    velocityY: 0,
    color: getNextColor(),
    username: generateUsername(),
    roomId: DEFAULT_ROOM,
  }
  players.set(socket.id, player)

  // Join Socket.IO room for efficient broadcasting
  socket.join(player.roomId)

  // Send acceptance with ID, color, username, and room
  socket.emit('connect:accepted', {
    id: socket.id,
    color: player.color,
    username: player.username,
    roomId: player.roomId,
  })

  // Send current world state (players in same room)
  const roomPlayers = getPlayersInRoom(player.roomId, socket.id)
  socket.emit('world:state', { players: roomPlayers, roomId: player.roomId })

  // Notify other players in the room
  socket.to(player.roomId).emit('player:joined', {
    id: player.id,
    x: player.x,
    y: player.y,
    color: player.color,
    username: player.username,
    roomId: player.roomId,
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
      username: p.username,
      roomId: p.roomId,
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
    }

    players.delete(socket.id)
  })
})

io.listen(PORT)
console.log(`[Server] Listening on port ${PORT}`)
