'use client'

import { useState, useEffect } from 'react'
import { useSocket } from './use-socket'
import { Conversation } from '@/types'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export function useConversationListUpdate(initialConversations: Conversation[]) {
  const { socket, isConnected } = useSocket()
  const [conversations, setConversations] = useState<Conversation[]>(initialConversations)
  const router = useRouter()

  useEffect(() => {
    setConversations(initialConversations)
  }, [initialConversations])

  useEffect(() => {
    if (!socket || !isConnected) return

    console.log('Setting up conversation list update listeners')

    // Handle user removed from a conversation
    const handleRemovedFromConversation = (data: { conversationId: number; removedBy: number }) => {
      console.log('You were removed from conversation:', data.conversationId)
      toast.info('You were removed from a conversation')
      
      // Remove the conversation from the list
      setConversations(prevConversations => 
        prevConversations.filter(conv => conv.id !== data.conversationId)
      )
      
      // Refresh server data
      router.refresh()
    }

    // Handle when any user is removed from conversation
    const handleUserRemovedFromConversation = (data: { 
      conversationId: number; 
      removedUserId: number;
      removedBy: number;
      conversation: Conversation;
      systemMessage: any;
    }) => {
      console.log('User was removed from conversation:', data)
      
      // Update the conversation with new participant list
      setConversations(prevConversations => 
        prevConversations.map(conv => 
          conv.id === data.conversationId ? data.conversation : conv
        )
      )
    }    // Handle user added to a conversation
    const handleAddedToConversation = (data: { 
      conversationId: number; 
      addedBy: number;
      conversation: Conversation 
    }) => {
      console.log('You were added to conversation:', data.conversation)
      toast.success('You were added to a conversation')
      
      // Add the conversation to the list if it's not already there
      setConversations(prevConversations => {
        const exists = prevConversations.some(conv => conv.id === data.conversation.id)
        if (exists) return prevConversations
        return [data.conversation, ...prevConversations]
      })
      
      // Refresh server data
      router.refresh()
    }
    
    // Handle when any user is added to a conversation
    const handleUserAddedToConversation = (data: {
      conversationId: number;
      addedUserId: number;
      addedBy: number;
      conversation: Conversation;
      systemMessage: any;
    }) => {
      console.log('User was added to conversation:', data)
      
      // Update the conversation with new participant list
      setConversations(prevConversations => 
        prevConversations.map(conv => 
          conv.id === data.conversationId ? data.conversation : conv
        )
      )
    }

    socket.on('conversation:removed:from', handleRemovedFromConversation)
    socket.on('conversation:user:removed', handleUserRemovedFromConversation)
    socket.on('conversation:added:to', handleAddedToConversation)
    socket.on('conversation:user:added', handleUserAddedToConversation)
    
    return () => {
      socket.off('conversation:removed:from', handleRemovedFromConversation)
      socket.off('conversation:user:removed', handleUserRemovedFromConversation)
      socket.off('conversation:added:to', handleAddedToConversation)
      socket.off('conversation:user:added', handleUserAddedToConversation)
    }
  }, [socket, isConnected, router])

  return { conversations }
}
