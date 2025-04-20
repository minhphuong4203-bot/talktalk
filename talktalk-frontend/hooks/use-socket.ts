'use client'

import { useState, useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import envConfig from '@/config/env-config'
import { toast } from 'sonner'

interface UseSocketProps {
  accessToken: string
}

export function useSocket({ accessToken }: UseSocketProps) {
  const [isConnected, setIsConnected] = useState(false)
  const socketRef = useRef<Socket | null>(null)

  useEffect(() => {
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

    socket.on('connect_error', error => {
      console.error('Socket connection error:', error)
      setIsConnected(false)
    })

    socket.on('disconnect', reason => {
      console.log('Socket disconnected:', reason)
      setIsConnected(false)

      if (reason === 'io server disconnect') {
        socket.connect()
      }
    })

    socket.on('connect_timeout', () => {
      console.error('Socket connection timeout')
      toast.error('Connection timeout. Trying again...')
      setIsConnected(false)
      socket.disconnect().connect()
    })

    // Cleanup function to disconnect and remove listeners
    return () => {
      socket.disconnect()
      socket.off('connect')
      socket.off('authenticated')
      socket.off('connect_error')
      socket.off('disconnect')
      socket.off('connect_timeout')
    }
  }, [accessToken])

  return {
    socket: socketRef.current,
    isConnected,
  }
}
