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

interface FriendRequestDialogProps {
  friendRequests: Friend[] // Initial friend requests from server
}

export function FriendRequestDialog({ friendRequests: initialFriendRequests }: FriendRequestDialogProps) {
  const { socket, isConnected } = useSocket()
  const { friendRequests, refreshRequests } = useFriendRequests({ socket, isConnected })
  const [requests, setRequests] = useState<Friend[]>(initialFriendRequests)

  // Use the socket-based friend requests when available
  useEffect(() => {
    if (friendRequests && friendRequests.length > 0) {
      setRequests(friendRequests)
    } else if (initialFriendRequests && initialFriendRequests.length > 0) {
      setRequests(initialFriendRequests)
    }
  }, [friendRequests, initialFriendRequests])
  
  const handleAccept = async (requestId: number, participantId: number) => {
    const result = await changeFriendStatus(requestId, 'ACCEPTED')
    await createConversation(participantId)
    
    // Update the local state to remove the accepted request
    setRequests(prev => prev.filter(request => request.id !== requestId))
    
    // Emit socket event for real-time updates
    if (socket && isConnected && result.success) {
      socket.emit('friend:request:status', { 
        requestId, 
        status: 'ACCEPTED', 
        senderId: participantId 
      })
    }
    
    // Refresh requests data
    refreshRequests()
  }

  const handleReject = async (requestId: number, senderId: number) => {
    const result = await changeFriendStatus(requestId, 'REJECTED')
    await deleteFriendRequest(requestId)
    
    // Update the local state to remove the rejected request
    setRequests(prev => prev.filter(request => request.id !== requestId))
    
    // Emit socket event for real-time updates
    if (socket && isConnected && result.success) {
      socket.emit('friend:request:status', { 
        requestId, 
        status: 'REJECTED', 
        senderId 
      })
    }
    
    // Refresh requests data
    refreshRequests()
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Yêu cầu kết bạn</DialogTitle>
      </DialogHeader>      <div className='max-w-[800px]'>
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
                <Button onClick={() => handleAccept(request.id, request.sender.id)}>Chấp nhận</Button>
                <Button variant='secondary' onClick={() => handleReject(request.id, request.sender.id)}>
                  Từ chối
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </DialogContent>
  )
}
