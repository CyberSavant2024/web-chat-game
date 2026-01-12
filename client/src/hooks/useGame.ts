import { useEffect, useRef } from 'react'
import { Game } from '../game/Game'

interface UseGameOptions {
  chatFocused?: boolean
  enabled?: boolean
}

/**
 * React hook to manage Phaser game lifecycle
 */
export function useGame(
  containerRef: React.RefObject<HTMLDivElement | null>,
  options?: UseGameOptions
) {
  const gameRef = useRef<Game | null>(null)

  useEffect(() => {
    const container = containerRef.current
    // Don't create game until enabled
    if (!container || options?.enabled === false) return

    // Create game instance
    const game = new Game({ parent: container })
    gameRef.current = game

    // Handle resize
    const handleResize = () => {
      if (game.isDestroyed) return
      const { clientWidth, clientHeight } = container
      game.resize(Math.max(clientWidth, 1), Math.max(clientHeight, 1))
    }

    const resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(container)
    window.addEventListener('resize', handleResize)

    // Initial resize
    handleResize()

    // Cleanup
    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', handleResize)
      game.destroy()
      gameRef.current = null
    }
  }, [containerRef, options?.enabled])

  // Update input enabled state when chat focus changes
  useEffect(() => {
    const game = gameRef.current
    if (!game || game.isDestroyed) return

    const scene = game.instance?.scene.getScene('WorldScene') as Phaser.Scene & {
      setInputEnabled?: (enabled: boolean) => void
    }
    scene?.setInputEnabled?.(!options?.chatFocused)
  }, [options?.chatFocused])

  return gameRef
}
