'use client'

import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { User } from '@/types'
import { forwardMessage } from '@/actions/message'
import { useState } from 'react'
import { toast } from 'sonner'

interface ForwardMessageDialogProps {
  messageId: number
  conversations: {
    id: number
    participants: User[]
    currentUserId: number
  }[]
  trigger: React.ReactNode
  onSuccess?: () => void
}

export function ForwardMessageDialog({ 
  messageId, 
  conversations, 
  trigger,
  onSuccess
}: ForwardMessageDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const handleForward = async (receiverId: number) => {
    try {
      setIsLoading(true)
      await forwardMessage({
        messageId,
        receiverId
      })
      
      setIsOpen(false)
      toast.success("Message forwarded successfully")
      
      if (onSuccess) {
        onSuccess()
      }
    } catch (error) {
      toast.error("Failed to forward message")
      console.error('Forward message error:', error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger}
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Forward message to...</DialogTitle>
        </DialogHeader>
        
        <div className="mt-4 max-h-[400px] overflow-y-auto">
          {conversations.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">No conversations found</p>
          ) : (
            <div className="space-y-2">
              {conversations.map((conversation) => {
                // Find the other participant (not the current user)
                const otherParticipant = conversation.participants.find(
                  (p) => p.id !== conversation.currentUserId
                ) || conversation.participants[0]
                
                return (
                  <Button
                    key={conversation.id}
                    variant="ghost"
                    className="w-full justify-start px-2 py-6 hover:bg-accent"
                    onClick={() => handleForward(otherParticipant.id)}
                    disabled={isLoading}
                  >
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarImage
                          src={otherParticipant?.avatar || './profile-default.svg'}
                          alt={`${otherParticipant.name}'s Avatar`}
                        />
                      </Avatar>
                      <span className="font-medium">{otherParticipant.name}</span>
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