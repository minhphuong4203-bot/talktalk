import { Server, Socket } from 'socket.io'
import { PrismaClient } from '@prisma/client'
import { verifyToken } from '@/lib/jwt'

export const setupSocketHandlers = (io: Server, prisma: PrismaClient) => {
  // Map to store online users
  const onlineUsers = new Map()

  // Video call rooms
  const activeVideoRooms = new Map()

  io.use(async (socket: Socket, next) => {
    try {
      const token = socket.handshake.auth.token
      if (!token) return next(new Error('Authentication error'))

      const decoded = verifyToken(token)
      socket.data.userId = decoded.id
      next()
    } catch (error) {
      console.error('Socket authentication error:', error)
      next(new Error('Authentication error'))
    }
  })

  io.on('connection', (socket: Socket) => {
    const userId = socket.data.userId
    onlineUsers.set(userId, socket.id)

    console.log(`User connected: ${userId}`)

    // Notify friends that user is online
    socket.broadcast.emit('user-online', { userId })

    // Handle private messages
    socket.on('private-message', async data => {
      try {
        const { receiverId, content, messageType, mediaUrl, fileName, fileSize } = data

        // Create or find conversation
        const conversation =
          (await prisma.conversation.findFirst({
            where: {
              participants: {
                hasEvery: [userId, receiverId],
              },
            },
          })) ||
          (await prisma.conversation.create({
            data: {
              participants: [userId, receiverId],
            },
          }))

        // Store message in database
        const message = await prisma.message.create({
          data: {
            content,
            senderId: userId,
            receiverId,
            conversationId: conversation.id,
            messageType,
            mediaUrl,
            fileName,
            fileSize,
            readBy: [userId],
          },
          include: {
            sender: {
              select: {
                id: true,
                username: true,
                avatar: true,
              },
            },
          },
        })

        // Send message to receiver if online
        const receiverSocketId = onlineUsers.get(receiverId)
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('new-message', message)
        }

        // Send confirmation to sender
        socket.emit('message-sent', message)
      } catch (error) {
        console.error('Error sending message:', error)
        socket.emit('message-error', { error: 'Failed to send message' })
      }
    })

    // Handle group messages
    socket.on('group-message', async data => {
      try {
        const { groupId, content, messageType, mediaUrl, fileName, fileSize } = data

        // Check if user is in group
        const userGroup = await prisma.userGroup.findUnique({
          where: {
            userId_groupId: {
              userId,
              groupId,
            },
          },
        })

        if (!userGroup) {
          return socket.emit('message-error', { error: 'You are not a member of this group' })
        }

        // Store message in database
        const message = await prisma.groupMessage.create({
          data: {
            content,
            senderId: userId,
            groupId,
            messageType,
            mediaUrl,
            fileName,
            fileSize,
            readBy: [userId],
          },
          include: {
            sender: {
              select: {
                id: true,
                username: true,
                avatar: true,
              },
            },
          },
        })

        // Get all group members
        const groupMembers = await prisma.userGroup.findMany({
          where: {
            groupId,
          },
          select: {
            userId: true,
          },
        })

        // Send message to all online group members
        groupMembers.forEach(member => {
          const memberSocketId = onlineUsers.get(member.userId)
          if (memberSocketId && member.userId !== userId) {
            io.to(memberSocketId).emit('new-group-message', message)
          }
        })

        // Send confirmation to sender
        socket.emit('group-message-sent', message)
      } catch (error) {
        console.error('Error sending group message:', error)
        socket.emit('message-error', { error: 'Failed to send group message' })
      }
    })

    // Handle message reaction
    socket.on('like-message', async data => {
      try {
        const { messageId, isGroupMessage } = data

        if (isGroupMessage) {
          // Handle group message like
          const message = await prisma.groupMessage.findUnique({
            where: { id: messageId },
          })

          if (!message) {
            return socket.emit('reaction-error', { error: 'Message not found' })
          }

          // Add or remove like
          const likedBy = message.likedBy.includes(userId)
            ? message.likedBy.filter(id => id !== userId)
            : [...message.likedBy, userId]

          // Update message
          const updatedMessage = await prisma.groupMessage.update({
            where: { id: messageId },
            data: { likedBy },
          })

          // Notify group members
          const groupMembers = await prisma.userGroup.findMany({
            where: {
              groupId: message.groupId,
            },
            select: {
              userId: true,
            },
          })

          groupMembers.forEach(member => {
            const memberSocketId = onlineUsers.get(member.userId)
            if (memberSocketId) {
              io.to(memberSocketId).emit('message-liked', {
                messageId,
                likedBy: updatedMessage.likedBy,
              })
            }
          })
        } else {
          // Handle private message like
          const message = await prisma.message.findUnique({
            where: { id: messageId },
          })

          if (!message) {
            return socket.emit('reaction-error', { error: 'Message not found' })
          }

          // Add or remove like
          const likedBy = message.likedBy.includes(userId)
            ? message.likedBy.filter(id => id !== userId)
            : [...message.likedBy, userId]

          // Update message
          const updatedMessage = await prisma.message.update({
            where: { id: messageId },
            data: { likedBy },
          })

          // Notify participants
          ;[message.senderId, message.receiverId].forEach(participantId => {
            if (participantId && participantId !== userId) {
              const participantSocketId = onlineUsers.get(participantId)
              if (participantSocketId) {
                io.to(participantSocketId).emit('message-liked', {
                  messageId,
                  likedBy: updatedMessage.likedBy,
                })
              }
            }
          })

          // Confirm to sender
          socket.emit('message-liked', { messageId, likedBy: updatedMessage.likedBy })
        }
      } catch (error) {
        console.error('Error processing reaction:', error)
        socket.emit('reaction-error', { error: 'Failed to process reaction' })
      }
    })

    // Handle video call signaling
    socket.on('call-user', async data => {
      try {
        const { receiverId, callType } = data

        // Create call record
        const call = await prisma.call.create({
          data: {
            initiatorId: userId,
            participants: {
              create: [{ userId: receiverId }],
            },
            callType,
            status: 'INITIATED',
          },
        })

        // Send call invitation to receiver if online
        const receiverSocketId = onlineUsers.get(receiverId)
        if (receiverSocketId) {
          io.to(receiverSocketId).emit('incoming-call', {
            callId: call.id,
            callerId: userId,
            callType,
          })
        } else {
          // Update call status to missed if receiver is offline
          await prisma.call.update({
            where: { id: call.id },
            data: { status: 'MISSED', endTime: new Date() },
          })

          socket.emit('call-ended', { callId: call.id, reason: 'USER_OFFLINE' })
        }
      } catch (error) {
        console.error('Error initiating call:', error)
        socket.emit('call-error', { error: 'Failed to initiate call' })
      }
    })

    // Handle call acceptance
    socket.on('accept-call', async data => {
      try {
        const { callId } = data

        // Update call status
        const call = await prisma.call.update({
          where: { id: callId },
          data: { status: 'ONGOING' },
        })

        // Create room for the call
        const roomId = `call_${callId}`

        // Join room
        socket.join(roomId)

        // Notify caller
        const callerSocketId = onlineUsers.get(call.initiatorId)
        if (callerSocketId) {
          const callerSocket = io.sockets.sockets.get(callerSocketId)
          callerSocket?.join(roomId)
          io.to(callerSocketId).emit('call-accepted', { callId, roomId })
        }

        // Track active video calls
        activeVideoRooms.set(roomId, {
          participants: [userId, call.initiatorId],
          callId,
        })
      } catch (error) {
        console.error('Error accepting call:', error)
        socket.emit('call-error', { error: 'Failed to accept call' })
      }
    })

    // Handle call rejection
    socket.on('reject-call', async data => {
      try {
        const { callId } = data

        // Update call status
        const call = await prisma.call.update({
          where: { id: callId },
          data: { status: 'REJECTED', endTime: new Date() },
        })

        // Notify caller
        const callerSocketId = onlineUsers.get(call.initiatorId)
        if (callerSocketId) {
          io.to(callerSocketId).emit('call-rejected', { callId })
        }
      } catch (error) {
        console.error('Error rejecting call:', error)
        socket.emit('call-error', { error: 'Failed to reject call' })
      }
    })

    // Handle call end
    socket.on('end-call', async data => {
      try {
        const { callId } = data

        // Update call status
        const call = await prisma.call.update({
          where: { id: callId },
          data: { status: 'COMPLETED', endTime: new Date() },
        })

        // Get room ID
        const roomId = `call_${callId}`

        // Get room info
        const roomInfo = activeVideoRooms.get(roomId)
        if (roomInfo) {
          // Notify all participants
          roomInfo.participants.forEach((participantId: string) => {
            if (participantId !== userId) {
              const participantSocketId = onlineUsers.get(participantId)
              if (participantSocketId) {
                io.to(participantSocketId).emit('call-ended', { callId })
              }
            }
          })

          // Remove room
          activeVideoRooms.delete(roomId)
        }
      } catch (error) {
        console.error('Error ending call:', error)
        socket.emit('call-error', { error: 'Failed to end call' })
      }
    })

    // WebRTC signaling
    socket.on('webrtc-signal', data => {
      const { signal, receiverId } = data

      // Forward signal to the other participant
      const receiverSocketId = onlineUsers.get(receiverId)
      if (receiverSocketId) {
        io.to(receiverSocketId).emit('webrtc-signal', {
          signal,
          senderId: userId,
        })
      }
    })

    // Handle disconnection
    socket.on('disconnect', async () => {
      console.log(`User disconnected: ${userId}`)

      // Remove user from online users
      onlineUsers.delete(userId)

      // Notify friends that user is offline
      socket.broadcast.emit('user-offline', { userId })

      // Update any active calls
      for (const [roomId, roomInfo] of activeVideoRooms.entries()) {
        if (roomInfo.participants.includes(userId)) {
          // End the call if user disconnects
          await prisma.call.update({
            where: { id: roomInfo.callId },
            data: { status: 'COMPLETED', endTime: new Date() },
          })

          // Notify other participants
          roomInfo.participants.forEach((participantId: string) => {
            if (participantId !== userId) {
              const participantSocketId = onlineUsers.get(participantId)
              if (participantSocketId) {
                io.to(participantSocketId).emit('call-ended', {
                  callId: roomInfo.callId,
                  reason: 'USER_DISCONNECTED',
                })
              }
            }
          })

          // Remove room
          activeVideoRooms.delete(roomId)
        }
      }
    })
  })

  return io
}
