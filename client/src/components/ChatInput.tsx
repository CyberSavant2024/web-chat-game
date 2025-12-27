import { useState, useCallback, useRef } from 'react'
import { networkManager } from '../game/network'

interface ChatInputProps {
  onFocusChange?: (focused: boolean) => void
}

/**
 * Minimal chat input - messages display as speech bubbles in-game
 */
export function ChatInput({ onFocusChange }: ChatInputProps) {
  const [inputValue, setInputValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      const trimmed = inputValue.trim()
      if (trimmed) {
        networkManager.sendChatMessage(trimmed)
        setInputValue('')
      }
    },
    [inputValue]
  )

  const handleFocus = useCallback(() => {
    onFocusChange?.(true)
  }, [onFocusChange])

  const handleBlur = useCallback(() => {
    setTimeout(() => {
      onFocusChange?.(false)
    }, 100)
  }, [onFocusChange])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    e.stopPropagation()
    
    if (e.key === 'Escape') {
      inputRef.current?.blur()
    }
  }, [])

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '16px',
        left: '16px',
        width: '280px',
        zIndex: 1000,
      }}
    >
      <form onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder="Press Enter to chat..."
          maxLength={200}
          style={{
            width: '100%',
            padding: '10px 14px',
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            borderRadius: '20px',
            color: '#fff',
            outline: 'none',
            fontSize: '14px',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            boxSizing: 'border-box',
          }}
        />
      </form>
    </div>
  )
}
