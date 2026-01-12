import Phaser from 'phaser'
import { CAMERA } from '../config/constants'
import { ROOMS, getPortalAt, type Room, type Zone } from '../config/rooms'
import { LocalPlayer, RemotePlayer } from '../entities'
import { InputManager, MovementSystem } from '../systems'
import { networkManager, type PlayerState, type PlayerJoinEvent, type WorldStateEvent, type ChatMessage, type RoomEnteredEvent, type AvatarUpdatedEvent } from '../network'

const SERVER_URL = 'http://localhost:3001'
const PORTAL_COOLDOWN = 1000 // ms between portal uses

/**
 * Main game world scene with multiplayer and room support
 */
export class WorldScene extends Phaser.Scene {
  static readonly KEY = 'WorldScene'

  private player: LocalPlayer | null = null
  private inputManager: InputManager | null = null
  private movementSystem: MovementSystem | null = null
  private remotePlayers: Map<string, RemotePlayer> = new Map()
  private inputEnabled: boolean = true
  private chatUnsubscribe?: () => void
  private roomUnsubscribe?: () => void
  private avatarUnsubscribe?: () => void
  private currentRoomId: string = 'lobby'
  private currentRoom: Room | null = null
  private zoneGraphics: Phaser.GameObjects.Graphics | null = null
  private zoneLabels: Phaser.GameObjects.Text[] = []
  private gridObject: Phaser.GameObjects.Grid | null = null
  private lastPortalTime: number = 0
  private roomNameText: Phaser.GameObjects.Text | null = null

  constructor() {
    super(WorldScene.KEY)
  }

  create(): void {
    this.setupInput()
    this.connectToServer()
    this.setupChatListener()
    this.setupRoomListener()
    this.setupAvatarListener()
  }

  update(_time: number, delta: number): void {
    // Update local player
    if (this.player && this.inputManager?.isReady() && this.movementSystem && this.inputEnabled) {
      const inputState = this.inputManager.getState()
      this.movementSystem.update(this.player.gameObject, inputState)

      // Send position to server
      networkManager.sendPositionUpdate(
        this.player.x,
        this.player.y,
        this.player.body.velocity.x,
        this.player.body.velocity.y
      )

      // Check for portal collision
      this.checkPortalCollision()
    }

    // Update local player (for bubble positions)
    this.player?.update()

    // Interpolate remote players
    for (const remote of this.remotePlayers.values()) {
      remote.update(delta)
    }
  }

  /**
   * Enable or disable player input (used when chat is focused)
   */
  setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled
    
