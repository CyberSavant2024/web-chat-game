/** Avatar definitions for player customization */

export interface Avatar {
  id: string
  name: string
  color: number
  strokeColor: number
  shape: 'square' | 'circle' | 'triangle'
  unlockLevel: number // Level required to unlock (0 = free)
}

export const AVATARS: Avatar[] = [
  // Free avatars
  { id: 'green-square', name: 'Green Newbie', color: 0x4ade80, strokeColor: 0x16a34a, shape: 'square', unlockLevel: 0 },
  { id: 'blue-square', name: 'Blue Basic', color: 0x60a5fa, strokeColor: 0x2563eb, shape: 'square', unlockLevel: 0 },
  { id: 'yellow-square', name: 'Yellow Starter', color: 0xfbbf24, strokeColor: 0xd97706, shape: 'square', unlockLevel: 0 },
  { id: 'red-square', name: 'Red Rookie', color: 0xf87171, strokeColor: 0xdc2626, shape: 'square', unlockLevel: 0 },
  
  // Level 2 unlocks
  { id: 'purple-circle', name: 'Purple Orb', color: 0xa78bfa, strokeColor: 0x7c3aed, shape: 'circle', unlockLevel: 2 },
  { id: 'teal-circle', name: 'Teal Sphere', color: 0x2dd4bf, strokeColor: 0x0d9488, shape: 'circle', unlockLevel: 2 },
  { id: 'orange-circle', name: 'Orange Ball', color: 0xfb923c, strokeColor: 0xea580c, shape: 'circle', unlockLevel: 2 },
  { id: 'pink-circle', name: 'Pink Bubble', color: 0xf472b6, strokeColor: 0xdb2777, shape: 'circle', unlockLevel: 2 },
  
  // Level 5 unlocks
  { id: 'gold-triangle', name: 'Gold Elite', color: 0xfcd34d, strokeColor: 0xb45309, shape: 'triangle', unlockLevel: 5 },
  { id: 'silver-triangle', name: 'Silver Pro', color: 0xd1d5db, strokeColor: 0x6b7280, shape: 'triangle', unlockLevel: 5 },
  { id: 'cyan-triangle', name: 'Cyan Master', color: 0x22d3ee, strokeColor: 0x0891b2, shape: 'triangle', unlockLevel: 5 },
  { id: 'rose-triangle', name: 'Rose Champion', color: 0xfb7185, strokeColor: 0xe11d48, shape: 'triangle', unlockLevel: 5 },
]

export const DEFAULT_AVATAR_ID = 'green-square'

export function getAvatar(avatarId: string): Avatar {
  return AVATARS.find(a => a.id === avatarId) || AVATARS[0]
}

export function getAvailableAvatars(userLevel: number): Avatar[] {
  return AVATARS.filter(a => a.unlockLevel <= userLevel)
}
