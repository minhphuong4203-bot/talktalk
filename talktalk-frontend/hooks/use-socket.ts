'use client'

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import envConfig from '@/config/env-config'
import { useAuthStore } from '@/stores/authStore'

export function useSocket() {
  const [isConnected, setIsConnected] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const accessToken = useAuthStore(state => state.accessToken)

  useEffect(() => {
    if (!accessToken) return

    const socketUrl = envConfig.NEXT_PUBLIC_SOCKET_URL
    const socket = io(socketUrl, {
      extraHeaders: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    socketRef.current = socket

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

      if (reason === 'io server disconnect') {
        socket.connect()
      }
    })

    return () => {
      socket.disconnect()
      socket.off('connect')
      socket.off('authenticated')
      socket.off('disconnect')
    }
  }, [accessToken])

  return {
    socket: socketRef.current,
    isConnected,
  }
}
