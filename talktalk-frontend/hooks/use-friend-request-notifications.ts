'use client'

import { useState, useEffect } from 'react'
import { Socket } from 'socket.io-client'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

interface UseFriendRequestNotificationsProps {
  socket?: Socket | null
  isConnected: boolean
}

/**
 * Hook to handle notifications for friend request acceptances and rejections
 * This is used by the sender of friend requests to get updates when their requests
 * are accepted or rejected
 */
export function useFriendRequestNotifications({
  socket,
  isConnected
}: UseFriendRequestNotificationsProps) {
  const router = useRouter()
  const [latestAcceptedRequest, setLatestAcceptedRequest] = useState<{ requestId: number, receiverId: number } | null>(null)
  
  useEffect(() => {
    if (!socket || !isConnected) return
    
    // Handler for when someone accepts your friend request
    const handleRequestAccepted = (data: { requestId: number, senderId: number, receiverId: number }) => {
      console.log('Your friend request was accepted:', data)
      
      // Save the latest accepted request
      setLatestAcceptedRequest({ 
        requestId: data.requestId, 
        receiverId: data.receiverId 
      })
      
      // Show a notification
      toast.success('Yêu cầu kết bạn của bạn đã được chấp nhận!', {
        action: {
          label: 'Xem hội thoại',
          onClick: () => {
            // Navigate to the conversation with this user
            router.push(`/chat/conversations`);
          }
        }
      })
      
      // Refresh the page to show new conversations
      router.refresh()
    }
    
    // Handler for when someone rejects your friend request
    const handleRequestRejected = (data: { requestId: number, senderId: number, receiverId: number }) => {
      console.log('Your friend request was rejected:', data)
      
      // We can show a subtle notification or just silently handle it
      toast('Yêu cầu kết bạn đã bị từ chối', { 
        duration: 3000
      })
    }
    
    // Clean up any existing listeners to prevent duplicates
    socket.off('friend:request:accepted')
    socket.off('friend:request:rejected')
    
    // Register event listeners
    socket.on('friend:request:accepted', handleRequestAccepted)
    socket.on('friend:request:rejected', handleRequestRejected)
    
    // Cleanup function
    return () => {
      socket.off('friend:request:accepted', handleRequestAccepted)
      socket.off('friend:request:rejected', handleRequestRejected)
    }
  }, [socket, isConnected, router])
  
  return { latestAcceptedRequest }
}
