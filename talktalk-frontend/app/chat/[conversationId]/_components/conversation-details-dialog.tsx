'use client'

import { Avatar, AvatarImage } from '@/components/ui/avatar'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Conversation } from '@/types'
import { useEffect, useState, useTransition } from 'react'
import { Pencil, Check, X, Upload, MoreVertical, UserX, Shield, ShieldOff, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { changeUserRole, updateGroupConversation, removeUserFromGroup } from '@/actions/conversation'
import { useSocket } from '@/hooks/use-socket'
import { useConversationUpdate } from '@/hooks/use-conversation-update'
import { useGroupConversation } from '@/hooks/use-group-conversation'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu'
import { leaveGroup } from '@/actions/user/user'


interface ConversationDetailsDialogProps {
  conversation: Conversation
  currentUserId: number
}

export function ConversationDetailsDialog({ conversation, currentUserId }: ConversationDetailsDialogProps) {  const router = useRouter()
  const { socket, isConnected } = useSocket()
  const { updatedConversation } = useConversationUpdate(conversation)
  const { removeUserFromGroup: socketRemoveUser, changeUserRole: socketChangeRole } = useGroupConversation()
  const [isEditing, setIsEditing] = useState(false)
  const [nameInput, setNameInput] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState('')
  const [changingRole, setChangingRole] = useState(false)
  const [isPending, startTransition] = useTransition()
    // Use updatedConversation for real-time updates
  const currentConversation = updatedConversation || conversation
    // Log for debugging purposes and ensure we stay connected
  useEffect(() => {
    if (updatedConversation) {
      console.log('ConversationDetailsDialog received updated conversation:', updatedConversation);
      
      // Make sure we're still joined to the conversation room after updates
      if (socket && isConnected && updatedConversation.id) {
        socket.emit('conversation:join', { conversationId: updatedConversation.id });
      }
    }
  }, [updatedConversation, socket, isConnected])
  
  // Determine if it's a group chat or individual chat
  const isGroupChat = currentConversation?.isGroup || false
    // Get display name and avatar
  const displayName = currentConversation?.name || 'Conversation'
  const displayAvatar = currentConversation?.avatar || '/profile-default.svg'
  
  // Check if current user is owner or admin - will be dynamically updated when role changes
  const isOwner = currentConversation?.ownerId === currentUserId
  const currentUserParticipant = currentConversation?.participants?.find(p => p.userId === currentUserId)
  const userRole = currentUserParticipant?.role || 'MEMBER'
  const isAdmin = userRole === 'ADMIN' || userRole === 'OWNER'
    // Log current user role for debugging
  useEffect(() => {
    console.log(`Current user (${currentUserId}) role in conversation: ${userRole}`);
    
    // Set up specific listener for user role changes that affect the current user
    if (socket && isConnected) {
      const handleUserRoleChange = (data: any) => {
        if (data.targetUserId === currentUserId && data.conversationId === conversation.id) {
          console.log(`Your role has been changed to: ${data.newRole}`);
          // We don't need to do anything here as the useConversationUpdate hook will handle the state update
          toast.info(`Your role has been updated to ${data.newRole.toLowerCase()}`);
        }
      };
      
      socket.on('conversation:role:changed', handleUserRoleChange);
      
      return () => {
        socket.off('conversation:role:changed', handleUserRoleChange);
      };
    }
  }, [currentUserId, userRole, currentConversation?.id, socket, isConnected, conversation.id])
  
  useEffect(() => {
    setNameInput(displayName)
    setAvatarPreview(displayAvatar)
  }, [displayName, displayAvatar])

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size should be less than 5MB')
      return
    }

    setAvatarFile(file)
    
    // Create preview URL
    const url = URL.createObjectURL(file)
    setAvatarPreview(url)
  }
  const handleSubmit = async () => {
    if (!isGroupChat) {
      toast.error('Cannot edit individual conversations')
      setIsEditing(false)
      return
    }
    
    try {
      setIsSubmitting(true)

      // Create form data to handle file upload
      const formData = new FormData()
      formData.append('conversationId', conversation.id.toString())
      
      if (nameInput.trim() !== displayName) {
        formData.append('name', nameInput)
      }
      
      if (avatarFile) {
        formData.append('file', avatarFile) // Use 'file' as the field name to match backend expectation
      }      if (formData.get('name') || formData.get('file')) {
        // Use the server action to update conversation info
        await updateGroupConversation(formData)
        
        // Emit a socket event about the conversation update
        if (socket && isConnected) {
          const updateInfo = {
            conversationId: conversation.id,
            updatedName: nameInput.trim() !== displayName ? nameInput : null,
            avatarUpdated: !!avatarFile
          };
          socket.emit('conversation:update:info', updateInfo);
        }
        
        toast.success('Conversation updated successfully')
        
        // Don't refresh the page - rely on socket updates
      } else {
        toast.info('No changes to save')
      }
      
      setIsEditing(false)
    } catch (error) {
      console.error('Error updating conversation:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to update conversation')
    } finally {
      setIsSubmitting(false)
    }
  }

  const cancelEdit = () => {
    setIsEditing(false)
    setNameInput(displayName)
    setAvatarPreview(displayAvatar)
    setAvatarFile(null)
  }
  // Function to handle role change
  const handleRoleChange = async (targetUserId: number, newRole: string) => {
    try {
      setChangingRole(true)
      
      // First call the server action to update the database
      const result = await changeUserRole(conversation.id, targetUserId, newRole)
      
      if (result.success) {
        // Then use our socket helper function for real-time updates
        await socketChangeRole(conversation.id, targetUserId, newRole)
        
        toast.success(`User role changed to ${newRole.toLowerCase()}`)
        // No need to refresh the page, the conversation update hook will handle UI updates
      } else {
        toast.error(result.message || 'Failed to change user role')
      }
    } catch (error) {
      console.error('Error changing user role:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to change user role')
    } finally {
      setChangingRole(false)
    }
  }// Function to handle removing a user from the group  
  const handleRemoveUser = (targetUserId: number, userName: string) => {
    if (window.confirm(`Are you sure you want to remove ${userName} from this group?`)) {
      startTransition(() => {
        try {
          if (!socket || !isConnected) {
            throw new Error('Socket connection not available')
          }
          
          // Only emit the socket event - the backend will handle the database update
          // and broadcast the conversation:user:removed event to all participants
          socket.emit('conversation:remove:user', { 
            conversationId: conversation.id, 
            userIdToRemove: targetUserId 
          })
          
          // Show a processing message
          toast.success(`Removing ${userName} from the group...`)
          
        } catch (error) {
          console.error('Error removing user from group:', error)
          toast.error(error instanceof Error ? error.message : 'Failed to remove user from group')
        }
      })
    }
  }// Function to handle leaving the group
  const handleLeaveGroup = async () => {
    if (isOwner) {
      const confirmMessage = currentConversation.participants.length > 1 
        ? 'As the owner, leaving will transfer ownership to another member. Are you sure you want to leave this group?'
        : 'You are the only member. Leaving will delete this group. Are you sure?';
      
      if (!window.confirm(confirmMessage)) {
        return;
      }
    } else if (!window.confirm('Are you sure you want to leave this group?')) {
      return;
    }
    
    try {
      setIsLeaving(true);
      
      // First notify through socket that we're leaving
      // This creates the system message "X left the group"
      if (socket && isConnected) {
        console.log(`Emitting conversation:leave for conversation ${currentConversation.id}`);
        socket.emit('conversation:leave', { 
          conversationId: currentConversation.id,
          isActualLeave: true 
        });
      }
      
      // Slight delay to ensure the system message is created before we remove ourselves
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Then call the server action to leave the group in the database
      await leaveGroup(currentConversation.id);
      
      // After server action completes, emit removed:from event to update conversations list
      if (socket && isConnected) {
        console.log(`Emitting conversation:removed:from for conversation ${currentConversation.id}`);
        socket.emit('conversation:removed:from', { 
          conversationId: currentConversation.id,
          removedBy: undefined // Undefined means voluntary leave
        });
      }
      
      // Ensure the client-side conversation list is updated
      setTimeout(() => {
        if (socket && isConnected) {
          socket.emit('conversation:removed:from', { 
            conversationId: currentConversation.id,
            removedBy: undefined // Undefined means voluntary leave
          });
        }
      }, 500);
      
      toast.success('You have left the group');
      
      // Wait before navigating to ensure events are processed
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Use window.location instead of router.push for more immediate effect
      window.location.href = '/chat';
      
      // These won't run after window.location changes, but include as fallback
      router.push('/chat');
      router.refresh();
    } catch (error) {
      console.error('Error leaving group:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to leave the group');
    } finally {
      setIsLeaving(false);
    }
  }
  
  // Function to render role badge
  const getRoleBadge = (role: string) => {
    if (role === 'OWNER') {
      return <Badge variant="default" className="ml-2 bg-amber-500 hover:bg-amber-600">Owner</Badge>
    } else if (role === 'ADMIN') {
      return <Badge variant="outline" className="ml-2 border-blue-500 text-blue-500">Admin</Badge>
    }
    return null;
  }
  
  return (
    <DialogContent className="sm:max-w-[450px]">
      <DialogHeader>
        <DialogTitle>Conversation Details</DialogTitle>
      </DialogHeader>
      
      <div className="flex flex-col items-center py-4">
        <div className="relative group">
          <Avatar className={`h-24 w-24 mb-4 ${isEditing && 'ring-2 ring-primary ring-offset-2'}`}>
            <AvatarImage src={avatarPreview} alt={`${nameInput}'s Avatar`} />
          </Avatar>
          
          {isEditing && isGroupChat && (
            <div className="absolute bottom-5 right-0">
              <label htmlFor="avatar-upload" className="cursor-pointer">
                <div className="bg-primary hover:bg-primary/90 text-white rounded-full p-2 shadow-md transition-all duration-200">
                  <Upload size={16} />
                </div>
                <span className="sr-only">Upload avatar</span>
              </label>
              <input 
                id="avatar-upload" 
                type="file" 
                accept="image/*"
                className="hidden" 
                onChange={handleAvatarChange}
              />
            </div>
          )}
        </div>
        
        {!isEditing ? (
          <div className="flex items-center">
            <h3 className="text-xl font-semibold">{displayName}</h3>
            {isGroupChat && (
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6 ml-2 hover:bg-gray-100 rounded-full" 
                onClick={() => setIsEditing(true)}
                title="Edit conversation"
              >
                <Pencil size={14} />
              </Button>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Input 
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="h-8 text-center font-semibold"
              placeholder="Group name"
              maxLength={50}
            />
            <div className="flex gap-1">
              <Button 
                variant="outline" 
                size="icon" 
                className="h-7 w-7 text-green-600 hover:text-green-700 hover:bg-green-50"
                onClick={handleSubmit}
                disabled={isSubmitting}
                title="Save changes"
              >
                <Check size={14} />
              </Button>
              <Button 
                variant="outline" 
                size="icon" 
                className="h-7 w-7 text-red-600 hover:text-red-700 hover:bg-red-50"
                onClick={cancelEdit}
                disabled={isSubmitting}
                title="Cancel"
              >
                <X size={14} />
              </Button>
            </div>
          </div>
        )}
        
        {isGroupChat && (
          <p className="text-sm text-muted-foreground mt-1">
            {conversation?.participants?.length || 0} participants
          </p>
        )}
      </div>
      
      <Separator />
        <div className="mt-4">
        <h4 className="text-sm font-medium mb-3">Participants</h4>
        <div className="max-h-60 overflow-y-auto space-y-3">
          {currentConversation?.participants?.map((participant) => {
            const isCurrentUser = participant.userId === currentUserId
            const isParticipantOwner = participant.role === 'OWNER'
            // Determine if user can be removed (can't remove yourself or the owner)
            const canRemove = (isOwner || isAdmin) && 
                             !isParticipantOwner && 
                             !isCurrentUser && 
                             participant.userId !== currentConversation.ownerId
            
            return (
              <div key={participant.userId} className="flex items-center space-x-3">
                <Avatar className="h-8 w-8">
                  <AvatarImage 
                    src={participant.user?.avatar || '/profile-default.svg'} 
                    alt={`${participant.user?.name}'s Avatar`}
                  />
                </Avatar>
                <div className="flex items-center flex-1 justify-between">
                  <div>
                    <p className="text-sm font-medium flex items-center">
                      {participant.user?.name} 
                      {isCurrentUser && <span className="ml-1 text-xs text-gray-500">(You)</span>}
                      {participant.role !== 'MEMBER' && getRoleBadge(participant.role)}
                    </p>
                    <p className="text-xs text-muted-foreground">{participant.user?.phoneNumber}</p>
                  </div>
                  
                  {/* Actions dropdown menu - for owners and admins */}
                  {((isOwner && !isParticipantOwner && !isCurrentUser) || canRemove) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-7 w-7"
                          disabled={changingRole || isPending}
                        >
                          <MoreVertical size={16} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {/* Role change options - only for owner */}
                        {isOwner && !isParticipantOwner && !isCurrentUser && (
                          <>
                            {participant.role === 'MEMBER' ? (
                              <DropdownMenuItem 
                                onClick={() => handleRoleChange(participant.userId, 'ADMIN')}
                              >
                                <Shield size={16} className="mr-2" />
                                Make admin
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem 
                                onClick={() => handleRoleChange(participant.userId, 'MEMBER')}
                              >
                                <ShieldOff size={16} className="mr-2" />
                                Remove admin
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                          </>
                        )}
                        
                        {/* Remove user option - for owners and admins */}
                        {canRemove && (
                          <DropdownMenuItem 
                            className="text-red-600 focus:text-red-600"
                            onClick={() => handleRemoveUser(participant.userId, participant.user?.name || 'User')}
                          >
                            <UserX size={16} className="mr-2" />
                            Remove from group
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      
      {/* Leave Group Button */}
      {isGroupChat && (
        <div className="mt-6 flex justify-center">
          <Button
            variant="destructive"
            size="sm"
            className="w-full"
            onClick={handleLeaveGroup}
            disabled={isLeaving}
          >
            <LogOut size={16} className="mr-2" />
            {isLeaving ? 'Leaving...' : 'Leave Group'}
          </Button>
        </div>
      )}
    </DialogContent>
  )
}