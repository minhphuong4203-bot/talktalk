'use client'

import { useState, useEffect } from 'react'
import { useSocket } from './use-socket'
import { Conversation } from '@/types'
import { Socket } from 'socket.io-client'

interface UpdatedConversationInfo {
  conversationId: number
  name?: string
  avatar?: string
}

export function useConversationUpdate(conversation: Conversation | null) {
  const { socket, isConnected } = useSocket()
  const [updatedConversation, setUpdatedConversation] = useState<Conversation | null>(conversation)

  useEffect(() => {
    setUpdatedConversation(conversation)
  }, [conversation])
  useEffect(() => {
    if (!socket || !conversation) return    
    
    console.log(`Setting up conversation:info:update listener for conversation ID: ${conversation.id}`);

    // Set up event listener for conversation updates
    const handleConversationUpdate = (data: UpdatedConversationInfo) => {
      console.log('Received conversation:info:update', data);
      
      if (data.conversationId === conversation.id) {
        console.log('Updating conversation data for', conversation.id);
        setUpdatedConversation(prev => {
          if (!prev) return conversation;
          
          const updated = {
            ...prev,
            ...(data.name !== undefined && { name: data.name }),
            ...(data.avatar !== undefined && { avatar: data.avatar })
          };
          
          console.log('Updated conversation:', updated);
          return updated;
        });
      }
    };

    // Listen for conversation detail updates
    socket.on('conversation:info:update', handleConversationUpdate);

    return () => {
      socket.off('conversation:info:update', handleConversationUpdate);
    };
  }, [socket, conversation]); // Removed isConnected dependency to avoid unnecessary re-registrations

  return { updatedConversation };
}
