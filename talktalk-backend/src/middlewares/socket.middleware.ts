import { Socket } from 'socket.io'
import { verifyToken } from '@/lib/jwt'

export const authenticateSocket = (socket: Socket, next: (err?: Error | undefined) => void) => {
  const authHeader = socket.handshake.headers.authorization
  if (!authHeader) {
    return next(new Error('Authentication error'))
  }

  try {
    const token = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : authHeader

    const decoded = verifyToken(token)
    socket.data.userId = decoded.id
    next()
  } catch (error) {
    console.error(error)
    next(new Error('Invalid token'))
  }
}
