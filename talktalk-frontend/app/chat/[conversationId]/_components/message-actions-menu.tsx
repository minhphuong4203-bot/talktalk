'use client'

import React, { useState, useCallback } from 'react'
import { toast } from 'sonner'
import { MoreVertical, Trash, EyeOff, Pin, PinOff, Loader2 } from 'lucide-react'
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { debounce } from '@/lib/debounce'
import { deleteMessage, deleteMessageForReceiver, unsendMessage, pinMessage, unpinMessage } from '@/actions/message'
import { useSocket } from '@/hooks/use-socket'

interface MessageActionsMenuProps {
  messageId: number
  isDeleted: boolean
  isSender: boolean
  conversationId: number
  isPinned?: boolean
}

// Keep track of already processed messages across component instances
const processedMessages = new Set<string>();

export function MessageActionsMenu({ messageId, isDeleted, isSender, conversationId, isPinned = false }: MessageActionsMenuProps) {
  const [isUnsendPending, setIsUnsendPending] = useState(false)
  const [isDeleteForMePending, setIsDeleteForMePending] = useState(false)
  const [isPinPending, setIsPinPending] = useState(false)
  
  // Use the socket hook which now gets the token from the auth store
  const { socket, isConnected } = useSocket()
  
  // Generate unique operation keys for this message
  const unsendKey = `unsend-${messageId}`;
  const deleteKey = `delete-${messageId}`;
  const pinKey = `pin-${isPinned ? 'unpin' : 'pin'}-${messageId}`;  // Create a memoized and debounced version of unsendMessage handler
  const handleUnsendMessage = useCallback(
    debounce(async () => {
      // Check if this message was already processed or is pending
      if (isUnsendPending || processedMessages.has(unsendKey)) return;
      
      try {
        setIsUnsendPending(true);
        
        // Call the API to update the database
        const result = await unsendMessage(messageId);
        
        if (!result.success) {
          throw new Error(result.message || 'Failed to unsend message');
        }
        
        // Emit the socket event directly for real-time updates
        if (socket && isConnected) {
          socket.emit('message:unsend', {
            messageId,
            conversationId
          });
        }
        
        // Add to processed messages set to prevent duplicate operations
        processedMessages.add(unsendKey);
      } catch (error) {
        console.error('Failed to unsend message:', error);
        toast.error('Failed to unsend message');
      } finally {
        setIsUnsendPending(false);
      }
    }, 300), // 300ms debounce to prevent rapid clicking
    [messageId, conversationId, socket, isConnected, isUnsendPending, unsendKey]
  );  // Create a memoized and debounced version of deleteForMe handler
  const handleDeleteForMe = useCallback(
    debounce(async () => {
      // Check if this message was already processed or is pending
      if (isDeleteForMePending || processedMessages.has(deleteKey)) return;
      
      try {
        setIsDeleteForMePending(true);
        
        let result;
        // Use the appropriate endpoint based on whether user is sender or receiver
        if (isSender) {
          result = await deleteMessage(messageId); // For sender
        } else {
          result = await deleteMessageForReceiver(messageId); // For receiver
        }
        
        if (!result.success) {
          throw new Error(result.message || 'Failed to delete message');
        }
        
        // Emit socket event for real-time updates
        if (socket && isConnected) {
          const eventName = isSender ? 'message:delete:for:sender' : 'message:delete:for:receiver';
          socket.emit(eventName, {
            messageId,
            conversationId,
            userId: socket.id // Backend will identify user
          });
        }
        
        // Add to processed messages set
        processedMessages.add(deleteKey);
        toast.success('Message deleted for you');
      } catch (error) {
        console.error('Failed to delete message for you:', error);
        toast.error('Failed to delete message for you');
      } finally {
        setIsDeleteForMePending(false);
      }
    }, 300), // 300ms debounce
    [messageId, conversationId, socket, isConnected, isSender, isDeleteForMePending, deleteKey]
  );  // Create a memoized and debounced version of the pin/unpin handler  
  const handlePinToggle = useCallback(
    debounce(async () => {
      // Check if this message was already processed or is pending
      if (isPinPending || processedMessages.has(pinKey)) return;
      
      try {
        setIsPinPending(true);
        
        let result;
        if (isPinned) {
          result = await unpinMessage(messageId);
          if (result.success) {
            toast.success('Message unpinned');
          }
        } else {
          result = await pinMessage(messageId);
          if (result.success) {
            toast.success('Message pinned');
          }
        }
        
        if (!result.success) {
          throw new Error(result.message || `Failed to ${isPinned ? 'unpin' : 'pin'} message`);
        }
          // Emit socket event for real-time updates with correct event name
        // No need to emit socket events here as the backend will broadcast to all clients
        // The backend already emits the appropriate 'message:pin' or 'message:unpin' events
        // This prevents double event handling and reduces redundant network traffic
        
        // Add to processed messages set
        processedMessages.add(pinKey);
      } catch (error) {
        console.error('Failed to toggle pin status:', error);
        toast.error(`Failed to ${isPinned ? 'unpin' : 'pin'} message`);
      } finally {
        setIsPinPending(false);
      }
    }, 300), // 300ms debounce
    [messageId, conversationId, socket, isConnected, isPinned, isPinPending, pinKey]
  );
  // Don't show the menu if the message is already deleted
  if (isDeleted) {
    return null;
  }
  
  // Check if any operation is in progress
  const isAnyOperationPending = isUnsendPending || isDeleteForMePending || isPinPending;
  
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'h-6 w-6 rounded-full bg-gray-100 hover:bg-gray-200 relative',
            isAnyOperationPending && 'opacity-50 pointer-events-none'
          )}
          disabled={isAnyOperationPending}
        >
          {isAnyOperationPending ? (
            <Loader2 size={12} className="animate-spin" />
          ) : (
            <MoreVertical size={12} />
          )}
          <span className="sr-only">More actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {/* Pin/Unpin option - available to all participants */}
        <DropdownMenuItem
          className={cn(
            "flex items-center cursor-pointer", 
            isPinPending && "opacity-60"
          )}
          disabled={isAnyOperationPending}
          onClick={handlePinToggle}
        >
          {isPinned ? (
            <>
              {isPinPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PinOff className="mr-2 h-4 w-4" />}
              <span>{isPinPending ? 'Unpinning...' : 'Unpin message'}</span>
            </>
          ) : (
            <>
              {isPinPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Pin className="mr-2 h-4 w-4" />}
              <span>{isPinPending ? 'Pinning...' : 'Pin message'}</span>
            </>
          )}
        </DropdownMenuItem>
        
        {/* Only show unsend option if user is the sender */}
        {isSender && (
          <DropdownMenuItem
            className={cn(
              "flex items-center cursor-pointer", 
              isUnsendPending && "opacity-60"
            )}
            disabled={isAnyOperationPending}
            onClick={handleUnsendMessage}
          >
            {isUnsendPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash className="mr-2 h-4 w-4" />}
            <span>{isUnsendPending ? 'Unsending...' : 'Unsend message'}</span>
          </DropdownMenuItem>
        )}
        
        {/* Show Delete for me option for both sender and receiver */}
        <DropdownMenuItem
          className={cn(
            "flex items-center cursor-pointer", 
            isDeleteForMePending && "opacity-60"
          )}
          disabled={isAnyOperationPending}
          onClick={handleDeleteForMe}
        >
          {isDeleteForMePending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <EyeOff className="mr-2 h-4 w-4" />}
          <span>{isDeleteForMePending ? 'Deleting...' : 'Delete for me'}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}