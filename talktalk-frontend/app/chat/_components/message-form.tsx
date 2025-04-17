'use client'

import * as z from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Form, FormControl, FormField, FormItem } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Paperclip, Send, ImageIcon, Loader2, Smile } from 'lucide-react'
import { useState, useCallback, useRef } from 'react'
import { useDropzone } from 'react-dropzone'
import { cn } from '@/lib/utils'
import { MediaPreview } from './media-preview'
import { toast } from 'sonner'
import { uploadMultipleMessageAttachments } from '@/actions/message'
import { MessageAttachmentType } from '@/types'
import { adaptApiAttachment } from '@/lib/adapters'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import data from '@emoji-mart/data'
import Picker from '@emoji-mart/react'
import { useTheme } from 'next-themes'

// Define types for emoji-mart
interface EmojiData {
  id: string
  name: string
  native: string
  unified: string
  keywords: string[]
  shortcodes?: string
}

interface EmojiClickEvent extends MouseEvent {
  shiftKey: boolean
}

// Schema aligned with Prisma Message model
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

  const handleEmojiSelect = (emoji: EmojiData) => {
    form.setValue('content', form.getValues('content') + emoji.native)
    inputRef.current?.focus()
    if (onInputChange) {
      onInputChange()
    }
  }

  const handleEmojiSend = (emoji: EmojiData) => {
    // Send emoji immediately as a standalone message
    onSendMessage({
      content: emoji.native,
      conversationId,
    })
    // Keep picker open for more quick reactions
    setEmojiPickerOpen(true)
  }

  const handleSubmit = async (data: MessageFormData) => {
    if (files.length === 0 && !data.content.trim()) {
      return
    }

    setIsUploading(true)

    try {
      // Handle file uploads if there are any
      let mediaAttachments = undefined;

      if (files.length > 0) {
        // Use the server action instead of direct fetch
        const { success, data: attachmentsData, message } = await uploadMultipleMessageAttachments(files);

        if (!success) {
          toast.error('Failed to upload files: ' + (message || 'Unknown error'))
        }

        // Convert API MessageAttachment to MessageAttachmentType using our adapter
        if (attachmentsData) {
          mediaAttachments = attachmentsData.map(attachment => adaptApiAttachment(attachment));
        }
      }

      // Send message with attachments
      onSendMessage({
        content: data.content,
        conversationId,
        mediaAttachments,
      });

      // Reset form and files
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
                <div className='p-2 bg-primary/10 border-b'>
                  <p className='text-xs font-medium'>Click emojis above to insert into message</p>
                </div>
                <Picker
                  data={data}
                  theme={theme === 'dark' ? 'dark' : 'light'}
                  onEmojiSelect={(emoji: EmojiData) => {
                    // Get current content
                    const currentContent = form.getValues('content')
                    // Insert emoji into text input at cursor position or append to end
                    form.setValue('content', currentContent + emoji.native)
                    // Don't close the picker immediately to allow selecting multiple emojis
                    setTimeout(() => {
                      if (inputRef.current) {
                        inputRef.current.focus()
                        // Trigger typing indicator
                        if (onInputChange) {
                          onInputChange()
                        }
                      }
                    }, 0)
                  }}
                  onClickOutside={() => setEmojiPickerOpen(false)}
                  previewPosition='none'
                  skinTonePosition='bottom'
                  emojiButtonSize={36}
                  emojiSize={20}
                  perLine={8}
                  navPosition='bottom'
                  icons='solid'
                  maxFrequentRows={1}
                  categories={[
                    'frequent',
                    'people',
                    'nature',
                    'foods',
                    'activity',
                    'places',
                    'objects',
                    'symbols',
                    'flags',
                  ]}
                  set='apple'
                />
                <div className='grid grid-cols-8 gap-1 p-2 bg-muted/30 border-t'>
                  <div className='col-span-8 px-2 py-1 mb-1 text-xs font-medium text-primary bg-primary/10 rounded'>
                    Quick send emoji reactions:
                  </div>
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
                      // This properly combines the refs without conflicts
                      field.ref(e)
                      inputRef.current = e
                    }}
                    onChange={e => {
                      field.onChange(e)
                      // Trigger the typing indicator when user types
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
