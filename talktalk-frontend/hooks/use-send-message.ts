'use client'

import { useState, useCallback } from 'react'
import { toast } from 'sonner'
import type { Message, MessageAttachmentType } from '@/types'
import { Socket } from 'socket.io-client'

type SendMessageParams = {
  content: string
  conversationId: number
  mediaAttachments?: MessageAttachmentType[]
  replyToId?: number
}

type UseSendMessageProps = {
  socket?: Socket | null
  onSendMessage?: (message: Message) => void
}

export function useSendMessage({ socket, onSendMessage }: UseSendMessageProps = {}) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /**
   * Send a message using Socket.IO
   */
  const sendMessage = useCallback(async (params: SendMessageParams) => {
    // Reset state
    setError(null)

    // Validate socket connection
    if (!socket || !socket.connected) {
      const errorMsg = 'Socket connection not available. Please try again.'
      setError(errorMsg)
      toast.error(errorMsg)
      return null
    }

    try {
      setIsLoading(true)

      return new Promise<Message | null>((resolve) => {
        // Configure timeout
        const timeoutId = setTimeout(() => {
          setIsLoading(false)
          const timeoutError = 'Message sending timed out. Please try again.'
          setError(timeoutError)
          toast.error(timeoutError)
          resolve(null)
        }, 10000) // 10 second timeout

        // Set up a one-time listener for message confirmation
        socket.once('message_sent', (message: Message) => {
          clearTimeout(timeoutId)
          setIsLoading(false)
          
          // Call the optional callback if provided
          if (onSendMessage) {
            onSendMessage(message)
          }

          resolve(message)
        })

        // Listen for potential errors
        const errorHandler = (err: { message: string }) => {
          clearTimeout(timeoutId)
          setIsLoading(false)
          setError(err.message)
          toast.error(`Failed to send message: ${err.message}`)
          resolve(null)
        }

        socket.once('error', errorHandler)

        // Emit the send_message event to the server
        socket.emit('send_message', params)

        // Return cleanup function for component unmount
        return () => {
          clearTimeout(timeoutId)
          socket.off('message_sent')
          socket.off('error', errorHandler)
        }
      })
    } catch (err) {
      setIsLoading(false)
      const errorMsg = err instanceof Error ? err.message : 'Failed to send message'
      setError(errorMsg)
      toast.error(errorMsg)
      return null
    }
  }, [socket, onSendMessage]);

  return {
    sendMessage,
    isLoading,
    error,
  }
}
