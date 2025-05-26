'use client'

import { useSocket } from '@/hooks/use-socket'
import { Conversation } from '@/types'
import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'

interface ConversationSocketUpdaterProps {
  conversations: Conversation[]
}

export function ConversationSocketUpdater({ conversations }: ConversationSocketUpdaterProps) {
  const { socket, isConnected } = useSocket()
  const router = useRouter()
  const previousConversationsRef = useRef<number[]>([])

  // Join all conversation rooms on mount or when the list changes
  useEffect(() => {
    if (!socket || !isConnected || !conversations.length) return

    const currentIds = conversations.map(conv => conv.id)
    const previousIds = previousConversationsRef.current
    
    // Find conversations to join (new ones)
    const conversationsToJoin = conversations.filter(
      conv => !previousIds.includes(conv.id)
    )
    
    // Join new conversation rooms
    conversationsToJoin.forEach(conversation => {
      console.log(`Joining room for conversation: ${conversation.id}`)
      socket.emit('conversation:join', { conversationId: conversation.id })
    })
    
    // Update the ref for the next comparison
    previousConversationsRef.current = currentIds
    
    return () => {
      // Leave conversation rooms on unmount or when removed from the list
      conversations.forEach(conversation => {
        socket.emit('conversation:leave', { conversationId: conversation.id })
      })
    }
  }, [socket, isConnected, conversations])

  // Listen for global events that affect the conversation list
  useEffect(() => {
    if (!socket || !isConnected) return
    
    // We're already handling these events in the useConversationListUpdate hook,
    // but we'll register some listeners here for additional system handling
    
    const handleSystemEvent = () => {
      // Force a refresh of the server components when a significant event happens
      // that affects the conversation list to ensure data consistency
      router.refresh()
    }
    
    socket.on('conversation:user:added', handleSystemEvent)
    socket.on('conversation:user:removed', handleSystemEvent)
    
    return () => {
      socket.off('conversation:user:added', handleSystemEvent)
      socket.off('conversation:user:removed', handleSystemEvent)
    }
  }, [socket, isConnected, router])

  // This component doesn't render anything, it just handles socket connections
  return null
}
