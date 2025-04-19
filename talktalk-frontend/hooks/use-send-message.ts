'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import type { Message, MessageAttachmentType } from '@/types'
import { sendMessage as sendMessageAPI, uploadMultipleMessageAttachments } from '@/actions/message'
import { Socket } from 'socket.io-client'

type SendMessageParams = {
  content: string
  conversationId: number
  mediaAttachments?: MessageAttachmentType[]
  replyToId?: number
  receiverId: number
}

type UseSendMessageProps = {
  socket?: Socket | null
  onMessageSent?: (message: Message) => void
}

export function useSendMessage({ socket, onMessageSent }: UseSendMessageProps = {}) {
  const [isLoading, setIsLoading] = useState(false)

  const sendMessage = async ({
    content,
    conversationId,
    mediaAttachments,
    replyToId,
  }: SendMessageParams) => {
    if (!content.trim() && (!mediaAttachments || mediaAttachments.length === 0)) {
      return toast.error('Message cannot be empty')
    }

    try {
      setIsLoading(true)

      // If socket is connected, send message via socket with REST API fallback
      if (socket && socket.connected) {
        return new Promise<{ success: boolean }>(resolve => {
          // Listen for confirmation
          const onMessageSentHandler = (message: Message) => {
            // Only handle this once
            socket.off('message_sent', onMessageSentHandler)
            socket.off('error', onErrorHandler)
            // Clear the timeout to prevent the fallback from firing
            if (fallbackTimeout) clearTimeout(fallbackTimeout)

            // Call the onMessageSent callback if provided
            if (onMessageSent) {
              onMessageSent(message)
            }

            setIsLoading(false)
            resolve({ success: true })
          }

          // Listen for errors
          const onErrorHandler = (error: { message: string }) => {
            // Only handle this once
            socket.off('message_sent', onMessageSentHandler)
            socket.off('error', onErrorHandler)
            // Clear the timeout to prevent the fallback from firing
            if (fallbackTimeout) clearTimeout(fallbackTimeout)

            toast.error(error.message || 'Failed to send message')
            setIsLoading(false)
            resolve({ success: false })
          }

          // Set up listeners
          socket.once('message_sent', onMessageSentHandler)
          socket.once('error', onErrorHandler)

          // Send message via socket
          socket.emit('send_message', {
            content,
            conversationId,
            replyToId,
            mediaAttachments,
          })

          // Set timeout for fallback
          const fallbackTimeout = setTimeout(() => {
            // Remove socket event listeners to prevent duplicate handling
            socket.off('message_sent', onMessageSentHandler)
            socket.off('error', onErrorHandler)

            console.log('Socket timed out, falling back to REST API')

            // Fallback to REST API if socket times out
            sendMessageAPI({
              content,
              conversationId,
              replyToId,
              mediaAttachments,
            }).then(({ success, data, message }) => {
              if (!success) {
                toast.error(message || 'Failed to send message')
                resolve({ success: false })
              } else {
                // Call the onMessageSent callback if provided and we have message data
                if (onMessageSent && data) {
                  onMessageSent(data)
                }
                resolve({ success: true })
              }
              setIsLoading(false)
            })
          }, 5000) // 5 second timeout
        })
      }
      // ELSE: Socket not available, use REST API directly
      else {
        // Fallback to REST API if socket isn't available
        const { success, data, message } = await sendMessageAPI({
          content,
          conversationId,
          replyToId,
          mediaAttachments,
        })

        if (!success) {
          toast.error(message || 'Failed to send message')
        } else if (success && data && onMessageSent) {
          // Call the onMessageSent callback with the message data
          onMessageSent(data)
        }

        return { success }
      }
    } catch (error) {
      console.error('Failed to send message:', error)
      toast.error('Something went wrong. Please try again.')
      return { success: false }
    } finally {
      setIsLoading(false)
    }
  }

  return {
    sendMessage,
    isLoading,
  }
}
