'use client'

import { Conversation, User } from '@/types'
import { ConversationItem } from './conversation-item'
import { ConversationSocketUpdater } from './conversation-socket-updater'
import { useConversationListUpdate } from '@/hooks/use-conversation-list-update'
import { useEffect } from 'react'

interface ClientListConversationsProps {
  conversations: Conversation[]
  currentUser: User
}

export function ClientListConversations({ conversations, currentUser }: ClientListConversationsProps) {
  // Use the hook for real-time conversation list updates
  const { conversations: updatedConversations } = useConversationListUpdate(conversations)
  
  // For debugging purposes
  useEffect(() => {
    if (updatedConversations.length !== conversations.length) {
      console.log('Conversation list updated in real time:', { 
        before: conversations.length, 
        after: updatedConversations.length,
        removedIds: conversations
          .filter(conv => !updatedConversations.some(uConv => uConv.id === conv.id))
          .map(conv => conv.id),
        addedIds: updatedConversations
          .filter(uConv => !conversations.some(conv => conv.id === uConv.id))
          .map(uConv => uConv.id)
      })
    }
  }, [updatedConversations, conversations])
  
  return (
    <>
      {/* Socket updater component to join all conversation rooms */}
      <ConversationSocketUpdater conversations={updatedConversations} />
      
      {/* Render conversation items using the real-time updated list */}
      <div className='divide-y'>
        {updatedConversations.map(conversation => (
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
