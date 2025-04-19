'use client'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { MessageAttachmentType } from '@/types'

interface QuickEmojiBarProps {
  onSendMessage: (data: {
    content: string
    conversationId?: number
    mediaAttachments?: MessageAttachmentType[]
  }) => void
  className?: string
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '👏', '🔥', '🎉', '😕', '🤔']

export function QuickEmojiBar({ onSendMessage, className }: QuickEmojiBarProps) {
  const handleEmojiSend = (emoji: string) => {
    onSendMessage({
      content: emoji,
      // We don't need to add conversationId here since the parent component 
      // will handle adding it when it calls handleSendMessage
    })
  }

  return (
    <>
      <div
        className={cn(
          'flex items-center gap-1 bg-background/80 backdrop-blur-sm p-1 rounded-full shadow-md',
          className
        )}
      >
        {QUICK_EMOJIS.map(emoji => (
          <Button
            key={emoji}
            variant='ghost'
            size='sm'
            className='hover:bg-accent rounded-full h-7 w-7 p-0 text-base'
            onClick={() => handleEmojiSend(emoji)}
          >
            {emoji}
          </Button>
        ))}
      </div>
      <div className='bg-muted p-2 text-xs text-center'>Click emoji above to send directly</div>
    </>
  )
}
