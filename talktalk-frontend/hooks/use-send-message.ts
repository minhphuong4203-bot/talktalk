'use client'

import { useState, useCallback } from 'react'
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

  const sendMessage = useCallback(
    async (params: SendMessageParams) => {
      setError(null)

      if (!socket?.connected) {
        const errorMsg = 'Socket not connected'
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
          setError('Message sending timed out')
          toast.error('Message sending timed out')
          resolve(null)
        }, 10000)

        socket.once('message_sent', (message: Message) => {
          clearTimeout(timeoutId)
          setIsLoading(false)
          if (onSendMessage) onSendMessage(message)
          resolve(message)
        })

        socket.once('error', (err: { message: string }) => {
          clearTimeout(timeoutId)
          setIsLoading(false)
          setError(err.message)
          toast.error(`Send error: ${err.message}`)
          resolve(null)
        })

        socket.emit('send_message', params)
      })
    },
    [socket, onSendMessage]
  )

  return { sendMessage, isLoading, error }
}
