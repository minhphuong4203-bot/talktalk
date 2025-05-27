'use client'

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import envConfig from '@/config/env-config'
import { useAuthStore } from '@/stores/authStore'

export function useSocket() {
  const [isConnected, setIsConnected] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const accessToken = useAuthStore(state => state.accessToken)
  const isInitializedRef = useRef(false)

  useEffect(() => {
    if (!accessToken) {
      // If no token, disconnect existing socket
      if (socketRef.current) {
        socketRef.current.disconnect()
        socketRef.current = null
        setIsConnected(false)
      }
      return
    }

    // Only create new socket if we don't have one or if this is the first time
    if (!socketRef.current || !isInitializedRef.current) {
      const socketUrl = envConfig.NEXT_PUBLIC_SOCKET_URL
      const socket = io(socketUrl, {
        extraHeaders: {
          Authorization: `Bearer ${accessToken}`,
        },
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      })

      socketRef.current = socket
      isInitializedRef.current = true

      // Connection events
      socket.on('connect', () => {
        console.log('Socket connected!')
        setIsConnected(true)
      })

      socket.on('authenticated', () => {
        console.log('Socket Authenticated!')
      })

      socket.on('disconnect', reason => {
        console.log('Socket disconnected:', reason)
        setIsConnected(false)
      })

      socket.on('connect_error', (error) => {
        console.error('Socket connection error:', error)
        setIsConnected(false)
      })

      return () => {
        socket.disconnect()
        socket.off('connect')
        socket.off('authenticated')
        socket.off('disconnect')
        socket.off('connect_error')
        isInitializedRef.current = false
      }
    }
  }, [accessToken])

  return {
    socket: socketRef.current,
    isConnected,
  }
}
