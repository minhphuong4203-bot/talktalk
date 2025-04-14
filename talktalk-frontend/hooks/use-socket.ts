'use client'

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import { useRouter } from 'next/navigation'
import envConfig from '@/config/env-config'
import { toast } from 'sonner'

interface UseSocketProps {
  accessToken?: string
  enabled?: boolean
}

export function useSocket({ accessToken, enabled = true }: UseSocketProps = {}) {
  const [isConnected, setIsConnected] = useState(false)
  const [userId, setUserId] = useState<number | null>(null)
  const socketRef = useRef<Socket | null>(null)
  const router = useRouter()

  useEffect(() => {
    // Only attempt to connect if we have a token and enabled is true
    if (!accessToken || !enabled) {
      return
    }

    // Use the dedicated socket URL from environment config
    const socketUrl = envConfig.NEXT_PUBLIC_SOCKET_URL
    console.log('Connecting socket to:', socketUrl)

    // Create socket connection
    const socket = io(socketUrl, {
      transports: ['websocket', 'polling'],  // Try websocket first, fallback to polling
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
      withCredentials: true,
    })

    // Connection events
    socket.on('connect', () => {
      console.log('Socket connected!')
      setIsConnected(true)
      
      // Authenticate with the server
      socket.emit('authenticate', accessToken)
    })

    socket.on('authenticated', (data: { userId: number }) => {
      console.log('Socket authenticated:', data)
      setUserId(data.userId)
    })

    socket.on('auth_error', (error) => {
      console.error('Socket authentication error:', error)
      toast.error('Authentication failed, reconnecting...')
    })

    // Disconnection events
    socket.on('disconnect', () => {
      console.log('Socket disconnected')
      setIsConnected(false)
    })

    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error)
      toast.error('Connection error, trying to reconnect...')
      setIsConnected(false)
    })

    // Save socket reference
    socketRef.current = socket

    // Cleanup on unmount
    return () => {
      if (socket && socket.connected) {
        console.log('Closing socket connection')
        socket.disconnect()
        socketRef.current = null
        setIsConnected(false)
        setUserId(null)
      }
    }
  }, [accessToken, enabled])

  return {
    socket: socketRef.current,
    isConnected,
    userId,
  }
}