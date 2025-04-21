'use client'

import { DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Friend } from '@/types'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { changeFriendStatus, deleteFriendRequest } from '@/actions/user/friend'
import { createConversation } from '@/actions/conversation'

interface FriendRequestDialogProps {
  friendRequests: Friend[]
}

export function FriendRequestDialog({ friendRequests }: FriendRequestDialogProps) {
  const handleAccept = async (requestId: number, participantId: number) => {
    await changeFriendStatus(requestId, 'ACCEPTED')
    await createConversation(participantId)
  }

  const handleReject = async (requestId: number) => {
    await changeFriendStatus(requestId, 'REJECTED')
    await deleteFriendRequest(requestId)
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Yêu cầu kết bạn</DialogTitle>
      </DialogHeader>

      <div className='max-w-[800px]'>
        {friendRequests?.map(request => (
          <div key={request.id} className='flex items-center justify-between'>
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
              <Button variant='secondary' onClick={() => handleReject(request.id)}>
                Từ chối
              </Button>
            </div>
          </div>
        ))}
      </div>
    </DialogContent>
  )
}
