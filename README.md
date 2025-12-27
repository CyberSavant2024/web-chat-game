# 2D Metaverse

A real-time multiplayer 2D metaverse built with React, Phaser 3, TypeScript, and Socket.IO.

## Features

- 🎮 **2D World** - Phaser 3 game engine with smooth movement
- 👥 **Multiplayer** - Real-time player sync via Socket.IO
- 💬 **Proximity Chat** - Speech bubbles visible only to nearby players
- 🏠 **Multiple Rooms** - Lobby, Meeting Room, and Lounge with portals
- 🎨 **Interactive Zones** - Public areas, private zones, and teleport portals
- 🔒 **Zone-based Privacy** - Different chat radius per zone

## Tech Stack

- **Frontend**: React + TypeScript + Vite + Phaser 3
- **Backend**: Node.js + Socket.IO + TypeScript
- **Real-time**: WebSocket-based multiplayer sync

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone https://github.com/YOUR_USERNAME/2d-metaverse.git
cd 2d-metaverse
```

2. Install server dependencies:
```bash
cd server
npm install
```

3. Install client dependencies:
```bash
cd ../client
npm install
```

### Running the Application

1. Start the server (in `/server` directory):
```bash
npm run dev
```

2. Start the client (in `/client` directory):
```bash
npm run dev
```

3. Open http://localhost:5173 in your browser

4. Open multiple tabs to test multiplayer!

## Controls

- **WASD** or **Arrow Keys** - Move your character
- **Enter** - Focus chat input
- **Escape** - Unfocus chat input
- Walk into **purple portals** to teleport between rooms

## Project Structure

```
2d-metaverse/
├── client/                 # React + Phaser frontend
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── game/
│   │   │   ├── config/     # Game constants & room definitions
│   │   │   ├── entities/   # Player, RemotePlayer, ChatBubble
│   │   │   ├── network/    # Socket.IO client manager
│   │   │   ├── scenes/     # Phaser scenes
│   │   │   ├── systems/    # Input & movement systems
│   │   │   └── types/      # TypeScript types
│   │   └── hooks/          # React hooks
│   └── package.json
├── server/                 # Node.js + Socket.IO backend
│   ├── src/
│   │   ├── index.ts        # Main server file
│   │   ├── rooms.ts        # Room & zone configuration
│   │   └── types.ts        # Shared types
│   └── package.json
└── README.md
```

## Rooms

- **Main Lobby** - Starting area with Welcome zone and VIP area
- **Meeting Room** - Smaller room with larger chat radius (everyone can hear)
- **Lounge** - Relaxed area with cozy corners

## License

MIT
