'use client'

import { useCallback } from 'react'
import { useSocket } from './use-socket'
import { ReactionType } from '@/types/message'

export function useMessageReactions() {
  const { socket, isConnected } = useSocket()

  /**
   * Toggle a reaction on a message via socket
   * This now handles multiple reactions per user - adding or removing individual reactions
   * without affecting other reaction types the user has added
   * 
   * @param messageId Message ID to react to
   * @param conversationId Conversation ID where the message is
   * @param type Reaction type (LIKE, LOVE, etc)
   */
  const toggleReaction = useCallback(
    (messageId: number, conversationId: number, type: ReactionType) => {
      if (!socket || !isConnected) {
        console.warn('Socket not connected, cannot send reaction')
        return
      }

      socket.emit('message:reaction', { messageId, conversationId, type })
    },
    [socket, isConnected]
  )

  return { toggleReaction }
}
