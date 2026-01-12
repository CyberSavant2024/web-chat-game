import { useRef, useState, useCallback } from 'react'
import './App.css'
import { useGame } from './hooks/useGame'
import { ChatInput } from './components/ChatInput'
import { AuthScreen } from './components/AuthScreen'
import { networkManager } from './game/network'

function App() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [chatFocused, setChatFocused] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)

  useGame(containerRef, { chatFocused, enabled: authenticated })

  const handleChatFocusChange = useCallback((focused: boolean) => {
    setChatFocused(focused)
  }, [])

  const handleAuthenticated = useCallback(() => {
    setAuthenticated(true)
  }, [])

  if (!authenticated) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />
  }

  return (
    <div className="app">
      <header className="hud">
        <div className="brand">2D Metaverse</div>
        <div className="user-info">
          <span className="username">{networkManager.username}</span>
          <span className="level">Lvl {networkManager.level}</span>
        </div>
      </header>
      <div ref={containerRef} className="game-container" />
      <ChatInput onFocusChange={handleChatFocusChange} />
    </div>
  )
}

export default App
