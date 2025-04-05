'use client'

import { Button } from '@/components/ui/button'
import { Video } from 'lucide-react'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { ImagePreview } from '@/app/chat/_components/image-preview'
import { MessageForm } from '@/app/chat/_components/message-form'
import { useState } from 'react'
import { useDropzone } from 'react-dropzone'

export function ChatPanel() {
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
    <div className='flex flex-col h-dvh'>
      <div className='flex items-center justify-between border-b border-gray-200 p-4'>
        <div></div>
        <Button variant='ghost' size='icon' className='text-purple-600'>
          <Video size={20} />
        </Button>
      </div>

      {/* Messages */}
      <ScrollArea className='flex-1 p-4'>
        <div>chat</div>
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
          conversationId={1} // TODO: Replace with actual conversation ID
          onSendMessage={handleSendMessage}
        />
      </div>
    </div>
  )
}
