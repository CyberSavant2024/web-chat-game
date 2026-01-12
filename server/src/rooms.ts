/** Room and Zone configuration */

export interface Zone {
  id: string
  name: string
  x: number
  y: number
  width: number
  height: number
  type: 'public' | 'private' | 'portal'
  /** For portals: target room and spawn position */
  targetRoom?: string
  targetX?: number
  targetY?: number
  /** Zone-specific chat radius override (null = use room default) */
  chatRadius?: number | null
  /** Visual styling */
  fillColor?: number
  fillAlpha?: number
  strokeColor?: number
  /** Label shown in zone */
  label?: string
}

export interface Room {
  id: string
  name: string
  width: number
  height: number
  /** Default spawn position */
  spawnX: number
  spawnY: number
  /** Background color */
  backgroundColor: string
  /** Grid color */
  gridColor: number
  gridAlpha: number
  /** Default chat proximity radius for this room */
  chatRadius: number
  /** Zones within this room */
  zones: Zone[]
}

/** Room definitions */
export const ROOMS: Record<string, Room> = {
  lobby: {
    id: 'lobby',
    name: 'Main Lobby',
    width: 2000,
    height: 2000,
    spawnX: 400,
    spawnY: 300,
    backgroundColor: '#0b1220',
    gridColor: 0x38bdf8,
    gridAlpha: 0.7,
    chatRadius: 300,
    zones: [
      // Welcome area in center
      {
        id: 'welcome',
        name: 'Welcome Area',
        x: 300,
        y: 200,
        width: 400,
        height: 300,
        type: 'public',
        fillColor: 0x22c55e,
        fillAlpha: 0.15,
        strokeColor: 0x22c55e,
        label: 'Welcome',
      },
      // Portal to meeting room (top-right)
      {
        id: 'portal-meeting',
        name: 'To Meeting Room',
        x: 800,
        y: 100,
        width: 100,
        height: 100,
        type: 'portal',
        targetRoom: 'meeting',
        targetX: 100,
        targetY: 300,
        fillColor: 0x8b5cf6,
        fillAlpha: 0.4,
        strokeColor: 0x8b5cf6,
        label: '→ Meeting',
      },
      // Portal to lounge (bottom)
      {
        id: 'portal-lounge',
        name: 'To Lounge',
        x: 400,
        y: 600,
        width: 100,
        height: 100,
        type: 'portal',
        targetRoom: 'lounge',
        targetX: 400,
        targetY: 100,
        fillColor: 0xf59e0b,
        fillAlpha: 0.4,
        strokeColor: 0xf59e0b,
        label: '→ Lounge',
      },
      // Private VIP area
      {
        id: 'vip-area',
        name: 'VIP Area',
        x: 100,
        y: 500,
        width: 200,
        height: 200,
        type: 'private',
        chatRadius: 100, // Smaller chat radius in VIP
        fillColor: 0xef4444,
        fillAlpha: 0.2,
        strokeColor: 0xef4444,
        label: 'VIP',
      },
    ],
  },
  meeting: {
    id: 'meeting',
    name: 'Meeting Room',
    width: 800,
    height: 600,
    spawnX: 100,
    spawnY: 300,
    backgroundColor: '#1a1a2e',
    gridColor: 0xa78bfa,
    gridAlpha: 0.5,
    chatRadius: 500, // Larger radius - everyone in meeting can hear
    zones: [
      // Main meeting table area
      {
        id: 'table',
        name: 'Meeting Table',
        x: 200,
        y: 150,
        width: 400,
        height: 300,
        type: 'public',
        chatRadius: null, // Use room default (everyone hears)
        fillColor: 0x6366f1,
        fillAlpha: 0.1,
        strokeColor: 0x6366f1,
        label: 'Table',
      },
      // Portal back to lobby
      {
        id: 'portal-lobby',
        name: 'Back to Lobby',
        x: 50,
        y: 250,
        width: 80,
        height: 100,
        type: 'portal',
        targetRoom: 'lobby',
        targetX: 850,
        targetY: 150,
        fillColor: 0x8b5cf6,
        fillAlpha: 0.4,
        strokeColor: 0x8b5cf6,
        label: '← Lobby',
      },
    ],
  },
  lounge: {
    id: 'lounge',
    name: 'Chill Lounge',
    width: 1200,
    height: 800,
    spawnX: 400,
    spawnY: 100,
    backgroundColor: '#1e1b4b',
    gridColor: 0xfbbf24,
    gridAlpha: 0.4,
    chatRadius: 200,
    zones: [
      // Cozy corner 1
      {
        id: 'corner1',
        name: 'Cozy Corner',
        x: 100,
        y: 300,
        width: 200,
        height: 200,
        type: 'public',
        chatRadius: 150,
        fillColor: 0xfbbf24,
        fillAlpha: 0.15,
        strokeColor: 0xfbbf24,
        label: 'Corner',
      },
      // Cozy corner 2
      {
        id: 'corner2',
        name: 'Quiet Spot',
        x: 800,
        y: 400,
        width: 200,
        height: 200,
        type: 'private',
        chatRadius: 80, // Very private
        fillColor: 0xf472b6,
        fillAlpha: 0.15,
        strokeColor: 0xf472b6,
        label: 'Quiet',
      },
      // Portal back to lobby
      {
        id: 'portal-lobby',
        name: 'Back to Lobby',
        x: 350,
        y: 50,
        width: 100,
        height: 80,
        type: 'portal',
        targetRoom: 'lobby',
        targetX: 450,
        targetY: 650,
        fillColor: 0x8b5cf6,
        fillAlpha: 0.4,
        strokeColor: 0x8b5cf6,
        label: '← Lobby',
      },
    ],
  },
}

export const DEFAULT_ROOM = 'lobby'

/**
 * Get effective chat radius for a position in a room
 */
export function getChatRadiusAt(roomId: string, x: number, y: number): number {
  const room = ROOMS[roomId]
  if (!room) return 300 // fallback

  // Check if player is in a zone with custom radius
  for (const zone of room.zones) {
    if (
      x >= zone.x &&
      x <= zone.x + zone.width &&
      y >= zone.y &&
      y <= zone.y + zone.height &&
      zone.chatRadius !== undefined
    ) {
      return zone.chatRadius ?? room.chatRadius
    }
  }

  return room.chatRadius
}

/**
 * Check if a position is inside a zone
 */
export function isInZone(zone: Zone, x: number, y: number): boolean {
  return x >= zone.x && x <= zone.x + zone.width && y >= zone.y && y <= zone.y + zone.height
}

/**
 * Get the zone at a specific position (non-portal zones only for chat)
 */
export function getZoneAt(roomId: string, x: number, y: number): Zone | null {
  const room = ROOMS[roomId]
  if (!room) return null

  for (const zone of room.zones) {
    // Only consider non-portal zones for chat grouping
    if (zone.type !== 'portal' && isInZone(zone, x, y)) {
      return zone
    }
  }

  return null
}

/**
 * Find portal at a position
 */
export function getPortalAt(roomId: string, x: number, y: number): Zone | null {
  const room = ROOMS[roomId]
  if (!room) return null

  for (const zone of room.zones) {
    if (zone.type === 'portal' && isInZone(zone, x, y)) {
      return zone
    }
  }

  return null
}
