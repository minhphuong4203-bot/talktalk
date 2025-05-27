'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import type { Message } from '@/types'
import { Socket } from 'socket.io-client'

type SendMessageParams = {
  content: string
  conversationId: number
  mediaAttachments?: any[]
  replyToId?: number
}

type UseSendMessageProps = {
  socket?: Socket | null
  onSendMessage?: (message: Message) => void
}

export function useSendMessage({ socket, onSendMessage }: UseSendMessageProps = {}) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sendMessage = async (params: SendMessageParams) => {
    setError(null)

    if (!socket) {
      const errorMsg = 'Socket not initialized'
      setError(errorMsg)
      toast.error(errorMsg)
      return null
    }

    if (!socket.connected) {
      const errorMsg = 'Not connected to server - please check your internet connection'
      setError(errorMsg)
      toast.error(errorMsg)
      return null
    }

    setIsLoading(true)

    return new Promise<Message | null>(resolve => {
      // Create handlers outside of event attachment so we can properly remove them
      const handleMessageSent = (message: Message) => {
        clearTimeout(timeoutId)
        socket.off('message:receive', handleMessageSent)
        socket.off('error', handleError)
        setIsLoading(false)
        if (onSendMessage) onSendMessage(message)
        resolve(message)
      }

      const handleError = (err: { message: string }) => {
        clearTimeout(timeoutId)
        socket.off('message:receive', handleMessageSent)
        socket.off('error', handleError)
        setIsLoading(false)
        setError(err.message)
        toast.error(`Send error: ${err.message}`)
        resolve(null)
      }

      // Set a timeout to prevent hanging if no response comes back
      const timeoutId = setTimeout(() => {
        socket.off('message:receive', handleMessageSent)
        socket.off('error', handleError)
        setIsLoading(false)
        const errorMsg = 'Message sending timed out - please check your connection'
        setError(errorMsg)
        toast.error(errorMsg)
        resolve(null)
      }, 15000) // Increased timeout to 15 seconds

      // Attach our handlers
      socket.on('message:receive', handleMessageSent)
      socket.on('error', handleError)

      // Send the message
      socket.emit('message:send', params)
    })
  }

  return { sendMessage, isLoading, error }
}
