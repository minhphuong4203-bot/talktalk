'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { MessageAttachment } from '@/types'
import { sendMessage, uploadMultipleMessageAttachments } from '@/actions/message'

type SendMessageParams = {
  content: string
  receiverId: number
  files?: File[]
  replyToId?: number
}

export function useSendMessage() {
  const [isLoading, setIsLoading] = useState(false)

  const handleSendMessage = async ({
    content,
    receiverId,
    files,
    replyToId
  }: SendMessageParams) => {
    if (!content.trim() && (!files || files.length === 0)) {
      return toast.error('Message cannot be empty')
    }

    try {
      setIsLoading(true)
      
      let mediaAttachments: MessageAttachment[] | undefined = undefined

      // Upload files if any
      if (files && files.length > 0) {
        const { success, data, message } = await uploadMultipleMessageAttachments(files)
        
        if (!success) {
          toast.error(message || 'Failed to upload files')
          setIsLoading(false)
          return
        }
        
        mediaAttachments = data
      }

      // Send the message with attachments if any
      const { success, message } = await sendMessage({
        content,
        receiverId,
        replyToId,
        mediaAttachments
      })

      if (!success) {
        toast.error(message || 'Failed to send message')
      }
      
      return { success }
    } catch (error) {
      console.error('Failed to send message:', error)
      toast.error('Something went wrong. Please try again.')
      return { success: false }
    } finally {
      setIsLoading(false)
    }
  }

  return {
    sendMessage: handleSendMessage,
    isLoading
  }
}