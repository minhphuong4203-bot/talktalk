'use client'

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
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
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const connectionAttempts = useRef(0)

  useEffect(() => {
    if (!accessToken || !enabled) {
      return
    }

    // Cleanup previous connection attempts
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
    }

    // Use the dedicated socket URL from environment config
    const socketUrl = envConfig.NEXT_PUBLIC_SOCKET_URL
    console.log('Connecting socket to:', socketUrl)

    // Create socket connection with improved timeout and error handling
    const socket = io(socketUrl, {
      transports: ['websocket', 'polling'], // Try websocket first, fallback to polling
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000, // Max reconnection delay of 5 seconds
      randomizationFactor: 0.5, // Add randomization to prevent thundering herd
      reconnectionAttempts: 10, // Increase reconnection attempts
      timeout: 20000, // Increase timeout to 20 seconds
      withCredentials: true,
    })

    // Connection events
    socket.on('connect', () => {
      console.log('Socket connected!')
      setIsConnected(true)
      connectionAttempts.current = 0 // Reset attempts on successful connection

      // Authenticate with the server
      socket.emit('authenticate', accessToken)
    })

    socket.on('authenticated', (data: { userId: number }) => {
      console.log('Socket authenticated:', data)
      setUserId(data.userId)
    })

    socket.on('auth_error', error => {
      console.error('Socket authentication error:', error)
      toast.error('Authentication failed, reconnecting...')
    })

    // Disconnection events
    socket.on('disconnect', reason => {
      console.log('Socket disconnected:', reason)
      setIsConnected(false)

      // Handle specific disconnect reasons
      if (reason === 'io server disconnect') {
        // Server initiated disconnect, reconnect manually
        socket.connect()
      }
    })

    socket.on('connect_error', error => {
      console.error('Socket connection error:', error)
      setIsConnected(false)
      connectionAttempts.current++

      // Custom exponential backoff if built-in reconnection fails
      if (connectionAttempts.current > 5) {
        toast.error('Connection issues persist. Please check your network.')
      } else {
        toast.error(
          `Connection error, trying to reconnect (attempt ${connectionAttempts.current})...`
        )
      }
    })

    // Handle timeout events
    socket.on('connect_timeout', () => {
      console.error('Socket connection timeout')
      toast.error('Connection timeout. Trying again...')
      setIsConnected(false)

      // Force reconnection attempt
      if (socket) {
        socket.disconnect().connect()
      }
    })

    // Ping mechanism to detect broken connections
    const pingInterval = setInterval(() => {
      if (socket.connected) {
        const startTime = Date.now()
        socket.volatile.emit('ping', () => {
          const latency = Date.now() - startTime
          console.log(`Socket latency: ${latency}ms`)

          if (latency > 5000) {
            console.warn('High socket latency detected')
          }
        })
      }
    }, 30000) // Every 30 seconds

    // Save socket reference
    socketRef.current = socket

    // Cleanup on unmount
    return () => {
      clearInterval(pingInterval)

      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }

      if (socket) {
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
