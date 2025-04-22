'use client'

import { Button } from '@/components/ui/button'
import { ReplyIcon } from 'lucide-react'
import { Message } from '@/types'

interface ReplyButtonProps {
  message: Message
  onReplyClick: (message: Message | null) => void
}

export function ReplyButton({ message, onReplyClick }: ReplyButtonProps) {
  const handleReply = () => {
    onReplyClick(message)
  }

  return (
    <Button
      variant='ghost'
      size='icon'
      className='h-6 w-6 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700'
      onClick={handleReply}
    >
      <ReplyIcon size={12} />
    </Button>
  )
}