    // Stop player movement immediately when input is disabled
    if (!enabled && this.player?.body) {
      this.player.body.setVelocity(0, 0)
    }
  }

  shutdown(): void {
    this.chatUnsubscribe?.()
    this.roomUnsubscribe?.()
    this.avatarUnsubscribe?.()
    networkManager.disconnect()
    this.player?.destroy()
    this.remotePlayers.forEach((p) => p.destroy())
    this.remotePlayers.clear()
  }

  private setupRoom(roomId: string): void {
    const room = ROOMS[roomId]
    if (!room) return

    this.currentRoomId = roomId
    this.currentRoom = room

    // Update physics bounds
    this.physics.world.setBounds(0, 0, room.width, room.height)

    // Clear existing grid and zones
    this.gridObject?.destroy()
    this.zoneGraphics?.destroy()
    this.zoneLabels.forEach((l) => l.destroy())
    this.zoneLabels = []
    this.roomNameText?.destroy()

    // Create grid for room
    this.gridObject = this.add.grid(
      room.width / 2,
      room.height / 2,
      room.width,
      room.height,
      64,
      64,
      0x111827,
      0,
      room.gridColor,
      room.gridAlpha
    )
    this.gridObject.setDepth(-1)

    // Draw zones
    this.zoneGraphics = this.add.graphics()
    this.zoneGraphics.setDepth(0)

    for (const zone of room.zones) {
      this.drawZone(zone)
    }

    // Room name display (fixed to camera)
    this.roomNameText = this.add.text(16, 16, room.name, {
      fontSize: '20px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      color: '#ffffff',
      backgroundColor: '#00000088',
      padding: { x: 12, y: 8 },
    })
    this.roomNameText.setScrollFactor(0)
    this.roomNameText.setDepth(100)

    // Update camera
    const camera = this.cameras.main
    camera.setBackgroundColor(room.backgroundColor)
    camera.setBounds(0, 0, room.width, room.height)
  }

  private drawZone(zone: Zone): void {
    if (!this.zoneGraphics) return

    const { x, y, width, height, fillColor, fillAlpha, strokeColor, label, type } = zone

    // Fill
    if (fillColor !== undefined) {
      this.zoneGraphics.fillStyle(fillColor, fillAlpha ?? 0.2)
      this.zoneGraphics.fillRoundedRect(x, y, width, height, 8)
    }

    // Stroke
    if (strokeColor !== undefined) {
      this.zoneGraphics.lineStyle(2, strokeColor, type === 'portal' ? 0.8 : 0.5)
      this.zoneGraphics.strokeRoundedRect(x, y, width, height, 8)
    }

    // Animated border for portals
    if (type === 'portal' && strokeColor !== undefined) {
      this.zoneGraphics.lineStyle(3, strokeColor, 0.9)
      this.zoneGraphics.strokeRoundedRect(x + 2, y + 2, width - 4, height - 4, 6)
    }

    // Label
    if (label) {
      const labelText = this.add.text(x + width / 2, y + height / 2, label, {
        fontSize: '14px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        color: '#ffffff',
        backgroundColor: '#00000066',
        padding: { x: 6, y: 4 },
      })
      labelText.setOrigin(0.5, 0.5)
      labelText.setDepth(1)
      this.zoneLabels.push(labelText)
    }
  }

  private checkPortalCollision(): void {
    if (!this.player || !this.currentRoomId) return

    const now = Date.now()
    if (now - this.lastPortalTime < PORTAL_COOLDOWN) return

    const portal = getPortalAt(this.currentRoomId, this.player.x, this.player.y)
    if (portal && portal.targetRoom && portal.targetX !== undefined && portal.targetY !== undefined) {
      this.lastPortalTime = now
      console.log(`[Scene] Entering portal to ${portal.targetRoom}`)
      networkManager.changeRoom(portal.targetRoom, portal.targetX, portal.targetY)
    }
  }

  private setupInput(): void {
    this.inputManager = new InputManager(this)
    this.inputManager.init()
    this.movementSystem = new MovementSystem()
  }

  private setupChatListener(): void {
    this.chatUnsubscribe = networkManager.onChat((message: ChatMessage) => {
      this.handleChatMessage(message)
    })
  }

  private setupRoomListener(): void {
    this.roomUnsubscribe = networkManager.onRoomChange((data: RoomEnteredEvent) => {
      this.handleRoomEntered(data)
    })
  }

  private setupAvatarListener(): void {
    this.avatarUnsubscribe = networkManager.onAvatarUpdate((data: AvatarUpdatedEvent) => {
      this.handleAvatarUpdated(data)
    })
  }

  private handleAvatarUpdated(data: AvatarUpdatedEvent): void {
    if (data.playerId === networkManager.id) {
      // Update local player's appearance
      this.player?.updateAppearance(data.color, data.strokeColor, data.shape as 'square' | 'circle' | 'triangle')
    } else {
      // Update remote player's appearance
      const remote = this.remotePlayers.get(data.playerId)
      remote?.updateAppearance(data.color, data.strokeColor, data.shape as 'square' | 'circle' | 'triangle')
    }
  }

  private handleChatMessage(message: ChatMessage): void {
    const { userId, message: text } = message

    if (userId === networkManager.id) {
      this.player?.showChatBubble(text)
    } else {
      const remote = this.remotePlayers.get(userId)
      remote?.showChatBubble(text)
    }
  }

  private handleRoomEntered(data: RoomEnteredEvent): void {
    console.log(`[Scene] Entered room ${data.roomId}`)

    // Clear all remote players (they're from the old room)
    this.remotePlayers.forEach((p) => p.destroy())
    this.remotePlayers.clear()

    // Setup new room
    this.setupRoom(data.roomId)

    // Move player to spawn position
    const room = ROOMS[data.roomId]
    if (this.player && room) {
      this.player.gameObject.setPosition(room.spawnX, room.spawnY)
      this.player.body.setVelocity(0, 0)
    }

    // Add players already in the room
    for (const playerData of data.players) {
      if (playerData.id !== networkManager.id) {
        this.addRemotePlayer(playerData)
      }
    }
  }

  private setupCamera(): void {
    const camera = this.cameras.main
    if (!camera || !this.player) return

    camera.setBackgroundColor(CAMERA.BACKGROUND_COLOR)
    if (this.currentRoom) {
      camera.setBounds(0, 0, this.currentRoom.width, this.currentRoom.height)
    }
    camera.startFollow(this.player.gameObject, true, CAMERA.LERP, CAMERA.LERP)
    camera.setRoundPixels(true)
  }

  private connectToServer(): void {
    // Set up event callbacks - NetworkManager will trigger onConnected if already authenticated
    networkManager.connect(SERVER_URL, {
      onConnected: (_id, color, strokeColor, shape, username, roomId, _level) => {
        console.log('[Scene] onConnected callback - setting up room and player')
        this.setupRoom(roomId)
        this.spawnLocalPlayer(color, strokeColor, shape as 'square' | 'circle' | 'triangle', username)
      },
      onWorldState: (data) => {
        this.handleWorldState(data)
      },
      onPlayerJoined: (data) => {
        this.handlePlayerJoined(data)
      },
      onPlayerLeft: (data) => {
        this.handlePlayerLeft(data.id)
      },
      onPlayerMoved: (data) => {
        this.handlePlayerMoved(data)
      },
      onRoomEntered: (data) => {
        this.handleRoomEntered(data)
      },
      onDisconnected: () => {
        console.log('[Scene] Disconnected from server')
      },
    })
  }

  private spawnLocalPlayer(color: number, strokeColor: number, shape: 'square' | 'circle' | 'triangle', username: string): void {
    const room = this.currentRoom
    const spawnX = room ? room.spawnX + Math.random() * 100 - 50 : 400
    const spawnY = room ? room.spawnY + Math.random() * 100 - 50 : 300
    
    this.player = new LocalPlayer(this, spawnX, spawnY, color, strokeColor, shape, username)
    this.setupCamera()
  }

  private handleWorldState(data: WorldStateEvent): void {
    const myId = networkManager.id
    for (const playerData of data.players) {
      if (playerData.id !== myId) {
        this.addRemotePlayer(playerData)
      }
    }
  }

  private handlePlayerJoined(data: PlayerJoinEvent): void {
    if (data.id === networkManager.id) return
    // Only add if in same room
    if (data.roomId === this.currentRoomId) {
      this.addRemotePlayer(data)
    }
  }

  private handlePlayerLeft(id: string): void {
    const remote = this.remotePlayers.get(id)
    if (remote) {
      remote.destroy()
      this.remotePlayers.delete(id)
    }
  }

  private handlePlayerMoved(data: PlayerState): void {
    if (data.id === networkManager.id) return
    // Only update if in same room
    if (data.roomId !== this.currentRoomId) return
    
    const remote = this.remotePlayers.get(data.id)
    if (remote) {
      remote.updateFromServer(data)
    }
  }

  private addRemotePlayer(data: PlayerJoinEvent): void {
    if (this.remotePlayers.has(data.id)) return

    const remote = new RemotePlayer(
      this,
      data.id,
      data.x,
      data.y,
      data.color,
      data.strokeColor,
      data.shape,
      data.username
    )
    this.remotePlayers.set(data.id, remote)
  }
}
