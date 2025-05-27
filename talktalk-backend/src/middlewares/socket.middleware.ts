import { Socket } from 'socket.io'
import { verifyToken } from '@/lib/jwt'

export const authenticateSocket = (socket: Socket, next: (err?: Error | undefined) => void) => {
  const authHeader = socket.handshake.headers.authorization
  if (!authHeader) {
    console.log('Socket authentication failed: No authorization header')
    return next(new Error('Authentication error'))
  }

  try {
    const token = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : authHeader

    const decoded = verifyToken(token)
    socket.data.userId = decoded.id
    console.log(`Socket authenticated for user: ${decoded.id}`)
    next()
  } catch (error) {
    console.error('Socket authentication error:', error)
    next(new Error('Invalid token'))
  }
}
