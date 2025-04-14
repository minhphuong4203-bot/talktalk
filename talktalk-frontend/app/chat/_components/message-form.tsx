'use client'

import * as z from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Form, FormControl, FormField, FormItem } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Paperclip, Send } from 'lucide-react'
import { useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { cn } from '@/lib/utils'
import { ImagePreview } from './image-preview'

// Schema aligned with Prisma Message model
const formSchema = z.object({
  content: z.string(),
})

type MessageFormData = z.infer<typeof formSchema>

type MessageFormProps = {
  conversationId: number
  onSendMessage: (data: { content: string; conversationId: number; files?: File[] }) => void
  onInputChange?: () => void
}

export function MessageForm({ conversationId, onSendMessage, onInputChange }: MessageFormProps) {
  const [files, setFiles] = useState<File[]>([])

  const form = useForm<MessageFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      content: '',
    },
  })

  // Setup react-dropzone
  const onDrop = (acceptedFiles: File[]) => {
    setFiles(prev => [...prev, ...acceptedFiles])
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    noClick: true,
    noKeyboard: true,
  })

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = (data: MessageFormData) => {
    onSendMessage({
      content: data.content,
      conversationId,
      files: files.length > 0 ? files : undefined,
    })

    // Reset form and files
    form.reset()
    setFiles([])
  }

  return (
      <div
        {...getRootProps()}
        className={cn(
          'transition-colors duration-200 p-4 border-t border-gray-200',
          isDragActive && 'border-purple-300 bg-purple-50 pt-4 rounded-md'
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

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className='flex items-center gap-2'>
            <Button
              type="button"
              variant='ghost'
              size='icon'
              className='text-gray-500'
              onClick={() => document.getElementById('file-input')?.click()}
            >
              <Paperclip size={20} />
              <Input
                id='file-input'
                type='file'
                className='hidden'
                multiple
                onChange={(e) => {
                  if (e.target.files) {
                    setFiles(prev => [...prev, ...Array.from(e.target.files || [])])
                  }
                }}
              />
            </Button>

            <FormField
              control={form.control}
              name='content'
              render={({ field }) => (
                <FormItem className='flex-1'>
                  <FormControl>
                    <Input 
                      placeholder='Type a message...' 
                      {...field} 
                      onChange={(e) => {
                        field.onChange(e)
                        // Trigger the typing indicator when user types
                        if (onInputChange) {
                          onInputChange()
                        }
                      }}
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <Button type='submit' size='icon' variant='primary'>
              <Send size={18} />
            </Button>
          </form>
        </Form>
      </div>
  )
}