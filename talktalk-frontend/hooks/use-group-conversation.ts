import { useSocket } from './use-socket'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export const useGroupConversation = () => {
  const { socket, isConnected } = useSocket()
  const router = useRouter()
    const leaveGroup = async (conversationId: number) => {
    if (!socket || !isConnected) return false

    try {
      // This hook function now focuses only on ensuring the conversation is properly
      // removed from the client-side conversation list as an additional safety measure
      
      // First, make sure the conversation is removed from the list
      socket.emit('conversation:removed:from', { 
        conversationId,
        removedBy: undefined // undefined means voluntary leave
      })
      
      // Double-check after a delay to make sure it's really gone
      setTimeout(() => {
        socket?.emit('conversation:removed:from', { conversationId })
      }, 1000)
      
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
      // Emit the notify event instead of the original event to avoid creating duplicate database entries
      // This will be used to broadcast real-time updates without creating a new database entry
      socket.emit('conversation:add:user:notify', { 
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
  
  const changeUserRole = async (conversationId: number, targetUserId: number, newRole: string) => {
    if (!socket || !isConnected) return false

    try {
      // Emit the role change notify event
      socket.emit('conversation:change:role:notify', { 
        conversationId, 
        targetUserId,
        newRole
      })
      
      return true
    } catch (error) {
      console.error('Error changing user role via socket:', error)
      toast.error('Failed to notify role change')
      return false
    }
  }
  const notifyGroupCreation = async (conversationId: number, participantIds: number[]) => {
    if (!socket || !isConnected) return false

    try {
      // Emit the group creation event to notify participants
      socket.emit('conversation:group:created', { 
        conversationId, 
        participantIds 
      })
      
      return true
    } catch (error) {
      console.error('Error notifying group creation:', error)
      toast.error('Failed to notify about group creation')
      return false
    }
  }

  return {
    leaveGroup,
    joinConversation,
    leaveConversationRoom,
    removeUserFromGroup,
    addUserToGroup,
    changeUserRole,
    notifyGroupCreation
  }
}
