'use client'

import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogTrigger } from '@/components/ui/dialog'
import { Video } from 'lucide-react'
import { Conversation } from '@/types'
import { ConversationDetailsDialog } from './conversation-details-dialog'
import { useEffect, useState } from 'react'
import { getMyInfo } from '@/actions/user/user'
import { AddFriendToGroupDialog } from './add-friend-to-group-dialog'
import { useConversationUpdate } from '@/hooks/use-conversation-update'

interface ChatPanelHeaderProps {
  conversation: Conversation
  otherParticipant?: any // Using any temporarily to handle ConversationParticipant
}

export function ChatPanelHeader({ conversation, otherParticipant }: ChatPanelHeaderProps) {
  const [currentUserId, setCurrentUserId] = useState<number>(0)
  const { updatedConversation } = useConversationUpdate(conversation)
  
  useEffect(() => {
    // Get current user ID
    const getCurrentUser = async () => {
      const { data } = await getMyInfo()
      if (data?.id) {
        setCurrentUserId(data.id)
      }
    }
    
    getCurrentUser()
  }, [])
    // Use updatedConversation for real-time updates
  const currentConversation = updatedConversation || conversation
  
  // Log for debugging purposes
  useEffect(() => {
    if (updatedConversation) {
      console.log('ChatPanelHeader received updated conversation:', updatedConversation);
    }
  }, [updatedConversation])
  
  const displayName = currentConversation?.isGroup
    ? currentConversation.name
    : otherParticipant?.user?.name || currentConversation.name || 'Conversation'

  const displayAvatar = currentConversation?.isGroup
    ? currentConversation.avatar || '/profile-default.svg'
    : otherParticipant?.user?.avatar || currentConversation.avatar || '/profile-default.svg'

  return (
    <div className='flex items-center justify-between border-b border-gray-200 p-4 shrink-0'>
      <div className='flex items-center gap-3'>
          {currentConversation.isGroup ? (
          <Dialog>
          <DialogTrigger asChild>
            <Avatar className="cursor-pointer hover:opacity-80 transition-opacity">
              <AvatarImage src={displayAvatar} alt='Conversation Avatar' />
            </Avatar>
          </DialogTrigger>
          <ConversationDetailsDialog conversation={currentConversation} currentUserId={currentUserId} />
        </Dialog>
        ) : (
          <Avatar className="cursor-pointer hover:opacity-80 transition-opacity">
            <AvatarImage src={displayAvatar} alt='User Avatar' />
          </Avatar>
        )}
        <div>
          <p className='font-medium'>{displayName}</p>
        </div>
      </div>
      <div className='flex items-center gap-2'>
        {currentConversation.isGroup && (
          <AddFriendToGroupDialog conversationId={currentConversation.id} />
        )}
        <Button variant='ghost' size='icon' className='text-purple-600'>
          <Video size={20} />
        </Button>
      </div>
    </div>
  )
}
