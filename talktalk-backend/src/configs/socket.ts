import { Server, Socket } from 'socket.io'
import { authenticateSocket } from '@/middlewares/socket.middleware'
import { MediaAttachment } from '@/schemas/message.schema'
import { db } from '@/lib/db'

export const setupSocketHandlers = (io: Server) => {
  io.use(authenticateSocket)

  io.on('connection', async (socket: Socket) => {
    console.log('New socket connection:', socket.id)

    // Get userId from socket data (set by middleware)
    const userId = socket.data.userId

    if (!userId) {
      socket.disconnect()
      return
    }

    // Handle user connection
    handleUserConnection(socket, io)

    // Handle message events
    setupMessageHandlers(socket, io)

    // Handle typing indicator
    socket.on(
      'typing',
      ({ conversationId, isTyping }: { conversationId: number; isTyping: boolean }) => {
        socket.broadcast.emit('user_typing', {
          conversationId,
          userId,
          isTyping,
        })
      }
    )

    // Handle read messages
    socket.on('read_messages', async ({ conversationId }: { conversationId: number }) => {
      try {
        await db.message.updateMany({
          where: {
            conversationId: Number(conversationId),
            senderId: { not: userId },
            isRead: false,
          },
          data: { isRead: true },
        })

        socket.broadcast.emit('messages_read', {
          conversationId,
          userId,
        })
      } catch (error) {
        console.error('Error marking messages as read:', error)
      }
    })

    // Handle disconnect
    socket.on('disconnect', () => {
      handleUserDisconnect(socket, io)
    })
  })

  return io
}

// Helper functions
function handleUserConnection(socket: Socket, io: Server) {
  const userId = socket.data.userId
  socket.join(`user_${userId}`)
  console.log(`User ${userId} connected with socket ${socket.id}`)
  socket.emit('authenticated', { userId })
  io.emit('user_status', { userId, status: 'online' })
}

function handleUserDisconnect(socket: Socket, io: Server) {
  const userId = socket.data.userId
  console.log('Socket disconnected:', socket.id)
  socket.leave(`user_${userId}`)
  io.emit('user_status', { userId, status: 'offline' })
}

function setupMessageHandlers(socket: Socket, io: Server) {
  socket.on(
    'send_message',
    async (data: {
      content: string
      conversationId: number
      mediaAttachments?: MediaAttachment[]
      replyToId?: number
    }) => {
      try {
        const userId = socket.data.userId
        const { content, conversationId, mediaAttachments, replyToId } = data

        // Verify conversation and user participation
        const conversation = await db.conversation.findFirst({
          where: {
            id: conversationId,
            participants: {
              some: {
                userId,
              },
            },
          },
          include: {
            participants: {
              include: {
                user: {
                  select: {
                    id: true,
                    name: true,
                    avatar: true,
                  },
                },
              },
            },
          },
        })

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found or you are not a participant' })
          return
        }

        // Create message
        const newMessage = await db.message.create({
          data: {
            senderId: userId,
            conversationId: conversation.id,
            content,
            replyToId: replyToId || null,
            ...(mediaAttachments && {
              mediaAttachments: {
                createMany: {
                  data: mediaAttachments,
                },
              },
            }),
          },
          include: {
            sender: {
              select: { id: true, name: true, avatar: true },
            },
            mediaAttachments: true,
          },
        })

        // Update conversation
        await db.conversation.update({
          where: { id: conversation.id },
          data: {
            lastMessageId: newMessage.id,
            updatedAt: new Date(),
          },
        })

        // Send message to sender
        socket.emit('message_sent', {
          ...newMessage,
          conversation,
        })

        // Notify other participants
        const recipients = conversation.participants.filter(p => p.userId !== userId)
        for (const participant of recipients) {
          io.to(`user_${participant.userId}`).emit('new_message', {
            ...newMessage,
            conversation,
          })
        }
      } catch (error) {
        console.error('Socket message error:', error)
        socket.emit('error', { message: 'Failed to send message' })
      }
    }
  )
}
