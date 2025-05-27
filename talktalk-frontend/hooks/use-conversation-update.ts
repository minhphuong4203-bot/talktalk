'use client'

import { useState, useEffect } from 'react'
import { useSocket } from './use-socket'
import { Conversation } from '@/types'
import { Socket } from 'socket.io-client'

interface UpdatedConversationInfo {
  conversationId: number
  name?: string
  avatar?: string
  conversation?: Conversation
}

export function useConversationUpdate(conversation: Conversation | null) {
  const { socket, isConnected } = useSocket()
  const [updatedConversation, setUpdatedConversation] = useState<Conversation | null>(conversation)

  useEffect(() => {
    setUpdatedConversation(conversation)
  }, [conversation])  
  useEffect(() => {
    if (!socket || !conversation) return

    console.log(`Setting up conversation listeners for conversation ID: ${conversation.id}`)

    // Set up event listener for conversation updates
    const handleConversationUpdate = (data: UpdatedConversationInfo) => {
      console.log('Received conversation:info:update', data)

      if (data.conversationId === conversation.id) {
        console.log('Updating conversation data for', conversation.id)
        setUpdatedConversation(prev => {
          if (!prev) return conversation

          const updated = {
            ...prev,
            ...(data.name !== undefined && { name: data.name }),
            ...(data.avatar !== undefined && { avatar: data.avatar }),
          }

          console.log('Updated conversation:', updated)
          return updated
        })
      }
    }

    // Handle user removed from conversation
    const handleUserRemovedFromConversation = (data: {
      conversationId: number
      removedUserId: number
      removedBy: number
      conversation: Conversation
    }) => {
      console.log('Received conversation:user:removed', data)

      if (data.conversationId === conversation.id && data.conversation) {
        console.log('Updating participants list after user removal')
        const updatedConv = {
          ...data.conversation,
          participants: data.conversation.participants || []
        }
        setUpdatedConversation(updatedConv)
      }
    }
    
    // Handle user added to conversation
    const handleUserAddedToConversation = (data: {
      conversationId: number
      addedUserId: number
      addedBy: number
      conversation: Conversation
    }) => {
      console.log('Received conversation:user:added', data)
      
      if (data.conversationId === conversation.id && data.conversation) {
        console.log('Updating participants list after user addition')
        const updatedConv = {
          ...data.conversation,
          participants: data.conversation.participants || []
        }
        setUpdatedConversation(updatedConv)
      }
    }

    // Handle user added success
    const handleUserAddedSuccess = (data: {
      conversationId: number
      addedUserId: number
      conversation: Conversation
    }) => {
      console.log('Received conversation:add:user:success', data)
      
      if (data.conversationId === conversation.id && data.conversation) {
        console.log('Updating participants list after successful user addition')
        const updatedConv = {
          ...data.conversation,
          participants: data.conversation.participants || []
        }
        setUpdatedConversation(updatedConv)
      }
    }    // Listen for conversation detail updates
    socket.on('conversation:info:update', handleConversationUpdate)
    socket.on('conversation:user:removed', handleUserRemovedFromConversation)
    socket.on('conversation:user:added', handleUserAddedToConversation)
    socket.on('conversation:add:user:success', handleUserAddedSuccess)

    return () => {
      socket.off('conversation:info:update', handleConversationUpdate)
      socket.off('conversation:user:removed', handleUserRemovedFromConversation)
      socket.off('conversation:user:added', handleUserAddedToConversation)
      socket.off('conversation:add:user:success', handleUserAddedSuccess)
    }
  }, [socket, conversation]) // Removed isConnected dependency to avoid unnecessary re-registrations

  return { updatedConversation }
}
