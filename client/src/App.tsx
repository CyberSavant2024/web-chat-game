import { useRef, useState, useCallback } from 'react'
import './App.css'
import { useGame } from './hooks/useGame'
import { ChatInput } from './components/ChatInput'

function App() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [chatFocused, setChatFocused] = useState(false)
  useGame(containerRef, { chatFocused })

  const handleChatFocusChange = useCallback((focused: boolean) => {
    setChatFocused(focused)
  }, [])

  return (
    <div className="app">
      <header className="hud">
        <div className="brand">2D Metaverse Sandbox</div>
        <div className="phase">Phase 2 · Multiplayer</div>
      </header>
      <div ref={containerRef} className="game-container" />
      <ChatInput onFocusChange={handleChatFocusChange} />
    </div>
  )
}

export default App
