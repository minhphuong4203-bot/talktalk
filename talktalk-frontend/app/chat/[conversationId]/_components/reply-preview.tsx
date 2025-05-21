'use client'

import { Message } from '@/types'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ReplyPreviewProps {
  replyTo: Message
  onClearReply: () => void
}

export function ReplyPreview({ replyTo, onClearReply }: ReplyPreviewProps) {
  return (
    <div className="flex items-start gap-2 p-2 border-t border-l-4 border-l-primary bg-primary/5">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs text-primary font-medium">
            Replying to {replyTo.sender?.name || 'Unknown'}
          </span>
        </div>
        <p className="text-sm text-muted-foreground truncate">{replyTo.content}</p>
      </div>
      <Button 
        variant="ghost" 
        size="icon" 
        className="h-6 w-6 rounded-full hover:bg-gray-200"
        onClick={onClearReply}
      >
        <X size={14} />
      </Button>
    </div>
  )
}