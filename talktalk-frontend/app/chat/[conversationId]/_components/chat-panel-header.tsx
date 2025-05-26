'use client'

import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogTrigger } from '@/components/ui/dialog'
import { Video, Search } from 'lucide-react'
import { Conversation } from '@/types'
import { ConversationDetailsDialog } from './conversation-details-dialog'
import { useEffect, useState } from 'react'
import { getMyInfo } from '@/actions/user/user'
import { AddFriendToGroupDialog } from './add-friend-to-group-dialog'
import { PinnedMessagesDialog } from './pinned-messages-dialog'

interface ChatPanelHeaderProps {
  conversation: Conversation
  otherParticipant?: any // Using any temporarily to handle ConversationParticipant
  onScrollToMessage?: (messageId: number) => void
  isSearchVisible?: boolean
  onToggleSearch?: () => void
}

export function ChatPanelHeader({ conversation, otherParticipant, onScrollToMessage, isSearchVisible, onToggleSearch }: ChatPanelHeaderProps) {
  const [currentUserId, setCurrentUserId] = useState<number>(0)
  const [currentUser, setCurrentUser] = useState<any>(null)
  
  useEffect(() => {
    // Get current user ID and info
    const getCurrentUser = async () => {
      const { data } = await getMyInfo()
      if (data?.id) {
        setCurrentUserId(data.id)
        setCurrentUser(data)
      }
    }
    
    getCurrentUser()
  }, [])
  
  const displayName = conversation?.isGroup
    ? conversation.name
    : otherParticipant?.user?.name || conversation.name || 'Conversation'

  const displayAvatar = conversation?.isGroup
    ? conversation.avatar || '/profile-default.svg'
    : otherParticipant?.user?.avatar || conversation.avatar || '/profile-default.svg'

  return (
    <div className='flex items-center justify-between border-b border-gray-200 p-4 shrink-0'>
      <div className='flex items-center gap-3'>
        
        {conversation.isGroup ? (
          <Dialog>
          <DialogTrigger asChild>
            <Avatar className="cursor-pointer hover:opacity-80 transition-opacity">
              <AvatarImage src={displayAvatar} alt='Conversation Avatar' />
            </Avatar>
          </DialogTrigger>
          <ConversationDetailsDialog conversation={conversation} currentUserId={currentUserId} />
        </Dialog>
        ) : (
          <Avatar className="cursor-pointer hover:opacity-80 transition-opacity">
            <AvatarImage src={displayAvatar} alt='User Avatar' />
          </Avatar>
        )}
        <div>
          <p className='font-medium'>{displayName}</p>
        </div>
      </div>      <div className='flex items-center gap-2'>
        <Button 
          variant={isSearchVisible ? 'default' : 'ghost'} 
          size='icon' 
          className={isSearchVisible ? 'text-white' : 'text-purple-600'}
          onClick={onToggleSearch}
          title="Search messages"
        >
          <Search size={20} />
        </Button>
        <PinnedMessagesDialog conversationId={conversation.id} />
        {conversation.isGroup && (
          <AddFriendToGroupDialog conversationId={conversation.id} />
        )}
        <Button variant='ghost' size='icon' className='text-purple-600'>
          <Video size={20} />
        </Button>
      </div>
    </div>
  )
}
