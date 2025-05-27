'use client'

import { useState, useCallback } from 'react'
import { toast } from 'sonner'
import type { Message } from '@/types'
import { Socket } from 'socket.io-client'

type ReplyMessageParams = {
  content: string
  conversationId: number
  replyToId: number
  mediaAttachments?: any[]
}

type UseReplyMessageProps = {
  socket?: Socket | null
  onReplyMessage?: (message: Message) => void
  replyTo: Message | null
  setReplyTo: (message: Message | null) => void
}

// Main hook for reply message functionality
export function useReplyMessage({
  socket,
  onReplyMessage,
  replyTo,
  setReplyTo,
}: UseReplyMessageProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const clearReply = useCallback(() => {
    setReplyTo(null)
  }, [setReplyTo])

  const replyToMessage = useCallback(
    async (params: ReplyMessageParams) => {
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
        const timeoutId = setTimeout(() => {
          socket.off('message_sent')
          socket.off('error')
          setIsLoading(false)
          const errorMsg = 'Reply message sending timed out - please check your connection'
          setError(errorMsg)
          toast.error(errorMsg)
          resolve(null)
        }, 15000) // Increased timeout to 15 seconds

        socket.once('message_sent', (message: Message) => {
          clearTimeout(timeoutId)
          setIsLoading(false)
          clearReply() // Clear the reply target after sending
          if (onReplyMessage) onReplyMessage(message)
          resolve(message)
        })

        socket.once('error', (err: { message: string }) => {
          clearTimeout(timeoutId)
          setIsLoading(false)
          setError(err.message)
          toast.error(`Reply error: ${err.message}`)
          resolve(null)
        })

        socket.emit('send_message', params)
      })
    },
    [socket, onReplyMessage, clearReply]
  )

  return {
    replyTo,
    setReplyTo,
    clearReply,
    replyToMessage,
    isLoading,
    error,
  }
}
