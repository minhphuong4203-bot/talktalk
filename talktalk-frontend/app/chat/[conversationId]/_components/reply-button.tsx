'use client'

import { Button } from '@/components/ui/button'
import { useReplyStore } from '@/stores/replyStore'
import { Message } from '@/types'
import { MessageSquareQuote } from 'lucide-react'

interface ReplyButtonProps {
  message: Message
}

export function ReplyButton({ message }: ReplyButtonProps) {
  const { setReplyTo } = useReplyStore()

  const handleReply = () => {
    setReplyTo(message)
  }

  return (
    <Button
      variant='ghost'
      size='icon'
      className='h-6 w-6 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700'
      onClick={handleReply}
    >
      <MessageSquareQuote size={12} />
    </Button>
  )
}