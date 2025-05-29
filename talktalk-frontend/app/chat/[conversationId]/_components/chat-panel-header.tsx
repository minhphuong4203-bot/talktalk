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
import { useConversationUpdate } from '@/hooks/use-conversation-update'
import { useUserInfoUpdates } from '@/hooks/use-user-info-updates'

interface ChatPanelHeaderProps {
  conversation: Conversation
  otherParticipant?: any // Using any temporarily to handle ConversationParticipant
  onScrollToMessage?: (messageId: number) => void
  isSearchVisible?: boolean
  onToggleSearch?: () => void
}

export function ChatPanelHeader({
  conversation,
  otherParticipant,
  onScrollToMessage,
  isSearchVisible,
  onToggleSearch,
}: ChatPanelHeaderProps) {  
  const [currentUserId, setCurrentUserId] = useState<number>(0)
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [updatedOtherParticipant, setUpdatedOtherParticipant] = useState(otherParticipant)
  const { updatedConversation } = useConversationUpdate(conversation)  // Listen for user info updates
  useUserInfoUpdates({
    onUserInfoUpdated: (userInfo) => {
      // Update other participant if they are the one who changed their info
      if (updatedOtherParticipant?.userId === userInfo.userId) {
        setUpdatedOtherParticipant((prev: any) => ({
          ...prev,
          user: {
            ...prev?.user,
            name: userInfo.name,
            bio: userInfo.bio,
            avatar: userInfo.avatar,
          }
        }))
      }
    }
  })

  useEffect(() => {
    setUpdatedOtherParticipant(otherParticipant)
  }, [otherParticipant])

  useEffect(() => {
    // Get current user ID and info
    const fetchCurrentUser = async () => {
      const { data } = await getMyInfo()
      if (data?.id) {
        setCurrentUserId(data.id)
        setCurrentUser(data)
      }
    }

    fetchCurrentUser()
  }, [])
  
  // Use updatedConversation for real-time updates
  const currentConversation = updatedConversation || conversation

  // Handle case when conversation becomes unavailable
  useEffect(() => {
    if (!updatedConversation && !conversation) {
      console.log('ChatPanelHeader: Conversation has become unavailable');
      // Will be handled by ChatPanel component with redirect
    }
  }, [updatedConversation, conversation])
  
  // Log for debugging purposes
  useEffect(() => {
    if (updatedConversation) {
      console.log('ChatPanelHeader received updated conversation:', updatedConversation)
    }
  }, [updatedConversation])

  // If conversation was deleted/removed, handle gracefully
  if (!currentConversation) {
    return (
      <div className='flex items-center justify-between border-b border-gray-200 p-4 shrink-0'>
        <div className='flex items-center gap-3'>
          <Avatar className='cursor-pointer hover:opacity-80 transition-opacity'>
            <AvatarImage src="/profile-default.svg" alt="Conversation" />
          </Avatar>
          <div>
            <p className='font-medium'>Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  const displayName = currentConversation?.isGroup
    ? currentConversation.name
    : updatedOtherParticipant?.user?.name || currentConversation.name || 'Conversation'

  const displayAvatar = currentConversation?.isGroup
    ? currentConversation.avatar || '/profile-default.svg'
    : updatedOtherParticipant?.user?.avatar || currentConversation.avatar || '/profile-default.svg'

  return (
    <div className='flex items-center justify-between border-b border-gray-200 p-4 shrink-0'>
      <div className='flex items-center gap-3'>
        {currentConversation.isGroup ? (
          <Dialog>
            <DialogTrigger asChild>
              <Avatar className='cursor-pointer hover:opacity-80 transition-opacity'>
                <AvatarImage src={displayAvatar} alt='Conversation Avatar' />
              </Avatar>
            </DialogTrigger>
            <ConversationDetailsDialog
              conversation={currentConversation}
              currentUserId={currentUserId}
            />
          </Dialog>
        ) : (
          <Avatar className='cursor-pointer hover:opacity-80 transition-opacity'>
            <AvatarImage src={displayAvatar} alt='User Avatar' />
          </Avatar>
        )}
        <div>
          <p className='font-medium'>{displayName}</p>
        </div>
      </div>      
      
      <div className='flex items-center gap-2'>
        <Button
          variant={isSearchVisible ? 'default' : 'ghost'}
          size='icon'
          className={isSearchVisible ? 'text-white' : 'text-purple-600'}
          onClick={onToggleSearch}
          title='Search messages'
        >
          <Search size={20} />
        </Button>
        {currentConversation?.id && (
          <PinnedMessagesDialog conversationId={currentConversation.id} />
        )}
        {currentConversation?.isGroup && currentConversation?.id && (
          <AddFriendToGroupDialog 
            conversationId={currentConversation.id}
            conversation={currentConversation}
          />
        )}
        <Button variant='ghost' size='icon' className='text-purple-600'>
          <Video size={20} />
        </Button>
      </div>
    </div>
  )
}
