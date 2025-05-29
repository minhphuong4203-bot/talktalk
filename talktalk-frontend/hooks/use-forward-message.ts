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
        // Notify other clients without creating a new message via socket
        // The socket.emit is removed since the message is already created by the API
        // We can optionally notify others about the successful forwarding
        if (socket && isConnected) {
          socket.emit('message:forward:notify', {
            messageId: response.data?.id,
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
