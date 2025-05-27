'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSocket } from './use-socket'
import { Conversation } from '@/types'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export function useConversationListUpdate(initialConversations: Conversation[]) {
  const [conversations, setConversations] = useState<Conversation[]>(initialConversations)
  const { socket, isConnected } = useSocket()
  const router = useRouter()

  // Memoize the join conversation function
  const joinConversation = useCallback((conversationId: number) => {
    if (!socket || !isConnected) return
    console.log(`Joining conversation room: ${conversationId}`)
    socket.emit('conversation:join', { conversationId })
  }, [socket, isConnected])

  // Update conversations and preserve real-time updates
  useEffect(() => {
    setConversations(prev => {
      const merged = [...initialConversations]
      prev.forEach(realtimeConv => {
        if (!merged.some(conv => conv.id === realtimeConv.id)) {
          merged.unshift(realtimeConv)
        }
      })
      return merged
    })
  }, [initialConversations])

  // Join conversation rooms after connection
  useEffect(() => {
    if (!socket || !isConnected) return
    
    conversations.forEach(conversation => {
      joinConversation(conversation.id)
    })
  }, [isConnected, joinConversation, conversations])

  // Handle socket events
  useEffect(() => {
    if (!socket || !isConnected) return

    const handlers = {
      addedToConversation: (data: { conversationId: number; conversation: Conversation }) => {
        console.log('Added to new conversation:', data)
        joinConversation(data.conversationId)
        
        setConversations(prev => {
          if (prev.some(conv => conv.id === data.conversation.id)) {
            return prev.map(conv => 
              conv.id === data.conversation.id ? data.conversation : conv
            )
          }
          return [data.conversation, ...prev]
        })
        
        toast.success('Added to new conversation')
        router.refresh()
      },

      removedFromConversation: (data: { conversationId: number }) => {
        console.log('Removed from conversation:', data)
        setConversations(prev => prev.filter(conv => conv.id !== data.conversationId))
        router.refresh()
      },

      userAddedToConversation: (data: { 
        conversationId: number
        addedUserId: number
        conversation: Conversation
      }) => {
        console.log('User added to conversation:', data)
        setConversations(prev => {
          const exists = prev.some(conv => conv.id === data.conversationId)
          if (exists) {
            return prev.map(conv => conv.id === data.conversationId ? data.conversation : conv)
          }
          // If not exists, add to top (like addedToConversation)
          return [data.conversation, ...prev]
        })
        router.refresh()
      },

      userRemovedFromConversation: (data: { 
        conversationId: number
        removedUserId: number
        conversation: Conversation
      }) => {
        console.log('User removed from conversation:', data)
        setConversations(prev => 
          prev.map(conv => conv.id === data.conversationId ? data.conversation : conv)
        )
        router.refresh()
      }
    }

    socket.on('conversation:removed:from', handlers.removedFromConversation)
    socket.on('conversation:user:removed', handlers.userRemovedFromConversation)
    socket.on('conversation:added:to', handlers.addedToConversation)
    socket.on('conversation:user:added', handlers.userAddedToConversation)
    // socket.on('conversation:add:user:success', handlers.handleUserAddedSuccess)


    return () => {
      socket.off('conversation:removed:from', handlers.removedFromConversation)
      socket.off('conversation:user:removed', handlers.userRemovedFromConversation)
      socket.off('conversation:added:to', handlers.addedToConversation)
      socket.off('conversation:user:added', handlers.userAddedToConversation)
    }
  }, [socket, isConnected, router, joinConversation])

  return { conversations }
}
