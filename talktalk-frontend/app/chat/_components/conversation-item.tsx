'use client'

import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useConversationUpdate } from '@/hooks/use-conversation-update'
import { useDeleteConversation } from '@/hooks/use-delete-conversation'
import { cn } from '@/lib/utils'
import { Conversation, User } from '@/types'
import { formatDistanceToNow } from 'date-fns'
import { MoreVertical, Trash } from 'lucide-react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { toast } from 'sonner'

type ConversationItemProps = {
  conversation: Conversation
  currentUser: User
}

export function ConversationItem({ conversation, currentUser }: ConversationItemProps) {
  const params = useParams()
  const router = useRouter()
  const isSelected = params.conversationId === conversation.id.toString()
  
  // Use the conversation update hook to get real-time updates
  const { updatedConversation } = useConversationUpdate(conversation)
  // Use the delete conversation hook for WebSocket-based deletion
  const { deleteConversation, isDeleting } = useDeleteConversation()
  
  console.log(`ConversationItem for ${conversation.id} rendered, isDeleting: ${isDeleting}`)
  // Use updatedConversation for real-time updates
  const currentConversation = updatedConversation || conversation

  let displayName = currentConversation.name || 'Conversation'
  let displayAvatar = currentConversation.avatar || './profile-default.svg'

  if (!currentConversation.isGroup) {
    const otherParticipant = currentConversation.participants.find(
      participant => participant.userId !== currentUser.id
    )?.user

    if (otherParticipant) {
      displayName = otherParticipant.name
      displayAvatar = otherParticipant.avatar || './profile-default.svg'
    }
  }
    // Log for debugging purposes
  useEffect(() => {
    if (updatedConversation && updatedConversation.isGroup) {
      console.log('ConversationItem received updated conversation:', updatedConversation);
    }
  }, [updatedConversation])
  
  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (isDeleting) {
      toast.info('Deletion in progress...')
      return
    }

    if (confirm(`Are you sure you want to delete the conversation with ${displayName}?`)) {
      try {
        const success = await deleteConversation(currentConversation.id, displayName)
        
        // If currently viewing this conversation and deletion was successful, redirect to /chat
        if (success && isSelected) {
          router.push('/chat')
        }
      } catch (error) {
        console.error('Failed to delete conversation:', error)
        toast.error('Failed to delete conversation')
      }
    }
  }
  return (
    <div className='relative'>
      <Link href={`/chat/${currentConversation.id}`}>
        <div
          className={cn(
            'p-4 hover:bg-gray-100 cursor-pointer',
            isSelected && 'bg-gray-100 dark:bg-gray-800'
          )}
        >
          <div className='flex items-center gap-3'>
            <Avatar>
              <AvatarImage src={displayAvatar} alt={`${displayName}'s Avatar`} />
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
              </div>              <p className='text-sm text-gray-500 truncate'>
                {currentConversation?.lastMessage?.content || 'No messages yet'}
              </p>
            </div>
          </div>
        </div>
      </Link>

      <div className='absolute top-4 right-2' onClick={e => e.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant='gray'
              size='icon'
              className='h-8 w-8 opacity-0 group-hover:opacity-100 hover:opacity-100 focus:opacity-100'
            >
              <MoreVertical size={16} />
            </Button>
          </DropdownMenuTrigger>          
          <DropdownMenuContent align='end'>
            <DropdownMenuItem
              className='text-red-600 cursor-pointer'
              onClick={handleDelete}
              disabled={isDeleting}
            >
              <Trash className='mr-2 h-4 w-4' />
              {isDeleting ? 'Deleting...' : 'Delete'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
