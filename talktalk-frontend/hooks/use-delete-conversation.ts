'use client'

import { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useSocket } from './use-socket'
import { toast } from 'sonner'

export function useDeleteConversation() {
  const [isDeleting, setIsDeleting] = useState(false)
  const { socket, isConnected } = useSocket()
  const router = useRouter()

  const deleteConversation = useCallback(
    async (conversationId: number, displayName: string) => {
      if (!socket || !isConnected) {
        toast.error('Cannot connect to chat server. Please try again later.')
        return false
      }

      setIsDeleting(true)

      return new Promise<boolean>((resolve) => {
        // Set up one-time event listeners for success and failure
        const onSuccess = ({ conversationId: deletedId }: { conversationId: number }) => {
          if (deletedId === conversationId) {
            setIsDeleting(false)
            toast.success(`Conversation with ${displayName} deleted successfully`)
            socket.off('conversation:delete:success', onSuccess)
            socket.off('error', onError)
            router.refresh() // Refresh the UI
            resolve(true)
          }
        }

        const onError = (error: { message: string }) => {
          setIsDeleting(false)
          toast.error(`Failed to delete conversation: ${error.message}`)
          socket.off('conversation:delete:success', onSuccess)
          socket.off('error', onError)
          resolve(false)
        }

        // Register event listeners
        socket.on('conversation:delete:success', onSuccess)
        socket.on('error', onError)

        // Send delete request to server
        socket.emit('conversation:delete', { conversationId })

        // Add a timeout just in case
        setTimeout(() => {
          if (isDeleting) {
            setIsDeleting(false)
            socket.off('conversation:delete:success', onSuccess)
            socket.off('error', onError)
            toast.error('Request timed out. Please try again.')
            resolve(false)
          }
        }, 10000)
      })
    },
    [socket, isConnected, router]
  )

  return {
    deleteConversation,
    isDeleting
  }
}