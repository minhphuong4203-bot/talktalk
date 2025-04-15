import { Server } from 'socket.io'

let io: Server | null = null

/**
 * Sets the Socket.IO server instance
 * @param ioInstance The Socket.IO server instance
 */
export const setSocketIO = (ioInstance: Server) => {
  io = ioInstance

  // Make onlineUsers accessible globally
  if (!global.onlineUsers) {
    global.onlineUsers = []
  }
}

/**
 * Gets the Socket.IO server instance
 * @returns The Socket.IO server instance
 */
export const getSocketIO = () => {
  return io
}
