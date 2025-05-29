'use client'

import { useState, useTransition, useEffect } from 'react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { User } from '@/types'
import { getMyFriends } from '@/actions/user/friend'
import { addUserToGroup as addUserAction, getConversationById } from '@/actions/conversation'
import { useGroupConversation } from '@/hooks/use-group-conversation'
import { useConversationUpdate } from '@/hooks/use-conversation-update'
import { Conversation } from '@/types'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { UserPlus } from 'lucide-react'

interface AddFriendToGroupDialogProps {
  conversationId: number
  conversation: Conversation
}

export function AddFriendToGroupDialog({ conversationId, conversation }: AddFriendToGroupDialogProps) {
  const router = useRouter()
  const { addUserToGroup } = useGroupConversation()
  const { updatedConversation } = useConversationUpdate(conversation)
  const [open, setOpen] = useState(false)
  const [friends, setFriends] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [isPending, startTransition] = useTransition()

  // Fetch friends when dialog opens
  const handleOpenChange = (open: boolean) => {
    setOpen(open)
    if (open) {
      fetchFriendsNotInGroup()
    } else {
      setSearchQuery('')
    }
  }
  const fetchFriendsNotInGroup = async () => {
    setIsLoading(true)
    try {
      // Get all friends
      const friendsResponse = await getMyFriends()
      
      if (friendsResponse.success) {
        // Use the updated conversation data from the hook if available
        const currentConversation = updatedConversation || conversation
        
        // Get all participant user IDs from the conversation
        const participantIds = currentConversation.participants.map(
          participant => participant.userId
        )
        
        // Filter out friends who are already participants and ensure unique IDs
        const availableFriends = friendsResponse.data.filter(
          friend => !participantIds.includes(friend.id)
        )
        
        // Create a Map to remove any potential duplicates by ID
        const uniqueFriends = Array.from(
          new Map(availableFriends.map(friend => [friend.id, friend])).values()
        )
        
        setFriends(uniqueFriends)
        
        // Log for debugging
        console.log('Available friends to add:', uniqueFriends.length)
      }
    } catch (error) {
      console.error('Error fetching friends:', error)
      toast.error('Failed to fetch friends')
    } finally {
      setIsLoading(false)
    }
  }  
  const handleAddToGroup = async (friendId: number) => {
    startTransition(async () => {
      try {
        // Call the server action to add user to the database
        const { success, message } = await addUserAction(conversationId, friendId)
        
        // If successful, emit socket event for real-time notification without database duplication
        if (success) {
          await addUserToGroup(conversationId, friendId)
          
          toast.success('Friend added to group successfully!')
          
          // Remove this friend from the available friends list
          setFriends(prevFriends => prevFriends.filter(f => f.id !== friendId))
          
          // Close the dialog if there are no more friends to add
          if (friends.length <= 1) {
            setOpen(false)
          }
        } else {
          toast.error(message || 'Failed to add friend to group')
        }
      } catch (error) {
        console.error('Error adding friend to group:', error)
        toast.error('Failed to add friend to group')
      }
    })
  }

  // Re-fetch friends list when conversation participants change
  useEffect(() => {
    if (open && updatedConversation) {
      fetchFriendsNotInGroup()
    }
  }, [updatedConversation?.participants?.length, open])

  // Filter friends based on search query
  const filteredFriends = searchQuery
    ? friends.filter(
        friend =>
          friend.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (friend.phoneNumber && friend.phoneNumber.includes(searchQuery))
      )
    : friends

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full hover:bg-gray-100"
          title="Add friend to group"
        >
          <UserPlus size={16} />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add friend to group</DialogTitle>
        </DialogHeader>

        <div className="mt-4 space-y-4">
          {/* Search box */}
          <Input
            placeholder="Search friends..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="border rounded-md px-3 py-2"
          />

          {/* Friends list */}
          <div className="max-h-[300px] overflow-y-auto space-y-2">
            {isLoading ? (
              <p className="text-center py-4 text-muted-foreground">Loading...</p>
            ) : filteredFriends.length === 0 ? (
              <p className="text-center py-4 text-muted-foreground">
                {searchQuery 
                  ? 'No matching friends found' 
                  : 'All your friends are already in this group or you have no friends to add'}
              </p>
            ) : (
              filteredFriends.map(friend => (
                <div
                  key={friend.id}
                  className="flex items-center justify-between p-2 hover:bg-gray-50 rounded-md"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={friend.avatar || '/profile-default.svg'} alt={friend.name} />
                    </Avatar>
                    <div>
                      <p className="font-medium">{friend.name}</p>
                      <p className="text-sm text-gray-500">{friend.phoneNumber}</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleAddToGroup(friend.id)}
                    disabled={isPending}
                  >
                    Add
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}