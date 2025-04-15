import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { MessageAttachment } from './message-attachment'
import { MessageAttachmentType } from '@/types'
import { MoreHorizontal } from 'lucide-react'
import { useTransition } from 'react'
import { removeMessage } from '@/actions/message'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

interface MessageBubbleProps {
  id: number
  content: string
  isMe: boolean
  sender: {
    name: string
    avatar: string
  }
  timestamp: string | Date
  isRead?: boolean
  mediaAttachments?: MessageAttachmentType[]
  isDeleted?: boolean
}

export function MessageBubble({
  id,
  content,
  isMe,
  sender,
  timestamp,
  isRead,
  mediaAttachments = [],
  isDeleted = false,
}: MessageBubbleProps) {
  const hasAttachments = mediaAttachments && mediaAttachments.length > 0
  const formattedTime = format(new Date(timestamp), 'HH:mm', { locale: vi })
  const [isPending, startTransition] = useTransition()
  
  const handleRemoveMessage = () => {
    startTransition(async () => {
      try {
        await removeMessage(id)
        // Success is handled by the socket event listener which updates the UI
      } catch (error) {
        console.error('Failed to remove message:', error)
        // We could implement a more sophisticated error handling approach in the future
      }
    })
  }

  return (
    <div
      className={cn('flex gap-2 mb-4', {
        'flex-row-reverse': isMe,
      })}
    >
      {!isMe && (
        <Avatar className="h-8 w-8">
          <AvatarImage src={sender.avatar || '/profile-default.svg'} alt={sender.name} />
        </Avatar>
      )}

      <div className={cn('flex max-w-[80%] flex-col gap-2', { 'items-end': isMe })}>
        {!isMe && <div className="text-xs text-gray-500">{sender.name}</div>}
        
        {/* Media attachments */}
        {hasAttachments && !isDeleted && (
          <div className={cn(
            'flex flex-col gap-2',
            mediaAttachments.length > 1 ? 'max-w-xs' : ''
          )}>
            {mediaAttachments.map((attachment, index) => (
              <MessageAttachment key={attachment.id || index} attachment={attachment} />
            ))}
          </div>
        )}
        
        {/* Text content (if any) */}
        <div className="flex items-center gap-1">
          <div
            className={cn(
              'rounded-lg px-3 py-2 text-sm',
              {
                'bg-primary text-primary-foreground': isMe && !isDeleted,
                'bg-muted': !isMe && !isDeleted,
                'bg-gray-100 text-gray-500 italic': isDeleted,
              }
            )}
          >
            {isDeleted ? 'This message has been removed' : content}
          </div>
          
          {isMe && !isDeleted && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="h-8 w-8 rounded-full p-0 flex items-center justify-center text-gray-500 hover:bg-gray-100">
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={handleRemoveMessage}
                  disabled={isPending}
                  className="text-red-500 focus:text-red-500"
                >
                  {isPending ? "Removing..." : "Remove message"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <div className="flex items-center gap-1 text-xs text-gray-500">
          <span>{formattedTime}</span>
          {isMe && isRead && !isDeleted && <span>• Seen</span>}
        </div>
      </div>
    </div>
  )
}