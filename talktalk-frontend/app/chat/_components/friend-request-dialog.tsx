'use client'

import { useState, useEffect } from 'react'
import { DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Friend } from '@/types'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { changeFriendStatus, deleteFriendRequest } from '@/actions/user/friend'
import { createConversation } from '@/actions/conversation'
import { useSocket } from '@/hooks/use-socket'
import { useFriendRequests } from '@/hooks/use-friend-requests'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

interface FriendRequestDialogProps {
  friendRequests: Friend[] // Initial friend requests from server
}

export function FriendRequestDialog({ friendRequests: initialFriendRequests }: FriendRequestDialogProps) {
  const { socket, isConnected } = useSocket()
  const { friendRequests, refreshRequests } = useFriendRequests({ socket, isConnected })
  const [requests, setRequests] = useState<Friend[]>(initialFriendRequests)
  const [processingIds, setProcessingIds] = useState<Record<number, boolean>>({})
  const router = useRouter()

  // Use the socket-based friend requests when available
  useEffect(() => {
    if (friendRequests && friendRequests.length > 0) {
      setRequests(friendRequests)
    } else if (initialFriendRequests && initialFriendRequests.length > 0) {
      setRequests(initialFriendRequests)
    }
  }, [friendRequests, initialFriendRequests])
    const handleAccept = async (requestId: number, participantId: number) => {
    try {
      // Set this request as processing to prevent duplicate clicks
      setProcessingIds(prev => ({ ...prev, [requestId]: true }))
      
      // Update the friend request status in the database
      const result = await changeFriendStatus(requestId, 'ACCEPTED')
      
      if (result.success) {
        // Create a conversation with this new friend
        const conversationResult = await createConversation(participantId)
        
        if (conversationResult.success) {
          console.log('Conversation created successfully:', conversationResult.data)
        } else {
          console.error('Failed to create conversation:', conversationResult.message)
          toast.error('Không thể tạo cuộc trò chuyện')
        }
      }
      
      // Update the local state to remove the accepted request
      setRequests(prev => prev.filter(request => request.id !== requestId))
      
      // Emit socket event for real-time updates to notify the sender
      if (socket && isConnected && result.success) {
        socket.emit('friend:request:status', { 
          requestId, 
          status: 'ACCEPTED', 
          senderId: participantId 
        })
        
        console.log('Emitted friend:request:status event with ACCEPTED status', { 
          requestId, status: 'ACCEPTED', senderId: participantId 
        })
      }
        // Refresh requests data
      refreshRequests()
      
      // Refresh the page to show the new conversation immediately
      router.refresh()
      
      toast.success('Đã chấp nhận yêu cầu kết bạn!')
    } catch (error) {
      console.error('Error accepting friend request:', error)
      toast.error('Không thể chấp nhận yêu cầu kết bạn')
    } finally {
      // Remove from processing state
      setProcessingIds(prev => {
        const updated = { ...prev }
        delete updated[requestId]
        return updated
      })
    }
  }

  const handleReject = async (requestId: number, senderId: number) => {
    try {
      // Set this request as processing to prevent duplicate clicks
      setProcessingIds(prev => ({ ...prev, [requestId]: true }))
      
      // Update the friend request status in the database
      const result = await changeFriendStatus(requestId, 'REJECTED')
      
      // Delete the friend request
      await deleteFriendRequest(requestId)
      
      // Update the local state to remove the rejected request
      setRequests(prev => prev.filter(request => request.id !== requestId))
      
      // Emit socket event for real-time updates to notify the sender
      if (socket && isConnected && result.success) {
        socket.emit('friend:request:status', { 
          requestId, 
          status: 'REJECTED', 
          senderId 
        })
        
        console.log('Emitted friend:request:status event with REJECTED status', {
          requestId, status: 'REJECTED', senderId
        })
      }
      
      // Refresh requests data
      refreshRequests()
      toast.success('Đã từ chối yêu cầu kết bạn')
    } catch (error) {
      console.error('Error rejecting friend request:', error)
      toast.error('Không thể từ chối yêu cầu kết bạn')
    } finally {
      // Remove from processing state
      setProcessingIds(prev => {
        const updated = { ...prev }
        delete updated[requestId]
        return updated
      })
    }
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Yêu cầu kết bạn</DialogTitle>
      </DialogHeader>
      <div className='max-w-[800px]'>
        {requests?.length === 0 ? (
          <div className="py-4 text-center text-gray-500">
            Không có yêu cầu kết bạn nào
          </div>
        ) : (
          requests?.map(request => (
            <div key={request.id} className='flex items-center justify-between my-2 p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded'>
              <div className='flex items-center gap-3'>
                <Avatar>
                  <AvatarImage
                    src={request.sender?.avatar || './profile-default.svg'}
                    alt='User Avatar'
                  />
                </Avatar>
                <div>
                  <p className='font-medium'>{request.sender.name}</p>
                  <p className='text-sm text-gray-500'>{request.sender.phoneNumber}</p>
                </div>
              </div>
              <div className='flex items-center gap-2'>
                <Button 
                  onClick={() => handleAccept(request.id, request.sender.id)}
                  disabled={processingIds[request.id]}
                >
                  {processingIds[request.id] ? 'Đang xử lý...' : 'Chấp nhận'}
                </Button>
                <Button 
                  variant='secondary' 
                  onClick={() => handleReject(request.id, request.sender.id)}
                  disabled={processingIds[request.id]}
                >
                  {processingIds[request.id] ? 'Đang xử lý...' : 'Từ chối'}
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </DialogContent>
  )
}
