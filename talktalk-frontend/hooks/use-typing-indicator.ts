'use client'

import { useRef, useCallback } from 'react'
import { Socket } from 'socket.io-client'

interface UseTypingIndicatorProps {
  socket?: Socket | null
  isConnected: boolean
  conversationId: number
}

/**
 * Hook for managing typing indicator functionality
 */
export function useTypingIndicator({
  socket,
  isConnected,
  conversationId,
}: UseTypingIndicatorProps) {
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  /**
   * Handles input change with automatic timeout for typing indicator
   */
  const handleInputChange = useCallback(() => {
    if (!socket || !isConnected || !conversationId) return
    
    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    // Send typing indicator (true)
    socket.emit('typing', {
      conversationId,
      isTyping: true,
    })

    // Automatically set typing status to false after delay
    typingTimeoutRef.current = setTimeout(() => {
      if (socket && socket.connected) {
        socket.emit('typing', {
          conversationId,
          isTyping: false,
        })
      }
    }, 2000)
  }, [socket, isConnected, conversationId])

  /**
   * Cleans up any active typing indicator
   */
  const cleanupTypingIndicator = useCallback(() => {
    if (!socket || !isConnected) return
    
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
      
      // Send typing indicator (false)
      if (socket.connected && conversationId) {
        socket.emit('typing', {
          conversationId,
          isTyping: false,
        })
      }
    }
  }, [socket, isConnected, conversationId])

  return {
    handleInputChange,
    cleanupTypingIndicator
  }
}