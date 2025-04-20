'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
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

  // Cleanup function to reset socket connection
  const cleanupSocket = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    if (socketRef.current) {
      console.log('Closing socket connection');
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    
    setIsConnected(false);
    setUserId(null);
  }, []);

  useEffect(() => {
    if (!accessToken || !enabled) {
      cleanupSocket();
      return;
    }

    // Use the dedicated socket URL from environment config
    const socketUrl = envConfig.NEXT_PUBLIC_SOCKET_URL;
    
    // Create socket connection with improved connection options
    const socket = io(socketUrl, {
      transports: ['websocket', 'polling'], // Try websocket first, fallback to polling
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      randomizationFactor: 0.5,
      reconnectionAttempts: 10,
      timeout: 20000,
      withCredentials: true,
    });

    // Connection events
    socket.on('connect', () => {
      console.log('Socket connected!');
      setIsConnected(true);
      connectionAttempts.current = 0; // Reset attempts on successful connection

      // Authenticate with the server
      socket.emit('authenticate', accessToken);
    });

    socket.on('authenticated', (data: { userId: number }) => {
      console.log('Socket authenticated:', data);
      setUserId(data.userId);
    });

    socket.on('auth_error', error => {
      console.error('Socket authentication error:', error);
      toast.error('Authentication failed, reconnecting...');
    });

    // Error handling events
    socket.on('disconnect', reason => {
      console.log('Socket disconnected:', reason);
      setIsConnected(false);

      // Handle specific disconnect reasons
      if (reason === 'io server disconnect') {
        // Server initiated disconnect, reconnect manually
        socket.connect();
      }
    });

    socket.on('connect_error', error => {
      console.error('Socket connection error:', error);
      setIsConnected(false);
      connectionAttempts.current++;

      // Show appropriate error message based on retry attempts
      if (connectionAttempts.current > 5) {
        toast.error('Connection issues persist. Please check your network.');
      } else {
        toast.error(`Connection error, trying to reconnect (attempt ${connectionAttempts.current})...`);
      }
    });

    socket.on('connect_timeout', () => {
      console.error('Socket connection timeout');
      toast.error('Connection timeout. Trying again...');
      setIsConnected(false);

      // Force reconnection attempt
      socket.disconnect().connect();
    });

    // Periodic ping to detect broken connections
    const pingInterval = setInterval(() => {
      if (socket.connected) {
        const startTime = Date.now();
        socket.volatile.emit('ping', () => {
          const latency = Date.now() - startTime;
          
          if (latency > 5000) {
            console.warn(`High socket latency detected: ${latency}ms`);
          }
        });
      }
    }, 30000); // Every 30 seconds

    // Save socket reference
    socketRef.current = socket;

    // Cleanup on unmount
    return () => {
      clearInterval(pingInterval);
      cleanupSocket();
    };
  }, [accessToken, enabled, cleanupSocket]);

  return {
    socket: socketRef.current,
    isConnected,
    userId,
  };
}
