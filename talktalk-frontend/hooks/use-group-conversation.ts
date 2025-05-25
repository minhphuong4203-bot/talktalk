import { useSocket } from './use-socket'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export const useGroupConversation = () => {
  const { socket, isConnected } = useSocket()
  const router = useRouter()

  const leaveGroup = async (conversationId: number) => {
    if (!socket || !isConnected) return false

    try {
      // Emit the leave event with isActualLeave flag set to true
      socket.emit('conversation:leave', { conversationId, isActualLeave: true })

      // Navigate back to chat list
      router.push('/chat')
      router.refresh()

      return true
    } catch (error) {
      console.error('Error leaving group:', error)
      toast.error('Failed to leave group')
      return false
    }
  }

  const joinConversation = (conversationId: number) => {
    if (!socket || !isConnected) return
    socket.emit('conversation:join', { conversationId })
  }

  const leaveConversationRoom = (conversationId: number) => {
    if (!socket || !isConnected) return
    // When just navigating away, set isActualLeave to false
    socket.emit('conversation:leave', { conversationId, isActualLeave: false })
  }

  return {
    leaveGroup,
    joinConversation,
    leaveConversationRoom,
  }
}
