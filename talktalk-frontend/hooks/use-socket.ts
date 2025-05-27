'use client'

import { useEffect, useRef, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import envConfig from '@/config/env-config'
import { getAccessToken } from '@/actions/auth/get-token'
import { useRouter } from 'next/navigation'

export function useSocket() {
  const [isConnected, setIsConnected] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reconnectAttemptRef = useRef(0)
  const router = useRouter()

  useEffect(() => {
    async function setupSocket() {
      try {
        const accessToken = await getAccessToken()
        if (!accessToken) {
          console.error('No access token available for socket connection')
          return
        }

        const socketUrl = envConfig.NEXT_PUBLIC_SOCKET_URL
        const socket = io(socketUrl, {
          extraHeaders: {
            Authorization: `Bearer ${accessToken}`,
          },
          reconnection: true,
          reconnectionAttempts: 5,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 5000,
          auth: {
            token: accessToken
          }
        })

        socketRef.current = socket

        socket.on('connect', () => {
          console.log('Socket connected!')
          setIsConnected(true)
          reconnectAttemptRef.current = 0
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current)
            reconnectTimeoutRef.current = null
          }
        })

        socket.on('connect_error', (error) => {
          console.error('Socket connection error:', error)
          setIsConnected(false)

          // If it's an authentication error, we should refresh the token
          if (error.message === 'Invalid token') {
            reconnectAttemptRef.current++
            if (reconnectAttemptRef.current <= 3) {
              // Force a router refresh to trigger token refresh through middleware
              router.refresh()
            }
          }
        })

        socket.on('disconnect', reason => {
          console.log('Socket disconnected:', reason)
          setIsConnected(false)

          if (reason === 'io server disconnect' || reason === 'transport close') {
            reconnectTimeoutRef.current = setTimeout(() => {
              console.log('Attempting to reconnect socket...')
              setupSocket()
            }, 1000)
          }
        })

        socket.onAny((event, ...args) => {
          console.debug(`[Socket Event] ${event}:`, ...args)
        })

        return () => {
          if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current)
          }
          socket.disconnect()
        }
      } catch (error) {
        console.error('Error setting up socket:', error)
      }
    }

    setupSocket()

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect()
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
    }
  }, [router])

  return {
    socket: socketRef.current,
    isConnected,
  }
}
