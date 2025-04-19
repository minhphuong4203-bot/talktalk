'use client'

import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Video } from 'lucide-react'
import { Conversation } from '@/types'

interface ChatPanelHeaderProps {
  conversation: Conversation
  otherParticipant?: any // Using any temporarily to handle ConversationParticipant
}

export function ChatPanelHeader({ conversation, otherParticipant }: ChatPanelHeaderProps) {
  const displayName = conversation?.isGroup
    ? conversation.name
    : otherParticipant?.user?.name || conversation.name || 'Conversation'

  const displayAvatar = conversation?.isGroup
    ? conversation.avatar || '/profile-default.svg'
    : otherParticipant?.user?.avatar || conversation.avatar || '/profile-default.svg'

  return (
    <div className='flex items-center justify-between border-b border-gray-200 p-4 shrink-0'>
      <div className='flex items-center gap-3'>
        <Avatar>
          <AvatarImage src={displayAvatar} alt='Conversation Avatar' />
        </Avatar>
        <div>
          <p className='font-medium'>{displayName}</p>
        </div>
      </div>
      <div className='flex items-center gap-2'>
        <Button variant='ghost' size='icon' className='text-purple-600'>
          <Video size={20} />
        </Button>
      </div>
    </div>
  )
}
