'use client'

import { useEffect } from 'react'
import { Socket } from 'socket.io-client'

interface UseMessageReadStatusProps {
  socket?: Socket | null
  isConnected: boolean
  conversationId?: number
}

/**
 * Hook for handling message read status operations
 */
export function useMessageReadStatus({
  socket,
  isConnected,
  conversationId,
}: UseMessageReadStatusProps) {
  /**
   * Mark messages in a conversation as read
   */
  const markMessagesAsRead = (targetConversationId?: number) => {
    const convoId = targetConversationId || conversationId
    if (!socket?.connected || !isConnected || !convoId) return
    
    socket.emit('read_messages', { conversationId: convoId })
  }

  // Auto-mark messages as read when entering a conversation
  useEffect(() => {
    if (conversationId && isConnected && socket?.connected) {
      markMessagesAsRead()
    }
  }, [conversationId, isConnected, socket?.connected])

  return { markMessagesAsRead }
}