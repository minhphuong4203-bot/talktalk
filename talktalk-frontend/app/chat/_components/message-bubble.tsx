import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { MessageAttachment } from './message-attachment'
import type { MessageAttachmentType } from './message-attachment'

interface MessageBubbleProps {
  content: string
  isMe: boolean
  sender: {
    name: string
    avatar: string
  }
  timestamp: string | Date
  isRead?: boolean
  mediaAttachments?: MessageAttachmentType[]
}

export function MessageBubble({
  content,
  isMe,
  sender,
  timestamp,
  isRead,
  mediaAttachments = [],
}: MessageBubbleProps) {
  const hasAttachments = mediaAttachments && mediaAttachments.length > 0
  const formattedTime = format(new Date(timestamp), 'HH:mm', { locale: vi })
  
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
        {hasAttachments && (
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
        {content && (
          <div
            className={cn(
              'rounded-lg px-3 py-2 text-sm',
              {
                'bg-primary text-primary-foreground': isMe,
                'bg-muted': !isMe,
              }
            )}
          >
            {content}
          </div>
        )}

        <div className="flex items-center gap-1 text-xs text-gray-500">
          <span>{formattedTime}</span>
          {isMe && isRead && <span>• Seen</span>}
        </div>
      </div>
    </div>
  )
}