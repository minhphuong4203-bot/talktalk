import { Server, Socket } from 'socket.io'
import { authenticateSocket } from '@/middlewares/socket.middleware'
import { SendMessage } from '@/schemas/message.schema'
import { db } from '@/lib/db'

export const setupSocketHandlers = (io: Server) => {
  // Apply authentication middleware
  io.use(authenticateSocket)

  io.on('connection', (socket: Socket) => {
    const userId = socket.data.userId

    if (!userId) {
      socket.disconnect()
      return
    }

    console.log(`User ${userId} connected with socket ${socket.id}`)

    // Add user to their personal room
    socket.join(`user_${userId}`)
    socket.emit('authenticated', { userId })
    io.emit('user_status', { userId, status: 'online' })

    // Message handling
    socket.on('send_message', async (data: SendMessage) => {
      try {
        const { conversationId, content, replyToId, mediaAttachments } = data

        // Verify user has access to conversation
        const conversation = await db.conversation.findFirst({
          where: {
            id: conversationId,
            participants: { some: { userId } },
          },
          include: {
            participants: {
              include: {
                user: { select: { id: true, name: true, avatar: true } },
              },
            },
          },
        })

        if (!conversation) {
          return socket.emit('error', { message: 'Conversation not found or access denied' })
        }

        // Fetch referenced message details if this is a reply
        let replyToMessage = null
        if (replyToId) {
          replyToMessage = await db.message.findUnique({
            where: {
              id: replyToId,
              conversationId,
            },
            include: {
              sender: {
                select: { id: true, name: true, avatar: true },
              },
            },
          })

          // Validate the reply reference exists
          if (!replyToMessage) {
            return socket.emit('error', { message: 'Referenced message not found' })
          }
        }

        // Create the message
        const newMessage = await db.message.create({
          data: {
            senderId: userId,
            conversationId,
            content,
            replyToId: replyToId || null,
            ...(mediaAttachments && {
              mediaAttachments: { createMany: { data: mediaAttachments } },
            }),
          },
          include: {
            sender: { select: { id: true, name: true, avatar: true } },
            mediaAttachments: true,
            replyTo: {
              select: {
                id: true,
                content: true,
                senderId: true,
                sender: {
                  select: { id: true, name: true, avatar: true },
                },
              },
            },
          },
        })

        // Update conversation last message
        await db.conversation.update({
          where: { id: conversationId },
          data: { lastMessageId: newMessage.id, updatedAt: new Date() },
        })

        // Notify sender of successful delivery
        socket.emit('message_sent', { ...newMessage, conversation })

        // Notify other participants
        conversation.participants
          .filter(p => p.userId !== userId)
          .forEach(participant => {
            io.to(`user_${participant.userId}`).emit('new_message', {
              ...newMessage,
              conversation,
            })
          })
      } catch (error) {
        console.error('Socket message error:', error)
        socket.emit('error', { message: 'Failed to send message' })
      }
    })

    // Typing indicator
    socket.on('typing', ({ conversationId, isTyping }) => {
      socket.broadcast.emit('user_typing', { conversationId, userId, isTyping })
    })

    // Mark messages as read
    socket.on('read_messages', async ({ conversationId }) => {
      try {
        await db.message.updateMany({
          where: {
            conversationId: Number(conversationId),
            senderId: { not: userId },
            isRead: false,
          },
          data: { isRead: true },
        })

        socket.broadcast.emit('messages_read', { conversationId, userId })
      } catch (error) {
        console.error('Error marking messages as read:', error)
        socket.emit('error', { message: 'Failed to mark messages as read' })
      }
    })

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`User ${userId} disconnected: ${socket.id}`)
      socket.leave(`user_${userId}`)
      io.emit('user_status', { userId, status: 'offline' })
    })
  })

  return io
}
