import type { Avatar } from '../game/network/types'

// Avatar definitions - matches server avatars.ts
const AVATARS: Avatar[] = [
  // Free avatars (Level 1)
  { id: 'default', name: 'Green Square', color: 0x4ade80, strokeColor: 0x22c55e, shape: 'square', unlockLevel: 1 },
  { id: 'blue', name: 'Blue Square', color: 0x60a5fa, strokeColor: 0x3b82f6, shape: 'square', unlockLevel: 1 },
  { id: 'yellow', name: 'Yellow Square', color: 0xfbbf24, strokeColor: 0xf59e0b, shape: 'square', unlockLevel: 1 },
  { id: 'red', name: 'Red Square', color: 0xf87171, strokeColor: 0xef4444, shape: 'square', unlockLevel: 1 },
  
  // Level 2+ avatars
  { id: 'purple-circle', name: 'Purple Circle', color: 0xa78bfa, strokeColor: 0x8b5cf6, shape: 'circle', unlockLevel: 2 },
  { id: 'teal-circle', name: 'Teal Circle', color: 0x2dd4bf, strokeColor: 0x14b8a6, shape: 'circle', unlockLevel: 2 },
  { id: 'orange-circle', name: 'Orange Circle', color: 0xfb923c, strokeColor: 0xf97316, shape: 'circle', unlockLevel: 2 },
  { id: 'pink-circle', name: 'Pink Circle', color: 0xf472b6, strokeColor: 0xec4899, shape: 'circle', unlockLevel: 2 },
  
  // Level 5+ avatars
  { id: 'gold-triangle', name: 'Gold Triangle', color: 0xfcd34d, strokeColor: 0xeab308, shape: 'triangle', unlockLevel: 5 },
  { id: 'diamond-triangle', name: 'Diamond Triangle', color: 0x67e8f9, strokeColor: 0x22d3ee, shape: 'triangle', unlockLevel: 5 },
  { id: 'emerald-triangle', name: 'Emerald Triangle', color: 0x34d399, strokeColor: 0x10b981, shape: 'triangle', unlockLevel: 5 },
  { id: 'ruby-triangle', name: 'Ruby Triangle', color: 0xf87171, strokeColor: 0xdc2626, shape: 'triangle', unlockLevel: 5 },
]

interface AvatarSelectorProps {
  selectedAvatar: string
  onSelect: (avatarId: string) => void
  userLevel: number
}

export function AvatarSelector({ selectedAvatar, onSelect, userLevel }: AvatarSelectorProps) {
  const availableAvatars = AVATARS.filter(a => a.unlockLevel <= userLevel)
  const lockedAvatars = AVATARS.filter(a => a.unlockLevel > userLevel)

  return (
    <div className="avatar-selector">
      <h3>Choose Avatar</h3>
      
      <div className="avatar-grid">
        {availableAvatars.map((avatar) => (
          <button
            key={avatar.id}
            className={`avatar-option ${selectedAvatar === avatar.id ? 'selected' : ''}`}
            onClick={() => onSelect(avatar.id)}
            title={avatar.name}
          >
            <AvatarPreview avatar={avatar} />
            <span className="avatar-name">{avatar.name}</span>
          </button>
        ))}
        
        {lockedAvatars.map((avatar) => (
          <button
            key={avatar.id}
            className="avatar-option locked"
            disabled
            title={`Unlock at Level ${avatar.unlockLevel}`}
          >
            <AvatarPreview avatar={avatar} locked />
            <span className="avatar-name">Lvl {avatar.unlockLevel}</span>
          </button>
        ))}
      </div>

      <style>{`
        .avatar-selector {
          margin-bottom: 24px;
        }

        .avatar-selector h3 {
          color: #fff;
          font-size: 14px;
          margin: 0 0 12px 0;
          font-weight: 500;
        }

        .avatar-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 8px;
        }

        .avatar-option {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          padding: 12px 8px;
          border: 2px solid transparent;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.05);
          cursor: pointer;
          transition: all 0.2s;
        }

        .avatar-option:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.1);
        }

        .avatar-option.selected {
          border-color: #4ade80;
          background: rgba(74, 222, 128, 0.1);
        }

        .avatar-option.locked {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .avatar-name {
          font-size: 10px;
          color: rgba(255, 255, 255, 0.7);
          text-align: center;
        }
      `}</style>
    </div>
  )
}

function AvatarPreview({ avatar, locked = false }: { avatar: Avatar; locked?: boolean }) {
  const size = 32
  const colorHex = `#${avatar.color.toString(16).padStart(6, '0')}`
  const strokeHex = `#${avatar.strokeColor.toString(16).padStart(6, '0')}`

  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ opacity: locked ? 0.5 : 1 }}>
      {avatar.shape === 'square' && (
        <rect
          x="4"
          y="4"
          width="24"
          height="24"
          fill={colorHex}
          stroke={strokeHex}
          strokeWidth="2"
        />
      )}
      {avatar.shape === 'circle' && (
        <circle
          cx="16"
          cy="16"
          r="12"
          fill={colorHex}
          stroke={strokeHex}
          strokeWidth="2"
        />
      )}
      {avatar.shape === 'triangle' && (
        <polygon
          points="16,4 4,28 28,28"
          fill={colorHex}
          stroke={strokeHex}
          strokeWidth="2"
        />
      )}
      {locked && (
        <text x="16" y="20" textAnchor="middle" fill="#fff" fontSize="14">🔒</text>
      )}
    </svg>
  )
}

export { AVATARS }
