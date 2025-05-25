'use client'

import { Conversation, User } from '@/types'
import { ConversationItem } from './conversation-item'
import { ConversationSocketUpdater } from './conversation-socket-updater'

interface ClientListConversationsProps {
  conversations: Conversation[]
  currentUser: User
}

export function ClientListConversations({ conversations, currentUser }: ClientListConversationsProps) {
  return (
    <>
      {/* Socket updater component to join all conversation rooms */}
      <ConversationSocketUpdater conversations={conversations} />
      
      {/* Render conversation items */}
      <div className='divide-y'>
        {conversations.map(conversation => (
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
