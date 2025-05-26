import { useState } from 'react'
import { useSocket } from './use-socket'
import { forwardMessage } from '@/actions/message'
import { toast } from 'sonner'

export const useForwardMessage = () => {
  const [isLoading, setIsLoading] = useState(false)
  const { socket, isConnected } = useSocket()

  const handleForward = async (messageId: number, conversationId: number) => {
    try {
      setIsLoading(true)

      // Call the API to forward the message
      const response = await forwardMessage({
        messageId,
        conversationId,
      })

      if (response.success) {
        // Emit socket event for real-time updates
        if (socket && isConnected) {
          socket.emit('message:forward', {
            messageId,
            conversationId,
          })
        }

        toast.success('Message forwarded successfully')
        return true
      } else {
        toast.error('Failed to forward message')
        return false
      }
    } catch (error) {
      console.error('Forward message error:', error)
      toast.error('Failed to forward message')
      return false
    } finally {
      setIsLoading(false)
    }
  }

  return {
    handleForward,
    isLoading,
  }
}
