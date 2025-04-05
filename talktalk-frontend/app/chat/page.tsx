'use client'

import { useState } from 'react'
import { Video } from 'lucide-react'
import { useDropzone } from 'react-dropzone'

import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ImagePreview } from './_components/image-preview'
import { MessageForm } from '@/app/chat/_components/message-form'

export default function ChatPage() {
  const [files, setFiles] = useState<File[]>([])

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
      content,
      conversationId,
      // TODO: These would typically come from authentication context
      // senderId: currentUser.id,
      // receiverId: conversation.participants.find(p => p.id !== currentUser.id)?.id,
      mediaAttachments: files?.map(file => ({
        // You would upload the file and get these values
        url: URL.createObjectURL(file), // temporary URL for preview
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      })),
    }

    console.log('Message data to send:', messageData)
    // Call your API to send the message
  }

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index))
  }

  return (
    <div className='flex h-screen bg-white'>
      {/* Left sidebar - Conversations */}
      <div className='flex w-1/3 flex-col border-r border-gray-200'>
        <div className='border-b border-gray-200 p-4'>
          <h2 className='text-xl font-semibold'>Messages</h2>
        </div>
        <ScrollArea className='flex-1'></ScrollArea>
      </div>

      {/* Right side - Chat */}
      <div className='flex flex-1 flex-col'>
        {/* Chat header */}
        <div className='flex items-center justify-between border-b border-gray-200 p-4'>
          <div></div>
          <Button variant='ghost' size='icon' className='text-purple-600'>
            <Video size={20} />
          </Button>
        </div>

        {/* Messages */}
        <ScrollArea className='flex-1 p-4'></ScrollArea>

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
            conversationId={1} // TODO: Replace with actual conversation ID
            onSendMessage={handleSendMessage}
          />
        </div>
      </div>
    </div>
  )
}
