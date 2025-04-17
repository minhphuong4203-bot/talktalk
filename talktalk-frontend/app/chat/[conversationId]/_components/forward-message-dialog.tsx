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

interface ForwardMessageDialogProps {
  messageId: number
  userId: number
}

export function ForwardMessageDialog({ messageId, userId }: ForwardMessageDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [conversations, setConversations] = useState<Conversation[]>([])

  useEffect(() => {
    const fetchConversations = async () => {
      try {
        const response = await getConversations()
        if (response.success) {
          setConversations(response.data)
        }
      } catch (error) {
        console.error('Error fetching conversations:', error)
      }
    }

    fetchConversations().then(() => {})
  }, [])

  const handleForward = async (receiverId: number) => {
    try {
      setIsLoading(true)
      await forwardMessage({
        messageId,
        receiverId,
      })

      setIsOpen(false)
      toast.success('Message forwarded successfully')
    } catch (error) {
      toast.error('Failed to forward message')
      console.error('Forward message error:', error)
    } finally {
      setIsLoading(false)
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
        </DialogHeader>

        <div className='mt-4 max-h-[400px] overflow-y-auto'>
          {conversations.length === 0 ? (
            <p className='text-center text-muted-foreground py-4'>No conversations found</p>
          ) : (
            <div className='space-y-2'>
              {conversations.map(conversation => {
                const otherUser =
                  conversation.participants.find(user => user.id !== userId) ||
                  conversation.participants[0]

                return (
                  <Button
                    key={conversation.id}
                    variant='ghost'
                    className='w-full justify-start px-2 py-6 hover:bg-accent'
                    onClick={() => handleForward(otherUser?.id)}
                    disabled={isLoading}
                  >
                    <div className='flex items-center gap-3'>
                      <Avatar>
                        <AvatarImage
                          src={otherUser?.avatar || './profile-default.svg'}
                          alt={`${otherUser?.name}'s Avatar`}
                        />
                      </Avatar>
                      <span className='font-medium'>{otherUser?.name}</span>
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
