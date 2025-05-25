'use client'

import { useSocket } from '@/hooks/use-socket'
import { Conversation } from '@/types'
import { useEffect } from 'react'

interface ConversationSocketUpdaterProps {
  conversations: Conversation[]
}

export function ConversationSocketUpdater({ conversations }: ConversationSocketUpdaterProps) {
  const { socket, isConnected } = useSocket()

  // Join all conversation rooms on mount
  useEffect(() => {
    if (!socket || !isConnected || !conversations.length) return

    // Join all conversation rooms to receive updates
    conversations.forEach(conversation => {
      console.log(`Joining room for conversation: ${conversation.id}`)
      socket.emit('conversation:join', { conversationId: conversation.id })
    })

    return () => {
      // Leave conversation rooms on unmount
      conversations.forEach(conversation => {
        socket.emit('conversation:leave', { conversationId: conversation.id })
      })
    }
  }, [socket, isConnected, conversations])

  // This component doesn't render anything, it just handles socket connections
  return null
}
