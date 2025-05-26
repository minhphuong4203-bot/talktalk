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
  
  const removeUserFromGroup = async (conversationId: number, userIdToRemove: number) => {
    if (!socket || !isConnected) return false

    try {
      // Emit the remove user event
      socket.emit('conversation:remove:user', { 
        conversationId, 
        userIdToRemove 
      })
      
      return true
    } catch (error) {
      console.error('Error removing user from group:', error)
      toast.error('Failed to remove user from group')
      return false
    }
  }

  const addUserToGroup = async (conversationId: number, userIdToAdd: number) => {
    if (!socket || !isConnected) return false

    try {
      // Emit the add user event
      socket.emit('conversation:add:user', { 
        conversationId, 
        userIdToAdd 
      })
      
      return true
    } catch (error) {
      console.error('Error adding user to group:', error)
      toast.error('Failed to add user to group')
      return false
    }
  }

  return {
    leaveGroup,
    joinConversation,
    leaveConversationRoom,
    removeUserFromGroup,
    addUserToGroup
  }
}
