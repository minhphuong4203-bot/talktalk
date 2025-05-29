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
  
  // Ensure we rejoin the conversation room when connection changes or conversation changes
  useEffect(() => {
    if (socket && isConnected && conversation) {
      console.log(`Joining conversation room: ${conversation.id}`);
      socket.emit('conversation:join', { conversationId: conversation.id });
    }
  }, [socket, isConnected, conversation && conversation.id])
  useEffect(() => {
    if (!socket || !conversation || !isConnected) return

    console.log(`Setting up conversation listeners for conversation ID: ${conversation.id}`)
    
    // Join the conversation room to ensure we get all updates
    socket.emit('conversation:join', { conversationId: conversation.id });    // Set up event listener for conversation updates
    const handleConversationUpdate = (data: UpdatedConversationInfo) => {
      console.log('[useConversationUpdate] Received conversation:info:update', data)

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
    }    // Handle user removed from conversation
    
    
    const handleUserRemovedFromConversation = (data: {
      conversationId: number
      removedUserId: number
      removedBy: number
      conversation: Conversation
    }) => {
      console.log('[useConversationUpdate] Received conversation:user:removed', data)

      if (data.conversationId === conversation.id && data.conversation) {
        console.log('Updating participants list after user removal:', data.conversation)
        // Force complete replacement of conversation object to ensure UI updates
        setUpdatedConversation({...data.conversation})
      }
    }
    
    // Handle user added to conversation
    const handleUserAddedToConversation = (data: {
      conversationId: number
      addedUserId: number
      addedBy: number
      conversation: Conversation
    }) => {
      console.log('[useConversationUpdate] Received conversation:user:added', data)
        if (data.conversationId === conversation.id && data.conversation) {
        console.log('Updating participants list after user addition')
        // Force complete replacement of conversation object to ensure UI updates
        setUpdatedConversation({...data.conversation})
      }
    }    // Handle user role change in conversation
    const handleUserRoleChanged = (data: {
      conversationId: number
      targetUserId: number
      changedBy: number
      newRole: string
      conversation?: Conversation
    }) => {
      console.log('[useConversationUpdate] Received conversation:role:changed', data)
      
      if (data.conversationId === conversation.id) {
        console.log('Updating participants after role change')
        
        // Get the current user's ID from local storage to detect self-updates
        const currentUserId = typeof window !== 'undefined' ? 
          parseInt(localStorage.getItem('userId') || '0', 10) : 0;
        
        // Log if this is a role change for the current user
        const isSelfRoleChange = data.targetUserId === currentUserId;
        if (isSelfRoleChange) {
          console.log(`This is a role update for the current user! Changed to: ${data.newRole}`);
        }
        
        if (data.conversation) {
          // If we have the full updated conversation, use it
          setUpdatedConversation(data.conversation)
          console.log('Updated conversation with full data received from server');
        } else {
          // Otherwise update just the specific user's role
          setUpdatedConversation(prev => {
            if (!prev) return conversation
            
            // Create a deep copy of the previous state
            const updatedConversation = {
              ...prev,
              participants: prev.participants.map(participant => {
                if (participant.userId === data.targetUserId) {
                  // Log the role change
                  console.log(`Changing role for user ${participant.userId} from ${participant.role} to ${data.newRole}`);
                  
                  // Create a new participant object with the updated role
                  return {
                    ...participant,
                    role: data.newRole as 'OWNER' | 'ADMIN' | 'MEMBER' // Explicitly cast to the expected role type
                  }
                }
                return participant
              })
            }
            
            // Return the updated conversation (which is of type Conversation | null)
            return updatedConversation
          })
        }
      }
    }

    // Listen for conversation detail updates
    socket.on('conversation:info:update', handleConversationUpdate)
    socket.on('conversation:user:removed', handleUserRemovedFromConversation)
    socket.on('conversation:user:added', handleUserAddedToConversation)
    socket.on('conversation:role:changed', handleUserRoleChanged)
    
    // Handle conversation deletion event
    const handleConversationDeleted = (data: { conversationId: number; deletedBy: number }) => {
      if (conversation && data.conversationId === conversation.id) {
        console.log(`Conversation ${data.conversationId} was deleted by user ${data.deletedBy}`)
        // We don't need to update the conversation here because the conversation-list-update hook
        // will handle redirecting the user back to /chat
      }
    }
    socket.on('conversation:deleted', handleConversationDeleted)

    return () => {
      socket.off('conversation:info:update', handleConversationUpdate)
      socket.off('conversation:user:removed', handleUserRemovedFromConversation)
      socket.off('conversation:user:added', handleUserAddedToConversation)
      socket.off('conversation:role:changed', handleUserRoleChanged)
      socket.off('conversation:deleted', handleConversationDeleted)
    }
  }, [socket, conversation, isConnected]) // Added isConnected dependency to handle socket reconnections

  return { updatedConversation }
}
