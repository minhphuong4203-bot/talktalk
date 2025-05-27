'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { forwardMessage } from '@/actions/message'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { getConversations } from '@/actions/conversation'
import { CornerUpRight } from 'lucide-react'
import { Conversation } from '@/types'
import { useForwardMessage } from '@/hooks/use-forward-message'
import { useSocket } from '@/hooks/use-socket'

interface ForwardMessageDialogProps {
  messageId: number
  userId: number
}

export function ForwardMessageDialog({ messageId, userId }: ForwardMessageDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const { handleForward, isLoading: isForwarding } = useForwardMessage()
  const { socket, isConnected } = useSocket()
  const [isLoadingConversations, setIsLoadingConversations] = useState(false)
  // Cache status to avoid unnecessary fetches
  const [hasFetched, setHasFetched] = useState(false)

  // Listen for socket events
  useEffect(() => {
    if (!socket || !isConnected) return

    // Listen for forward success events
    const handleForwardSuccess = () => {
      setIsOpen(false)
    }

    socket.on('message:receive', handleForwardSuccess)

    return () => {
      socket.off('message:receive', handleForwardSuccess)
    }
  }, [socket, isConnected])  // Fetch conversations only when the dialog is opened
  useEffect(() => {
    if (!isOpen) return
    
    // Skip fetching if we already have conversations loaded
    if (hasFetched && conversations.length > 0) return
    
    const fetchConversations = async () => {
      try {
        setIsLoadingConversations(true)
        const response = await getConversations()
        if (response.success) {
          setConversations(response.data)
          setHasFetched(true) // Mark as fetched successfully
        }
      } catch (error) {
        console.error('Error fetching conversations:', error)
        toast.error('Failed to load conversations')
      } finally {
        setIsLoadingConversations(false)
      }
    }

    fetchConversations()
  }, [isOpen, hasFetched, conversations.length])
  const onForward = async (conversationId: number) => {
    const success = await handleForward(messageId, conversationId)
    if (success) {
      setIsOpen(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className='h-6 w-6 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700'
        >
          <CornerUpRight size={12} />
        </Button>
      </DialogTrigger>
      <DialogContent className='max-w-md'>
        <DialogHeader>
          <DialogTitle>Forward message to...</DialogTitle>
        </DialogHeader>        <div className='mt-4 max-h-[400px] overflow-y-auto'>
          {isLoadingConversations ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : conversations.length === 0 ? (
            <p className='text-center text-muted-foreground py-4'>No conversations found</p>
          ) : (
            <div className='space-y-2'>
              {conversations.map(conversation => {
                // Get the other participant in a conversation (not the current user)
                const otherParticipant = conversation.participants.find(
                  participant => participant.userId !== userId
                )
                
                // Access the user object for name and avatar
                const otherUser = otherParticipant?.user
                
                // For group chats, use conversation name/avatar directly
                const displayName = conversation.isGroup 
                  ? conversation.name 
                  : otherUser?.name || 'Unknown User'
                  
                const displayAvatar = conversation.isGroup
                  ? conversation.avatar
                  : otherUser?.avatar || './profile-default.svg'

                return (
                  <Button
                    key={conversation.id}
                    variant='ghost'
                    className='w-full justify-start px-2 py-6 hover:bg-accent'                    onClick={() => onForward(conversation.id)}
                    disabled={isForwarding}
                  >
                    <div className='flex items-center gap-3'>
                      <Avatar>
                        <AvatarImage
                          src={displayAvatar || './profile-default.svg'}
                          alt={`${displayName}'s Avatar`}
                        />
                      </Avatar>
                      <span className='font-medium'>{displayName}</span>
                    </div>
                  </Button>
                )
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
