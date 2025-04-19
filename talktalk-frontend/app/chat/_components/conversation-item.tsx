'use client'

import Link from 'next/link'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { formatDistanceToNow } from 'date-fns'
import { Conversation, User } from '@/types'
import { useParams } from 'next/navigation'
import { cn } from '@/lib/utils'

type ConversationItemProps = {
  conversation: Conversation
  currentUser: User
}

export function ConversationItem({ conversation, currentUser }: ConversationItemProps) {
  const params = useParams()
  const isSelected = params.conversationId === conversation.id.toString()

  // Handle display info differently based on whether it's a group chat or not
  let displayName = conversation.name || 'Conversation'
  let displayAvatar = conversation.avatar || './profile-default.svg'
  
  // For non-group chats, get the other participant's info
  if (!conversation.isGroup) {
    const otherParticipant = conversation.participants.find(
      participant => participant.userId !== currentUser.id
    )?.user
    
    if (otherParticipant) {
      displayName = otherParticipant.name
      displayAvatar = otherParticipant.avatar || './profile-default.svg'
    }
  }

  return (
    <Link href={`/chat/${conversation.id}`}>
      <div
        className={cn(
          'p-4 hover:bg-gray-100 cursor-pointer',
          isSelected && 'bg-gray-100 dark:bg-gray-800'
        )}
      >
        <div className='flex items-center gap-3'>
          <Avatar>
            <AvatarImage
              src={displayAvatar}
              alt={`${displayName}'s Avatar`}
            />
          </Avatar>
          <div className='flex-1'>
            <div className='flex justify-between items-center'>
              <div className='font-medium'>{displayName}</div>
              {conversation.lastMessage?.createdAt && (
                <div className='text-xs text-gray-500'>
                  {formatDistanceToNow(new Date(conversation.lastMessage.createdAt), {
                    addSuffix: true,
                  })}
                </div>
              )}
            </div>
            <p className='text-sm text-gray-500 truncate'>
              {conversation?.lastMessage?.content || 'No messages yet'}
            </p>
          </div>
        </div>
      </div>
    </Link>
  )
}
