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

  const otherParticipant =
    conversation.participants.find(participant => participant.id !== currentUser.id) ||
    conversation.participants[0]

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
              src={otherParticipant?.avatar || './profile-default.svg'}
              alt={`${otherParticipant.name}'s Avatar`}
            />
          </Avatar>
          <div className='flex-1'>
            <div className='flex justify-between items-center'>
              <div className='font-medium'>{otherParticipant.name}</div>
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
