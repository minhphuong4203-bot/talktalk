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

// Define message interface
interface Message {
  id: string
  content: string
  senderId: number
  senderName?: string
  senderAvatar?: string
  createdAt: Date
  mediaAttachments?: {
    url: string
    fileName: string
    fileType: string
    fileSize: number
  }[]
}

interface ChatPanelProps {
  conversationId: string
}

export function ChatPanel({ conversationId }: ChatPanelProps) {
  const [files, setFiles] = useState<File[]>([])
  const [messages, setMessages] = useState<Message[]>([])

  // Setup react-dropzone
  const onDrop = (acceptedFiles: File[]) => {
    setFiles(prev => [...prev, ...acceptedFiles])
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    noClick: true,
    noKeyboard: true,
  })

  const handleSendMessage = ({
    content,
    conversationId,
    files,
  }: {
    content: string
    conversationId: number
    files?: File[]
  }) => {
    // Create the message object that will be sent to the backend
    const messageData = {
      id: Date.now().toString(),
      content,
      conversationId,
      senderId: 1, // Replace with actual user ID
      senderName: 'Me', // Replace with actual user name
      createdAt: new Date(),
      mediaAttachments: files?.map(file => ({
        url: URL.createObjectURL(file),
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      })),
    }

    console.log('Message data to send:', messageData)
    // Add message to local state (would be replaced with actual API call)
    setMessages(prev => [...prev, messageData as Message])
    // Clear files after sending
    setFiles([])
  }

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index))
  }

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
        <div className='space-y-4'>
          {messages.map(message => (
            <div key={message.id} className='flex flex-col'>
              <div className='flex items-start gap-2'>
                <Avatar className='h-8 w-8'>
                  <AvatarImage
                    src={message.senderAvatar || './profile-default.svg'}
                    alt='User Avatar'
                  />
                </Avatar>
                <div className='rounded-lg bg-gray-100 p-3'>
                  <p>{message.content}</p>
                  {message.mediaAttachments?.map((attachment, index) => (
                    <div key={index} className='mt-2'>
                      {attachment.fileType.startsWith('image/') && (
                        <img
                          src={attachment.url}
                          alt={attachment.fileName}
                          className='max-h-[200px] rounded-lg object-contain'
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <span className='text-xs text-gray-500 ml-10 mt-1'>
                {new Date(message.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Chat input with react-dropzone */}
      <div
        {...getRootProps()}
        className={cn(
          'border-t border-gray-200 p-4 transition-colors duration-200',
          isDragActive && 'border-purple-300 bg-purple-50 pt-8'
        )}
      >
        <input {...getInputProps()} />

        {files.length > 0 && (
          <div className='mb-2 flex flex-wrap gap-2'>
            {files.map((file, index) => (
              <ImagePreview
                file={file}
                key={file.name + index}
                onRemove={() => removeFile(index)}
              />
            ))}
          </div>
        )}

        <MessageForm
          conversationId={1} // Replace with actual conversation ID
          onSendMessage={handleSendMessage}
        />
      </div>
    </div>
  )
}
