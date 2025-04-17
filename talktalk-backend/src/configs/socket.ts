import { verifyToken } from '@/lib/jwt'
import { MediaAttachment } from '@/schemas/message.schema'
import { PrismaClient } from '@prisma/client'
import { Server, Socket } from 'socket.io'

interface SocketUser {
  socketId: string
  userId: number
}

// Keep track of online users
global.onlineUsers = global.onlineUsers || []

export const setupSocketHandlers = (io: Server, prisma: PrismaClient) => {
  io.on('connection', async (socket: Socket) => {
    console.log('New socket connection:', socket.id)

    // Handle user authentication
    socket.on('authenticate', async (token: string) => {
      try {
        // Verify the token and get the user ID
        const { id: userId } = verifyToken(token)

        // Remove any existing socket connections for this user
        global.onlineUsers = global.onlineUsers.filter(user => user.userId !== userId)

        // Add the new socket connection
        global.onlineUsers.push({ socketId: socket.id, userId })

        // Add the socket to a user-specific room
        socket.join(`user_${userId}`)

        console.log(`User ${userId} authenticated with socket ${socket.id}`)
        console.log('Online users:', global.onlineUsers.length)

        // Inform the user that they're connected
        socket.emit('authenticated', { userId })

        // Broadcast to others that this user is online
        io.emit('user_status', { userId, status: 'online' })
      } catch (error) {
        console.error('Socket authentication error:', error)
        socket.emit('auth_error', { message: 'Authentication failed' })
      }
    })

    // Handle new messages
    socket.on(
      'send_message',
      async (data: {
        content: string
        conversationId: number
        mediaAttachments?: MediaAttachment[]
        replyToId?: number
      }) => {
        try {
          // Find the sender based on the socket ID
          const sender = global.onlineUsers.find(user => user.socketId === socket.id)

          if (!sender) {
            socket.emit('error', { message: 'Unauthorized' })
            return
          }

          const { content, conversationId, mediaAttachments, replyToId } = data

          // Verify the conversation exists and the user is a participant
          const conversation = await prisma.conversation.findFirst({
            where: {
              id: conversationId,
              participants: {
                some: {
                  userId: sender.userId,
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

          // Create the message
          const newMessage = await prisma.message.create({
            data: {
              senderId: sender.userId,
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

          // Update conversation with last message
          await prisma.conversation.update({
            where: { id: conversation.id },
            data: {
              lastMessageId: newMessage.id,
              updatedAt: new Date(),
            },
          })

          // Send the message to the sender's socket
          socket.emit('message_sent', {
            ...newMessage,
            conversation,
          })

          // Find and notify all recipients (other participants in the conversation)
          const recipients = conversation.participants.filter(p => p.userId !== sender.userId)

          for (const participant of recipients) {
            const recipientSocket = global.onlineUsers.find(
              user => user.userId === participant.userId
            )

            if (recipientSocket) {
              io.to(recipientSocket.socketId).emit('new_message', {
                ...newMessage,
                conversation,
              })
            }
          }
        } catch (error) {
          console.error('Socket message error:', error)
          socket.emit('error', { message: 'Failed to send message' })
        }
      }
    )

    // Handle typing indicator
    socket.on(
      'typing',
      ({ conversationId, isTyping }: { conversationId: number; isTyping: boolean }) => {
        const user = global.onlineUsers.find(user => user.socketId === socket.id)
        if (user) {
          // Broadcast typing status to other users in the conversation
          socket.broadcast.emit('user_typing', {
            conversationId,
            userId: user.userId,
            isTyping,
          })
        }
      }
    )

    // Handle read messages
    socket.on('read_messages', async ({ conversationId }: { conversationId: number }) => {
      try {
        const user = global.onlineUsers.find(user => user.socketId === socket.id)
        if (!user) return

        // Mark messages as read - correctly using conversation participants
        await prisma.message.updateMany({
          where: {
            conversationId: Number(conversationId),
            senderId: { not: user.userId }, // Only mark messages sent by others as read
            isRead: false,
          },
          data: { isRead: true },
        })

        // Notify other users that messages have been read
        socket.broadcast.emit('messages_read', {
          conversationId,
          userId: user.userId,
        })
      } catch (error) {
        console.error('Error marking messages as read:', error)
      }
    })

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log('Socket disconnected:', socket.id)

      // Find the user who disconnected
      const user = global.onlineUsers.find(user => user.socketId === socket.id)
      if (user) {
        // Remove user from online users
        global.onlineUsers = global.onlineUsers.filter(u => u.socketId !== socket.id)

        // Leave the user-specific room
        socket.leave(`user_${user.userId}`)

        // Broadcast to others that this user is offline
        io.emit('user_status', { userId: user.userId, status: 'offline' })
      }
    })
  })

  return io
}
