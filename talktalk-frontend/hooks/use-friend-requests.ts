'use client'

import { useState, useEffect } from 'react'
import { Socket } from 'socket.io-client'
import { Friend } from '@/types'
import { getFriendRequests } from '@/actions/user/friend'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

interface UseFriendRequestsProps {
  socket?: Socket | null
  isConnected: boolean
  showNotifications?: boolean
}

/**
 * Hook to handle friend request notifications and state
 */
export function useFriendRequests({ 
  socket, 
  isConnected, 
  showNotifications = false 
}: UseFriendRequestsProps) {
  const router = useRouter()
  const [friendRequests, setFriendRequests] = useState<Friend[]>([])
  const [pendingCount, setPendingCount] = useState<number>(0)
  const [latestAcceptedRequest, setLatestAcceptedRequest] = useState<{ requestId: number, receiverId: number } | null>(null)

  // Load initial friend requests
  const loadFriendRequests = async () => {
    try {
      const { data, success } = await getFriendRequests()
      if (success && data) {
        setFriendRequests(data)
        setPendingCount(data.length)
      }
    } catch (error) {
      console.error('Error loading friend requests:', error)
    }
  }
    // Listen for new friend requests via socket
  useEffect(() => {
    if (!socket || !isConnected) return

    const handleNewFriendRequest = (data: Friend) => {
      setFriendRequests(prev => {
        // Check if this request already exists
        const exists = prev.some(request => request.id === data.id)
        if (exists) return prev

        // Add the new request
        const updated = [...prev, data]
        setPendingCount(updated.length)
        return updated
      })
    }
      const handleFriendRequestAccepted = (data: { requestId: number, senderId: number, receiverId?: number } | number) => {
      // Handle both old and new data format for backward compatibility
      const requestId = typeof data === 'number' ? data : data.requestId
      console.log('Handling friend request accepted/rejected:', data)
      
      setFriendRequests(prev => {
        const updated = prev.filter(request => request.id !== requestId)
        setPendingCount(updated.length)
        return updated
      })
      
      // Also refresh the page to update conversations list
      if (router) {
        router.refresh()
      }
    }
    
    // Add handlers for receiving notifications about our sent requests
    const handleMyRequestAccepted = (data: { requestId: number, senderId: number, receiverId: number }) => {
      console.log('Your friend request was accepted:', data)
      
      if (showNotifications) {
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
    }
    
    // Handler for when someone rejects your friend request
    const handleMyRequestRejected = (data: { requestId: number, senderId: number, receiverId: number }) => {
      if (showNotifications) {
        console.log('Your friend request was rejected:', data)
        
        // We can show a subtle notification or just silently handle it
        toast('Yêu cầu kết bạn đã bị từ chối', { 
          duration: 3000
        })
      }
    }

    // Load initial data
    loadFriendRequests()
    
    // Clean up any existing listeners to prevent duplicates
    socket.off('friend:request')
    socket.off('friend:request:accepted') 
    socket.off('friend:request:rejected')
    
    // Register socket event listeners for received requests
    socket.on('friend:request', handleNewFriendRequest)
    socket.on('friend:request:accepted', handleFriendRequestAccepted)
    socket.on('friend:request:rejected', handleFriendRequestAccepted) // Same handler as the filter logic is the same
    
    // Register socket event listeners for our sent requests
    if (showNotifications) {
      socket.on('friend:request:accepted', handleMyRequestAccepted)
      socket.on('friend:request:rejected', handleMyRequestRejected)
    }

    // Cleanup function
    return () => {
      socket.off('friend:request', handleNewFriendRequest)
      socket.off('friend:request:accepted', handleFriendRequestAccepted)
      socket.off('friend:request:rejected', handleFriendRequestAccepted)
      
      if (showNotifications) {
        socket.off('friend:request:accepted', handleMyRequestAccepted)
        socket.off('friend:request:rejected', handleMyRequestRejected)
      }
    }
  }, [socket, isConnected, showNotifications, router])
  return {
    friendRequests,
    pendingCount,
    refreshRequests: loadFriendRequests,
    latestAcceptedRequest,
  }
}
