'use client'

import React, { useState } from 'react'
import { toast } from 'sonner'
import { MoreVertical, Trash, Trash2, EyeOff } from 'lucide-react'
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { deleteMessage, unsendMessage, deleteSenderMessage, deleteReceiverMessage } from '@/actions/message'

interface MessageActionsMenuProps {
  messageId: number
  isDeleted: boolean
  isSender: boolean
}

export function MessageActionsMenu({ messageId, isDeleted, isSender }: MessageActionsMenuProps) {
  const [isDeletePending, setIsDeletePending] = useState(false)
  const [isUnsendPending, setIsUnsendPending] = useState(false)
  const [isDeleteForMePending, setIsDeleteForMePending] = useState(false)

  const handleUnsendMessage = async () => {
    try {
      setIsUnsendPending(true)
      await unsendMessage(messageId)
      // The UI update will happen via the socket event listener
    } catch (error) {
      console.error('Failed to unsend message:', error)
      toast.error('Failed to unsend message')
    } finally {
      setIsUnsendPending(false)
    }
  }

  const handleDeleteMessage = async () => {
    if (window.confirm('Are you sure you want to permanently delete this message? This action cannot be undone.')) {
      try {
        setIsDeletePending(true)
        await deleteMessage(messageId)
        toast.success('Message deleted permanently')
        // The UI update will happen via the socket event listener
      } catch (error) {
        console.error('Failed to delete message:', error)
        toast.error('Failed to delete message')
      } finally {
        setIsDeletePending(false)
      }
    }
  }

  const handleDeleteForMe = async () => {
    try {
      setIsDeleteForMePending(true)
      
      // Call the appropriate method based on whether user is sender or receiver
      if (isSender) {
        await deleteSenderMessage(messageId)
      } else {
        await deleteReceiverMessage(messageId)
      }
      
      toast.success('Message deleted for you')
      // The UI update will happen via the socket event listener
    } catch (error) {
      console.error('Failed to delete message for you:', error)
      toast.error('Failed to delete message for you')
    } finally {
      setIsDeleteForMePending(false)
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
            (isDeletePending || isUnsendPending || isDeleteForMePending) && 'opacity-50 pointer-events-none'
          )}
        >
          <MoreVertical size={12} />
          <span className="sr-only">More actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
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
        
        {/* Only show permanent delete option if user is the sender */}
        {isSender && (
          <DropdownMenuItem
            className="flex items-center cursor-pointer text-red-500 focus:text-red-500"
            disabled={isDeletePending}
            onClick={handleDeleteMessage}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            <span>{isDeletePending ? 'Deleting...' : 'Delete permanently'}</span>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}