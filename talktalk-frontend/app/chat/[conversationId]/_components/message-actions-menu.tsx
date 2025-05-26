'use client'

import React, { useState } from 'react'
import { toast } from 'sonner'
import { MoreVertical, Trash, EyeOff, Pin, PinOff } from 'lucide-react'
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { deleteMessage, deleteMessageForReceiver, unsendMessage, pinMessage, unpinMessage } from '@/actions/message'
import { useSocket } from '@/hooks/use-socket'

interface MessageActionsMenuProps {
  messageId: number
  isDeleted: boolean
  isSender: boolean
  conversationId: number
  isPinned?: boolean
}

export function MessageActionsMenu({ messageId, isDeleted, isSender, conversationId, isPinned = false }: MessageActionsMenuProps) {
  const [isUnsendPending, setIsUnsendPending] = useState(false)
  const [isDeleteForMePending, setIsDeleteForMePending] = useState(false)
  const [isPinPending, setIsPinPending] = useState(false)
  
  // Use the socket hook which now gets the token from the auth store
  const { socket, isConnected } = useSocket()

  const handleUnsendMessage = async () => {
    try {
      setIsUnsendPending(true)
      
      // Call the API to update the database
      await unsendMessage(messageId)
      
      // Also emit the socket event directly for real-time updates
      if (socket && isConnected) {
        socket.emit('message:unsend', {
          messageId,
          conversationId
        })
      }
    } catch (error) {
      console.error('Failed to unsend message:', error)
      toast.error('Failed to unsend message')
    } finally {
      setIsUnsendPending(false)
    }
  }

  const handleDeleteForMe = async () => {
    try {
      setIsDeleteForMePending(true)
      
      // Use the appropriate endpoint based on whether user is sender or receiver
      if (isSender) {
        await deleteMessage(messageId) // For sender
      } else {
        await deleteMessageForReceiver(messageId) // For receiver
      }
      
      // Also emit the socket event directly for real-time updates for faster UI response
      if (socket && isConnected) {
        const eventName = isSender ? 'message:delete:for:sender' : 'message:delete:for:receiver'
        socket.emit(eventName, {
          messageId,
          conversationId,
          userId: socket.id // We don't need the actual userId, the backend will identify the user
        })
      }
      
      toast.success('Message deleted for you')
    } catch (error) {
      console.error('Failed to delete message for you:', error)
      toast.error('Failed to delete message for you')
    } finally {
      setIsDeleteForMePending(false)
    }
  }

  const handlePinToggle = async () => {
    try {
      setIsPinPending(true)
      
      if (isPinned) {
        await unpinMessage(messageId)
        toast.success('Message unpinned')
      } else {
        await pinMessage(messageId)
        toast.success('Message pinned')
      }
      
      // Emit socket event for real-time updates
      if (socket && isConnected) {
        socket.emit('message:pin:toggle', {
          messageId,
          conversationId,
          isPinned: !isPinned
        })
      }
    } catch (error) {
      console.error('Failed to toggle pin status:', error)
      toast.error(`Failed to ${isPinned ? 'unpin' : 'pin'} message`)
    } finally {
      setIsPinPending(false)
    }
  }

  // Don't show the menu if the message is already deleted
  if (isDeleted) {
    return null
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'h-6 w-6 rounded-full bg-gray-100 hover:bg-gray-200',
            (isUnsendPending || isDeleteForMePending || isPinPending) && 'opacity-50 pointer-events-none'
          )}
        >
          <MoreVertical size={12} />
          <span className="sr-only">More actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {/* Pin/Unpin option - available to all participants */}
        <DropdownMenuItem
          className="flex items-center cursor-pointer"
          disabled={isPinPending}
          onClick={handlePinToggle}
        >
          {isPinned ? (
            <>
              <PinOff className="mr-2 h-4 w-4" />
              <span>{isPinPending ? 'Unpinning...' : 'Unpin message'}</span>
            </>
          ) : (
            <>
              <Pin className="mr-2 h-4 w-4" />
              <span>{isPinPending ? 'Pinning...' : 'Pin message'}</span>
            </>
          )}
        </DropdownMenuItem>
        
        {/* Only show unsend option if user is the sender */}
        {isSender && (
          <DropdownMenuItem
            className="flex items-center cursor-pointer"
            disabled={isUnsendPending}
            onClick={handleUnsendMessage}
          >
            <Trash className="mr-2 h-4 w-4" />
            <span>{isUnsendPending ? 'Unsending...' : 'Unsend message'}</span>
          </DropdownMenuItem>
        )}
        
        {/* Show Delete for me option for both sender and receiver */}
        <DropdownMenuItem
          className="flex items-center cursor-pointer"
          disabled={isDeleteForMePending}
          onClick={handleDeleteForMe}
        >
          <EyeOff className="mr-2 h-4 w-4" />
          <span>{isDeleteForMePending ? 'Deleting...' : 'Delete for me'}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}