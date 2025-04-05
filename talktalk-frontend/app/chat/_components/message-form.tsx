'use client'

import * as z from 'zod'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Form, FormControl, FormField, FormItem } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Paperclip, Send } from 'lucide-react'
import { useState } from 'react'

// Schema aligned with Prisma Message model
const formSchema = z.object({
  content: z.string().min(1, 'Message cannot be empty'),
  // Other fields like conversationId, senderId, receiverId will be provided by parent component
})

type MessageFormData = z.infer<typeof formSchema>

type MessageFormProps = {
  conversationId: number
  onSendMessage: (data: { content: string; conversationId: number; files?: File[] }) => void
}

export function MessageForm({ conversationId, onSendMessage }: MessageFormProps) {
  const [files, setFiles] = useState<File[]>([])

  const form = useForm<MessageFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      content: '',
    },
  })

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) {
      setFiles(prev => [...prev, ...Array.from(e.target.files || [])])
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className='flex items-center gap-2'>
        <Button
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
            onChange={handleFileChange}
            multiple
          />
        </Button>

        <FormField
          control={form.control}
          name='content'
          render={({ field }) => (
            <FormItem className='flex-1'>
              <FormControl>
                <Input placeholder='Type a message...' {...field} />
              </FormControl>
            </FormItem>
          )}
        />

        <Button type='submit' size='icon' variant='primary'>
          <Send size={18} />
        </Button>
      </form>
    </Form>
  )
}
