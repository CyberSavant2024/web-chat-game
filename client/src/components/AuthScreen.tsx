import { useState, useCallback, useEffect } from 'react'
import { networkManager, type AuthResponse } from '../game/network'
import { AvatarSelector } from './AvatarSelector'

const SERVER_URL = 'http://localhost:3001'

interface AuthScreenProps {
  onAuthenticated: () => void
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'guest'>('guest')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [selectedAvatar, setSelectedAvatar] = useState('default')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [connecting, setConnecting] = useState(true)

  // Connect to server on mount
  useEffect(() => {
    console.log('[AuthScreen] Connecting to server...')
    
    // Set up minimal callbacks - just to know when we're connected
    networkManager.connect(SERVER_URL, {})
    
    // Check connection status
    const checkConnection = () => {
      if (networkManager.isConnected) {
        console.log('[AuthScreen] Connected to server')
        setConnecting(false)
      } else {
        setTimeout(checkConnection, 100)
      }
    }
    
    setTimeout(checkConnection, 100)
  }, [])

  const handleAuth = useCallback(() => {
    if (!networkManager.isConnected) {
      setError('Not connected to server. Please refresh.')
      return
    }

    setLoading(true)
    setError('')

    // Listen for auth response
    const unsubscribeAuth = networkManager.onAuth((response: AuthResponse) => {
      console.log('[AuthScreen] Auth response:', response)
      unsubscribeAuth()

      if (!response.success) {
        setLoading(false)
        setError(response.error || 'Authentication failed')
      }
      // If success, we wait for connect:accepted which will call onAuthenticated
    })

    // The connect:accepted event means player is fully set up
    // We need to listen for when player data is available
    const checkPlayerReady = () => {
      if (networkManager.id) {
        console.log('[AuthScreen] Player ready, switching to game')
        setLoading(false)
        onAuthenticated()
      } else {
        setTimeout(checkPlayerReady, 50)
      }
    }

    if (mode === 'guest') {
      networkManager.joinAsGuest()
      setTimeout(checkPlayerReady, 100)
    } else if (mode === 'login') {
      if (!email || !password) {
        setError('Please enter email and password')
        setLoading(false)
        unsubscribeAuth()
        return
      }
      networkManager.login(email, password)
      setTimeout(checkPlayerReady, 100)
    } else if (mode === 'register') {
      if (!email || !username || !password) {
        setError('Please fill in all fields')
        setLoading(false)
        unsubscribeAuth()
        return
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters')
        setLoading(false)
        unsubscribeAuth()
        return
      }
      networkManager.register(email, username, password, selectedAvatar)
      setTimeout(checkPlayerReady, 100)
    }
  }, [mode, email, username, password, selectedAvatar, onAuthenticated])

  if (connecting) {
    return (
      <div className="auth-screen">
        <div className="auth-container">
          <h1>2D Metaverse</h1>
          <p className="subtitle">Connecting to server...</p>
        </div>
        <style>{authStyles}</style>
      </div>
    )
  }

  return (
    <div className="auth-screen">
      <div className="auth-container">
        <h1>2D Metaverse</h1>
        <p className="subtitle">Enter the virtual world</p>

        <div className="auth-tabs">
          <button
            className={mode === 'guest' ? 'active' : ''}
            onClick={() => setMode('guest')}
          >
            Guest
          </button>
          <button
            className={mode === 'login' ? 'active' : ''}
            onClick={() => setMode('login')}
          >
            Login
          </button>
          <button
            className={mode === 'register' ? 'active' : ''}
            onClick={() => setMode('register')}
          >
            Register
          </button>
        </div>

        {error && <div className="error-message">{error}</div>}

        {mode === 'guest' && (
          <div className="guest-info">
            <p>Play as a guest with a random username and default avatar.</p>
            <p className="note">Your progress won't be saved.</p>
          </div>
        )}

        {(mode === 'login' || mode === 'register') && (
          <div className="auth-form">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
            {mode === 'register' && (
              <input
                type="text"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                maxLength={20}
              />
            )}
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
            />
          </div>
        )}

        {mode === 'register' && (
          <AvatarSelector
            selectedAvatar={selectedAvatar}
            onSelect={setSelectedAvatar}
            userLevel={1}
          />
        )}

        <button
          className="auth-button"
          onClick={handleAuth}
          disabled={loading}
        >
          {loading ? 'Connecting...' : mode === 'guest' ? 'Play as Guest' : mode === 'login' ? 'Login' : 'Create Account'}
        </button>
      </div>

      <style>{`
        .auth-screen {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
          font-family: system-ui, -apple-system, sans-serif;
        }

        .auth-container {
          background: rgba(255, 255, 255, 0.05);
          backdrop-filter: blur(10px);
          border-radius: 16px;
          padding: 40px;
          width: 100%;
          max-width: 400px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        }

        h1 {
          color: #fff;
          text-align: center;
          margin: 0 0 8px 0;
          font-size: 28px;
        }

        .subtitle {
          color: rgba(255, 255, 255, 0.6);
          text-align: center;
          margin: 0 0 24px 0;
        }

        .auth-tabs {
          display: flex;
          gap: 8px;
          margin-bottom: 24px;
        }

        .auth-tabs button {
          flex: 1;
          padding: 12px;
          border: none;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.1);
          color: rgba(255, 255, 255, 0.7);
          cursor: pointer;
          transition: all 0.2s;
          font-size: 14px;
        }

        .auth-tabs button:hover {
          background: rgba(255, 255, 255, 0.15);
        }

        .auth-tabs button.active {
          background: #4ade80;
          color: #000;
          font-weight: 600;
        }

        .error-message {
          background: rgba(239, 68, 68, 0.2);
          border: 1px solid rgba(239, 68, 68, 0.5);
          color: #fca5a5;
          padding: 12px;
          border-radius: 8px;
          margin-bottom: 16px;
          text-align: center;
          font-size: 14px;
        }

        .guest-info {
          text-align: center;
          color: rgba(255, 255, 255, 0.7);
          margin-bottom: 24px;
        }

        .guest-info p {
          margin: 8px 0;
        }

        .guest-info .note {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.5);
        }

        .auth-form {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-bottom: 24px;
        }

        .auth-form input {
          padding: 14px 16px;
          border: 1px solid rgba(255, 255, 255, 0.2);
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.05);
          color: #fff;
          font-size: 14px;
          outline: none;
          transition: border-color 0.2s;
        }

        .auth-form input:focus {
          border-color: #4ade80;
        }

        .auth-form input::placeholder {
          color: rgba(255, 255, 255, 0.4);
        }

        .auth-button {
          width: 100%;
          padding: 14px;
          border: none;
          border-radius: 8px;
          background: #4ade80;
          color: #000;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .auth-button:hover:not(:disabled) {
          background: #22c55e;
          transform: translateY(-1px);
        }

        .auth-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  )
}

const authStyles = `
  .auth-screen {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
    font-family: system-ui, -apple-system, sans-serif;
  }

  .auth-container {
    background: rgba(255, 255, 255, 0.05);
    backdrop-filter: blur(10px);
    border-radius: 16px;
    padding: 40px;
    width: 100%;
    max-width: 400px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
  }

  h1 {
    color: #fff;
    text-align: center;
    margin: 0 0 8px 0;
    font-size: 28px;
  }

  .subtitle {
    color: rgba(255, 255, 255, 0.6);
    text-align: center;
    margin: 0 0 24px 0;
  }
`
