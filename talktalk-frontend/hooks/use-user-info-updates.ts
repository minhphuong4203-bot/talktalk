'use client'

import { useSocket } from './use-socket'
import { useEffect } from 'react'
import { toast } from 'sonner'

interface UserInfoUpdate {
  userId: number
  name: string
  bio?: string
  avatar?: string
}

interface UseUserInfoUpdatesProps {
  onUserInfoUpdated?: (userInfo: UserInfoUpdate) => void
}

export function useUserInfoUpdates({ onUserInfoUpdated }: UseUserInfoUpdatesProps = {}) {
  const { socket } = useSocket()

  useEffect(() => {
    if (!socket) return

    // Listen for user info updates from other users
    const handleUserInfoUpdated = (userInfo: UserInfoUpdate) => {
      console.log('User info updated:', userInfo)
      
      // Call the optional callback
      if (onUserInfoUpdated) {
        onUserInfoUpdated(userInfo)
      }
    }

    // Listen for successful user info updates (for the current user)
    const handleUserInfoUpdateSuccess = (userInfo: UserInfoUpdate) => {
      console.log('User info update successful:', userInfo)
    }

    // Listen for successful avatar updates (for the current user)
    const handleUserAvatarUpdateSuccess = (userInfo: UserInfoUpdate) => {
      console.log('User avatar update successful:', userInfo)
    }

    socket.on('user:info:updated', handleUserInfoUpdated)
    socket.on('user:info:update:success', handleUserInfoUpdateSuccess)
    socket.on('user:avatar:update:success', handleUserAvatarUpdateSuccess)

    return () => {
      socket.off('user:info:updated', handleUserInfoUpdated)
      socket.off('user:info:update:success', handleUserInfoUpdateSuccess)
      socket.off('user:avatar:update:success', handleUserAvatarUpdateSuccess)
    }
  }, [socket, onUserInfoUpdated])
}
