'use client'

import { Conversation, User } from '@/types'
import { ConversationItem } from './conversation-item'
import { ConversationSocketUpdater } from './conversation-socket-updater'
import { useConversationListUpdate } from '@/hooks/use-conversation-list-update'
import { useUserInfoUpdates } from '@/hooks/use-user-info-updates'
import { useEffect, useState } from 'react'

interface ClientListConversationsProps {
  conversations: Conversation[]
  currentUser: User
}

export function ClientListConversations({ conversations, currentUser }: ClientListConversationsProps) {
  // Use the hook for real-time conversation list updates
  const { conversations: updatedConversations } = useConversationListUpdate(conversations)
  
  // State to track updated conversations with user info changes
  const [conversationsWithUserUpdates, setConversationsWithUserUpdates] = useState(updatedConversations)
    // Handle user info updates to update participant information in conversations
  useUserInfoUpdates({
    onUserInfoUpdated: (userInfo) => {
      setConversationsWithUserUpdates(prevConversations => 
        prevConversations.map(conversation => ({
          ...conversation,
          participants: conversation.participants.map(participant => 
            participant.userId === userInfo.userId 
              ? {
                  ...participant,
                  user: {
                    ...participant.user,
                    name: userInfo.name,
                    ...(userInfo.bio !== undefined && { bio: userInfo.bio }),
                    ...(userInfo.avatar && { avatar: userInfo.avatar }),
                  }
                } as typeof participant
              : participant
          )
        })) as Conversation[]
      )
    }
  })
  
  // Update state when conversations change from socket updates
  useEffect(() => {
    setConversationsWithUserUpdates(updatedConversations)
  }, [updatedConversations])
  
  // For debugging purposes
  useEffect(() => {
    if (conversationsWithUserUpdates.length !== conversations.length) {
      console.log('Conversation list updated in real time:', { 
        before: conversations.length, 
        after: conversationsWithUserUpdates.length,
        removedIds: conversations
          .filter(conv => !conversationsWithUserUpdates.some(uConv => uConv.id === conv.id))
          .map(conv => conv.id),
        addedIds: conversationsWithUserUpdates
          .filter(uConv => !conversations.some(conv => conv.id === uConv.id))
          .map(uConv => uConv.id)
      })
    }
  }, [conversationsWithUserUpdates, conversations])
  
  return (
    <>
      {/* Socket updater component to join all conversation rooms */}
      <ConversationSocketUpdater conversations={conversationsWithUserUpdates} />
      
      {/* Render conversation items using the real-time updated list */}
      <div className='divide-y'>
        {conversationsWithUserUpdates.map(conversation => (
          <ConversationItem
            key={conversation.id}
            conversation={conversation}
            currentUser={currentUser}
          />
        ))}
      </div>
    </>
  )
}
