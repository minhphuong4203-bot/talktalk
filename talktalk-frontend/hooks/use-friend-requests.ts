'use client'

import { useState, useEffect } from 'react'
import { Socket } from 'socket.io-client'
import { Friend } from '@/types'
import { getFriendRequests } from '@/actions/user/friend'

interface UseFriendRequestsProps {
  socket?: Socket | null
  isConnected: boolean
}

/**
 * Hook to handle friend request notifications and state
 */
export function useFriendRequests({ socket, isConnected }: UseFriendRequestsProps) {
  const [friendRequests, setFriendRequests] = useState<Friend[]>([])
  const [pendingCount, setPendingCount] = useState<number>(0)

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
    }

    // Load initial data
    loadFriendRequests()
    
    // Clean up any existing listeners to prevent duplicates
    socket.off('friend:request')
    socket.off('friend:request:accepted') 
    socket.off('friend:request:rejected')
    
    // Register socket event listeners
    socket.on('friend:request', handleNewFriendRequest)
    socket.on('friend:request:accepted', handleFriendRequestAccepted)
    socket.on('friend:request:rejected', handleFriendRequestAccepted) // Same handler as the filter logic is the same

    // Cleanup function
    return () => {
      socket.off('friend:request', handleNewFriendRequest)
      socket.off('friend:request:accepted', handleFriendRequestAccepted)
      socket.off('friend:request:rejected', handleFriendRequestAccepted)
    }
  }, [socket, isConnected])

  return {
    friendRequests,
    pendingCount,
    refreshRequests: loadFriendRequests,
  }
}
