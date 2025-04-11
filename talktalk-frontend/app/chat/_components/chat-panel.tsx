'use client'

import { Button } from '@/components/ui/button'
import { Video } from 'lucide-react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { ImagePreview } from '@/app/chat/_components/image-preview'
import { MessageForm } from '@/app/chat/_components/message-form'
import { useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Message } from '@/types'

interface ChatPanelProps {
  conversationId: string
}

export function ChatPanel({ conversationId }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([])

  const handleSendMessage = () => {}

  return (
    <div className='flex flex-col h-screen'>
      <div className='flex items-center justify-between border-b border-gray-200 p-4'>
        <div className='flex items-center gap-3'>
          <Avatar>
            <AvatarImage src='./profile-default.svg' alt='User Avatar' />
          </Avatar>
          <div>
            <p className='font-medium'>Conversation Name</p>
          </div>
        </div>
        <Button variant='ghost' size='icon' className='text-purple-600'>
          <Video size={20} />
        </Button>
      </div>

      {/* Messages */}
      <ScrollArea className='flex-1 p-4'>
        <div>conversationId: {conversationId}</div>
      </ScrollArea>

      {/* Chat input with react-dropzone */}
      <MessageForm
        conversationId={1} // Replace with actual conversation ID
        onSendMessage={handleSendMessage}
      />
    </div>
  )
}
