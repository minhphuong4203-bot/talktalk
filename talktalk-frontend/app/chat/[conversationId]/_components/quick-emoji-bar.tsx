'use client'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

interface QuickEmojiBarProps {
  onEmojiSelect: (emoji: string) => void
  className?: string
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '👏', '🔥', '🎉', '😕', '🤔']

export function QuickEmojiBar({ onEmojiSelect, className }: QuickEmojiBarProps) {
  return (
    <div className={cn(
      'flex items-center gap-1 bg-background/80 backdrop-blur-sm p-1 rounded-full shadow-md',
      className
    )}>
      {QUICK_EMOJIS.map(emoji => (
        <Button
          key={emoji}
          variant="ghost"
          size="sm"
          className="hover:bg-accent rounded-full h-7 w-7 p-0 text-base"
          onClick={() => onEmojiSelect(emoji)}
        >
          {emoji}
        </Button>
      ))}
    </div>
  )
}