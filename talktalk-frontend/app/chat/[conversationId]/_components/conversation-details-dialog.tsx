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
import { useEffect, useState } from 'react'
import { Pencil, Check, X, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { updateGroupConversation } from '@/actions/conversation'

interface ConversationDetailsDialogProps {
  conversation: Conversation
  currentUserId: number
}

export function ConversationDetailsDialog({ conversation, currentUserId }: ConversationDetailsDialogProps) {
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)
  const [nameInput, setNameInput] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState('')
  
  // Determine if it's a group chat or individual chat
  const isGroupChat = conversation?.isGroup || false
  
  // Get display name and avatar
  const displayName = conversation?.name || 'Conversation'
  const displayAvatar = conversation?.avatar || '/profile-default.svg'
  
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
      }

      if (formData.get('name') || formData.get('file')) {
        // Use the server action to update conversation info
        await updateGroupConversation(formData)
        toast.success('Conversation updated successfully')
        
        // Refresh the page to show updated info
        router.refresh()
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
  
  return (
    <DialogContent className="sm:max-w-[800px]">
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
          {conversation?.participants?.map((participant) => {
            const isCurrentUser = participant.userId === currentUserId
            return (
              <div key={participant.userId} className="flex items-center space-x-3">
                <Avatar className="h-8 w-8">
                  <AvatarImage 
                    src={participant.user?.avatar || '/profile-default.svg'} 
                    alt={`${participant.user?.name}'s Avatar`}
                  />
                </Avatar>
                <div>
                  <p className="text-sm font-medium">
                    {participant.user?.name} {isCurrentUser && '(You)'}
                  </p>
                  <p className="text-xs text-muted-foreground">{participant.user?.phoneNumber}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </DialogContent>
  )
}