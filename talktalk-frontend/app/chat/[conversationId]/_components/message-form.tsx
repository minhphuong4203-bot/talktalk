'use client'

import * as z from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Form, FormControl, FormField, FormItem } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ImageIcon, Loader2, Paperclip, Send, Smile } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { cn } from '@/lib/utils'
import { MediaPreview } from './media-preview'
import { toast } from 'sonner'
import { uploadMultipleMessageAttachments } from '@/actions/message'
import { MessageAttachmentType } from '@/types'
import { adaptApiAttachment } from '@/lib/adapters'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface EmojiData {
  id: string
  name: string
  native: string
  unified: string
  keywords: string[]
  shortcodes?: string
}

const formSchema = z.object({
  content: z.string(),
})

type MessageFormData = z.infer<typeof formSchema>

type MessageFormProps = {
  conversationId: number
  onSendMessage: (data: {
    content: string
    conversationId: number
    mediaAttachments?: MessageAttachmentType[]
  }) => void
  onInputChange?: () => void
}

export function MessageForm({ conversationId, onSendMessage, onInputChange }: MessageFormProps) {
  const [files, setFiles] = useState<File[]>([])
  const [isUploading, setIsUploading] = useState(false)
  const [dropzoneActive, setDropzoneActive] = useState(false)
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const form = useForm<MessageFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      content: '',
    },
  })

  const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB

  // Setup react-dropzone
  const onDrop = useCallback((acceptedFiles: File[]) => {
    const validFiles = acceptedFiles.filter(file => file.size <= MAX_FILE_SIZE)
    const oversizedFiles = acceptedFiles.filter(file => file.size > MAX_FILE_SIZE)

    if (oversizedFiles.length > 0) {
      toast.error(`${oversizedFiles.length} file(s) exceed the 20MB limit and were not added`)
    }

    setFiles(prev => [...prev, ...validFiles])
    setDropzoneActive(false)
  }, [])

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    noClick: true,
    noKeyboard: true,
    onDragEnter: () => setDropzoneActive(true),
    onDragLeave: () => setDropzoneActive(false),
  })

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index))
  }

  const handleEmojiSend = (emoji: EmojiData) => {
    onSendMessage({
      content: emoji.native,
      conversationId,
    })
  }

  const handleSubmit = async (data: MessageFormData) => {
    if (files.length === 0 && !data.content.trim()) return

    setIsUploading(true)

    try {
      let mediaAttachments = undefined

      if (files.length > 0) {
        const {
          success,
          data: attachmentsData,
          message,
        } = await uploadMultipleMessageAttachments(files)

        if (!success) {
          toast.error('Failed to upload files: ' + (message || 'Unknown error'))
        }

        if (attachmentsData) {
          mediaAttachments = attachmentsData.map(attachment => adaptApiAttachment(attachment))
        }
      }

      onSendMessage({
        content: data.content,
        conversationId,
        mediaAttachments,
      })

      form.reset()
      setFiles([])
    } catch (error) {
      console.error('Error sending message with attachments:', error)
      toast.error('Failed to send message. Please try again.')
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div
      {...getRootProps()}
      className={cn(
        'transition-colors duration-200 p-4 border-t border-gray-200',
        (isDragActive || dropzoneActive) && 'border-purple-300 bg-purple-50 pt-4 rounded-md'
      )}
    >
      <input {...getInputProps()} />

      {(isDragActive || dropzoneActive) && (
        <div className='text-center py-6 text-purple-600 border-2 border-dashed border-purple-300 rounded-lg mb-4'>
          <div className='flex flex-col items-center'>
            <i className='text-3xl mb-2'>📁</i>
            <p>Drop files here to send</p>
          </div>
        </div>
      )}

      {files.length > 0 && (
        <div className='mb-4'>
          <div className='text-sm font-medium text-gray-500 mb-2'>
            {files.length} file{files.length > 1 ? 's' : ''} attached
          </div>
          <div className='flex flex-wrap gap-4'>
            {files.map((file, index) => (
              <MediaPreview
                file={file}
                key={file.name + index}
                onRemove={() => removeFile(index)}
              />
            ))}
          </div>
        </div>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className='flex items-center gap-2'>
          <div className='flex items-center gap-1'>
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='text-gray-500 hover:text-gray-700 rounded-full'
              onClick={open}
              disabled={isUploading}
            >
              <Paperclip size={20} />
            </Button>

            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='text-gray-500 hover:text-gray-700 rounded-full'
              onClick={() => {
                const input = document.createElement('input')
                input.type = 'file'
                input.accept = 'image/*'
                input.multiple = true
                input.onchange = e => {
                  const target = e.target as HTMLInputElement
                  if (target.files) {
                    setFiles(prev => [...prev, ...Array.from(target.files || [])])
                  }
                }
                input.click()
              }}
              disabled={isUploading}
            >
              <ImageIcon size={20} />
            </Button>

            <Popover open={emojiPickerOpen} onOpenChange={setEmojiPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='text-gray-500 hover:text-gray-700 rounded-full'
                  disabled={isUploading}
                >
                  <Smile size={20} />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className='w-auto p-0 border-none shadow-lg'
                side='top'
                align='start'
                sideOffset={16}
              >
                <div className='grid grid-cols-8 gap-1 p-2 bg-muted/30'>
                  {['👍', '❤️', '😂', '👏', '🔥', '🎉', '😕', '🤔'].map(emoji => (
                    <button
                      key={emoji}
                      type='button'
                      className='flex items-center justify-center text-xl hover:bg-muted rounded-md h-8 w-8 transition-colors'
                      onClick={() =>
                        handleEmojiSend({
                          id: emoji,
                          name: emoji,
                          native: emoji,
                          unified: '',
                          keywords: [],
                        })
                      }
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div className='bg-muted p-2 text-xs text-center'>
                  Click emoji above to send directly
                </div>
              </PopoverContent>
            </Popover>
          </div>

          <FormField
            control={form.control}
            name='content'
            render={({ field }) => (
              <FormItem className='flex-1'>
                <FormControl>
                  <Input
                    placeholder={
                      files.length > 0
                        ? 'Add a message or send without text...'
                        : 'Type a message...'
                    }
                    {...field}
                    ref={e => {
                      field.ref(e)
                      inputRef.current = e
                    }}
                    onChange={e => {
                      field.onChange(e)
                      if (onInputChange) {
                        onInputChange()
                      }
                    }}
                    disabled={isUploading}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <Button
            type='submit'
            size='icon'
            className={cn('rounded-full', isUploading && 'animate-pulse')}
          >
            {isUploading ? (
              <Loader2 className='h-4 w-4 animate-spin' />
            ) : (
              <Send className='h-4 w-4' />
            )}
          </Button>
        </form>
      </Form>
    </div>
  )
}
