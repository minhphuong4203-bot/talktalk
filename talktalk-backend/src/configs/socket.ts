import { Server, Socket } from 'socket.io'
import { authenticateSocket } from '@/middlewares/socket.middleware'
import { SendMessage } from '@/schemas/message.schema'
import { db } from '@/lib/db'
import { MessageType } from '@prisma/client'
import { ParticipantRole } from '@prisma/client'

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
    io.emit('user:online', { userId })

    // Handle joining conversation rooms
    socket.on('conversation:join', ({ conversationId }) => {
      const roomName = `conversation_${conversationId}`
      socket.join(roomName)
      console.log(`User ${userId} joined room ${roomName}`)
    })

    // Handle conversation deletion
    socket.on('conversation:delete', async ({ conversationId }) => {
      try {
        console.log(`User ${userId} attempting to delete conversation ${conversationId}`)
        const roomName = `conversation_${conversationId}`

        // Check if the conversation exists and the user is a participant
        const conversation = await db.conversation.findUnique({
          where: {
            id: conversationId,
          },
          include: {
            participants: {
              where: {
                userId: userId,
              },
            },
          },
        })

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found' })
          return
        }

        // Check if user is a participant
        if (conversation.participants.length === 0) {
          socket.emit('error', { message: 'You are not a participant of this conversation' })
          return
        }

        // Check if user is the owner for group conversations
        if (conversation.ownerId !== userId && conversation.isGroup) {
          socket.emit('error', { message: 'Only the owner can delete the conversation' })
          return
        }

        // Delete the conversation
        await db.conversation.delete({
          where: {
            id: conversationId,
          },
        })

        // Emit success event to the user who deleted the conversation
        socket.emit('conversation:delete:success', { 
          conversationId,
          userId
        })

        // Broadcast to all participants that conversation has been deleted
        io.in(roomName).emit('conversation:deleted', { 
          conversationId,
          deletedBy: userId 
        })
        
        console.log(`Conversation ${conversationId} deleted by user ${userId}`)
      } catch (error) {
        console.error('Socket conversation delete error:', error)
        socket.emit('error', { message: 'Failed to delete conversation' })
      }
    })

    // Handle forwarding messages
    socket.on('message:forward', async ({ messageId, conversationId }) => {
      try {
        // Find the message to forward
        const originalMessage = await db.message.findUnique({
          where: { id: messageId },
          include: { mediaAttachments: true },
        })

        if (!originalMessage) {
          socket.emit('error', { message: 'Message not found' })
          return
        }

        // Verify that the conversation exists and the user is a participant
        const conversation = await db.conversation.findFirst({
          where: {
            id: conversationId,
            participants: { some: { userId } },
          },
          include: {
            participants: {
              include: {
                user: {
                  select: { id: true, name: true, avatar: true },
                },
              },
            },
          },
        })

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found or access denied' })
          return
        }

        // Prepare media attachments data if needed
        let mediaAttachmentsData
        if (originalMessage.mediaAttachments?.length > 0) {
          mediaAttachmentsData = {
            createMany: {
              data: originalMessage.mediaAttachments.map(attachment => ({
                url: attachment.url,
                fileName: attachment.fileName,
                fileType: attachment.fileType,
                fileSize: attachment.fileSize,
                thumbnailUrl: attachment.thumbnailUrl,
              })),
            },
          }
        }

        // Create the forwarded message
        const newMessage = await db.message.create({
          data: {
            senderId: userId,
            conversationId: conversation.id,
            content: originalMessage.content,
            isForwarded: true,
            originalMessageId: messageId,
            mediaAttachments: mediaAttachmentsData,
          },
          include: {
            sender: {
              select: { id: true, name: true, avatar: true },
            },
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

        // Update conversation with last message
        await db.conversation.update({
          where: { id: conversation.id },
          data: {
            lastMessageId: newMessage.id,
            updatedAt: new Date(),
          },
        })

        // Notify sender of successful delivery
        socket.emit('message:receive', { ...newMessage, conversation })

        // Notify other participants through the conversation room
        const roomName = `conversation_${conversationId}`
        socket.to(roomName).emit('message:receive', {
          ...newMessage,
          conversation,
        })

        socket.emit('message:forward:success', {
          messageId: newMessage.id,
          conversationId,
        })
      } catch (error) {
        console.error('Socket forward message error:', error)
        socket.emit('error', { message: 'Failed to forward message' })
      }
    })
    
    // Handle message forward notifications without creating a new message
    // This is used when the message was already created via the API
    socket.on('message:forward:notify', async ({ messageId, conversationId }) => {
      try {
        // Find the newly created message
        const message = await db.message.findUnique({
          where: { id: messageId },
          include: { 
            sender: {
              select: { id: true, name: true, avatar: true },
            },
            mediaAttachments: true, 
            conversation: {
              include: {
                participants: {
                  include: {
                    user: {
                      select: { id: true, name: true, avatar: true },
                    },
                  },
                },
              },
            },
          },
        })

        if (!message) {
          socket.emit('error', { message: 'Message not found' })
          return
        }

        // Notify other participants through the conversation room
        const roomName = `conversation_${conversationId}`
        socket.to(roomName).emit('message:receive', {
          ...message,
          conversation: message.conversation,
        })

        socket.emit('message:forward:success', {
          messageId,
          conversationId,
        })
      } catch (error) {
        console.error('Socket forward notify error:', error)
        socket.emit('error', { message: 'Failed to notify about forwarded message' })
      }
    })

    // Handle leaving conversation rooms      
    socket.on('conversation:leave', async ({ conversationId, isActualLeave = false }) => {
      try {
        const roomName = `conversation_${conversationId}`
        socket.leave(roomName)
        console.log(`User ${userId} left room ${roomName}, isActualLeave: ${isActualLeave}`)

        // Only create system message if user is actually leaving the group
        if (isActualLeave) {
          // Get the conversation to check if it's a group
          const conversation = await db.conversation.findFirst({
            where: {
              id: conversationId,
              isGroup: true,
              participants: {
                some: {
                  userId: userId,
                },
              },
            },
            include: {
              participants: true,
            },
          })

          if (conversation) {
            // Get user info to include in the system message
            const user = await db.user.findUnique({
              where: { id: userId },
              select: { name: true },
            })

            if (user) {
              // IMPORTANT: First remove the user from the conversation participants
              // This ensures the updated conversation doesn't include the leaving user
              await db.conversationParticipant.delete({
                where: {
                  userId_conversationId: {
                    userId: userId,
                    conversationId: conversationId,
                  },
                },
              })
              
              // Create a system message for the leave event
              const systemMessage = await db.message.create({
                data: {
                  senderId: userId,
                  conversationId,
                  content: `${user.name} left the conversation`,
                  type: 'SYSTEM',
                },
                include: {
                  sender: { select: { id: true, name: true, avatar: true } },
                },
              })

              // Update conversation last message
              await db.conversation.update({
                where: { id: conversationId },
                data: { lastMessageId: systemMessage.id, updatedAt: new Date() },
              })

              // Fetch the updated conversation with participants after the user left
              // This will be used to update other clients' UI with the current members list
              const updatedConversation = await db.conversation.findFirst({
                where: { id: conversationId },
                include: {
                  participants: {
                    include: {
                      user: {
                        select: { id: true, name: true, avatar: true },
                      },
                    },
                  },
                },
              })              
                console.log('Emitting conversation:user:removed with updated conversation:', {
                participantsCount: updatedConversation?.participants?.length
              })

              // Broadcast the system message to all participants in the conversation
              io.in(roomName).emit('message:receive', {
                ...systemMessage,
                conversation: updatedConversation,
              })

              // Also send a dedicated user:removed event to update the participants list in real-time
              io.in(roomName).emit('conversation:user:removed', {
                conversationId,
                removedUserId: userId,
                removedBy: undefined, // undefined means voluntary leave
                systemMessage,
                conversation: updatedConversation,
              })
            }
          }
        }
      } catch (error) {
        console.error('Error processing conversation leave:', error)
      }
    })

    // Message handling
    socket.on('message:send', async (data: SendMessage) => {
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
        socket.emit('message:receive', { ...newMessage, conversation })

        // Notify other participants through the conversation room
        const roomName = `conversation_${conversationId}`
        socket.to(roomName).emit('message:receive', {
          ...newMessage,
          conversation,
        })
      } catch (error) {
        console.error('Socket message error:', error)
        socket.emit('error', { message: 'Failed to send message' })
      }
    })

    // Handle message unsend (soft delete)
    socket.on('message:unsend', async ({ messageId, conversationId }) => {
      try {
        console.log(
          `Attempting to unsend message ${messageId} in conversation ${conversationId} by user ${userId}`
        )

        // Verify the message exists and belongs to the user
        const message = await db.message.findFirst({
          where: {
            id: messageId,
            conversationId,
            senderId: userId,
          },
        })

        if (!message) {
          console.error(
            `Message not found or access denied: messageId=${messageId}, userId=${userId}`
          )
          return socket.emit('error', { message: 'Message not found or access denied' })
        }

        console.log(`Found message to unsend: ${JSON.stringify(message)}`)

        // Update message as deleted
        const updatedMessage = await db.message.update({
          where: { id: messageId },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        })

        console.log(`Message updated as deleted: ${JSON.stringify(updatedMessage)}`)

        const payload = {
          messageId,
          conversationId,
          deletedAt: updatedMessage.deletedAt,
        }

        // Get all participants in the conversation
        const participants = await db.conversationParticipant.findMany({
          where: { conversationId },
          select: { userId: true },
        })

        console.log(`Broadcasting to ${participants.length} participants`)

        // Broadcast to all participants directly
        participants.forEach((participant: { userId: number }) => {
          io.to(`user_${participant.userId}`).emit('message:unsend', payload)
        })

        // Also broadcast to the conversation room
        const roomName = `conversation_${conversationId}`
        io.in(roomName).emit('message:unsend', payload)

        // Confirm to the sender
        socket.emit('message:unsend:success', payload)

        console.log(
          `Message ${messageId} unsent by user ${userId} in conversation ${conversationId}`
        )
      } catch (error) {
        console.error('Socket message unsend error:', error)
        socket.emit('error', { message: 'Failed to unsend message' })
      }
    })

    // Handle message delete (permanent delete)
    socket.on('message:delete', async ({ messageId, conversationId }) => {
      try {
        // Verify the message exists and belongs to the user
        const message = await db.message.findFirst({
          where: {
            id: messageId,
            conversationId,
            senderId: userId,
          },
        })

        if (!message) {
          return socket.emit('error', { message: 'Message not found or access denied' })
        }

        // Delete the message
        await db.message.delete({
          where: { id: messageId },
        })

        const payload = {
          messageId,
          conversationId,
          deletedBy: userId,
        }

        // Broadcast to the conversation room including sender
        const roomName = `conversation_${conversationId}`
        io.in(roomName).emit('message:delete', payload)

        // Confirm to the sender
        socket.emit('message:delete:success', payload)

        console.log(
          `Message ${messageId} deleted by user ${userId} in conversation ${conversationId}`
        )
      } catch (error) {
        console.error('Socket message delete error:', error)
        socket.emit('error', { message: 'Failed to delete message' })
      }
    })

    // Handle message delete for specific user
    socket.on('message:delete:for:user', async ({ messageId, conversationId, targetUserId }) => {
      try {
        // Verify the message exists and belongs to the user
        const message = await db.message.findFirst({
          where: {
            id: messageId,
            conversationId,
            senderId: userId,
          },
        })

        if (!message) {
          return socket.emit('error', { message: 'Message not found or access denied' })
        }

        // Create or update message user state
        await db.messageUserState.upsert({
          where: {
            messageId_userId: {
              messageId,
              userId: targetUserId,
            },
          },
          create: {
            messageId,
            userId: targetUserId,
            isDeletedForUser: true,
          },
          update: {
            isDeletedForUser: true,
          },
        })

        const payload = {
          messageId,
          conversationId,
          userId: targetUserId,
          deletedBy: userId,
        }

        // Notify the specific user
        io.to(`user_${targetUserId}`).emit('message:delete:for:receiver', payload)

        // Confirm to the sender
        socket.emit('message:delete:for:user:success', payload)

        console.log(`Message ${messageId} deleted for user ${targetUserId} by user ${userId}`)
      } catch (error) {
        console.error('Socket message delete for user error:', error)
        socket.emit('error', { message: 'Failed to delete message for user' })
      }
    })

    // Handle conversation deletion
    socket.on('conversation:delete', async ({ conversationId }) => {
      try {
        console.log(`User ${userId} attempting to delete conversation ${conversationId}`)
        const roomName = `conversation_${conversationId}`

        // Check if the conversation exists and the user is a participant
        const conversation = await db.conversation.findUnique({
          where: {
            id: conversationId,
          },
          include: {
            participants: {
              where: {
                userId: userId,
              },
            },
          },
        })

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found' })
          return
        }

        // Check if user is a participant
        if (conversation.participants.length === 0) {
          socket.emit('error', { message: 'You are not a participant of this conversation' })
          return
        }

        // Check if user is the owner for group conversations
        if (conversation.ownerId !== userId && conversation.isGroup) {
          socket.emit('error', { message: 'Only the owner can delete the conversation' })
          return
        }

        // Delete the conversation
        await db.conversation.delete({
          where: {
            id: conversationId,
          },
        })

        // Emit success event to the user who deleted the conversation
        socket.emit('conversation:delete:success', { 
          conversationId,
          userId
        })

        // Broadcast to all participants that conversation has been deleted
        io.in(roomName).emit('conversation:deleted', { 
          conversationId,
          deletedBy: userId 
        })
        
        console.log(`Conversation ${conversationId} deleted by user ${userId}`)
      } catch (error) {
        console.error('Socket conversation delete error:', error)
        socket.emit('error', { message: 'Failed to delete conversation' })
      }
    })

    // Typing indicator
    socket.on('typing:start', ({ conversationId }) => {
      const roomName = `conversation_${conversationId}`
      socket.to(roomName).emit('typing:update', {
        conversationId,
        userId,
        isTyping: true,
      })
    })

    socket.on('typing:stop', ({ conversationId }) => {
      const roomName = `conversation_${conversationId}`
      socket.to(roomName).emit('typing:update', {
        conversationId,
        userId,
        isTyping: false,
      })
    })
    // Handle group conversation info updates
    socket.on(
      'conversation:update:info',
      async ({ conversationId, updatedName, avatarUpdated }) => {
        try {
          // Check if the conversation exists and is a group
          const conversation = await db.conversation.findFirst({
            where: {
              id: conversationId,
              isGroup: true,
            },
            include: {
              participants: true,
            },
          })

          if (!conversation) {
            return
          }

          // Get the user's name for the system message
          const user = await db.user.findUnique({
            where: { id: userId },
            select: { name: true },
          })

          if (!user) {
            return
          }

          // Create system message content based on what was updated
          let messageContent = ''

          if (updatedName && avatarUpdated) {
            messageContent = `${user.name} updated the group name and avatar`
          } else if (updatedName) {
            messageContent = `${user.name} updated the group name to "${updatedName}"`
          } else if (avatarUpdated) {
            messageContent = `${user.name} updated the group avatar`
          } else {
            return // Nothing was updated
          }

          // Create a system message
          const systemMessage = await db.message.create({
            data: {
              senderId: userId,
              conversationId,
              content: messageContent,
              type: 'SYSTEM',
            },
            include: {
              sender: { select: { id: true, name: true, avatar: true } },
            },
          })

          // Update conversation's last message
          await db.conversation.update({
            where: { id: conversationId },
            data: { lastMessageId: systemMessage.id, updatedAt: new Date() },
          })
          // Fetch the latest conversation data to broadcast
          const updatedConversation = await db.conversation.findUnique({
            where: { id: conversationId },
            select: {
              id: true,
              name: true,
              avatar: true,
            },
          })

          const roomName = `conversation_${conversationId}`

          // Broadcast the system message to all participants in the conversation
          io.in(roomName).emit('message:receive', {
            ...systemMessage,
            conversation,
          })
          // Broadcast the updated conversation info separately for real-time UI updates
          if (updatedConversation) {
            const payload = {
              conversationId: updatedConversation.id,
              name: updatedConversation.name,
              avatar: updatedConversation.avatar,
            }

            console.log('Broadcasting conversation:info:update with data:', payload)

            // Use broadcast to ensure all clients including sender receive the update
            io.in(roomName).emit('conversation:info:update', payload)

            // Also emit event to backup in case room broadcast fails
            conversation.participants.forEach(participant => {
              if (participant.userId) {
                io.to(`user_${participant.userId}`).emit('conversation:info:update', payload)
              }
            })
          }
        } catch (error) {
          console.error('Error processing conversation update:', error)
        }
      }
    ) // Handle adding user to group
    socket.on('conversation:add:user', async ({ conversationId, userIdToAdd }) => {
      try {
        // Check if the conversation exists and is a group
        const conversation = await db.conversation.findFirst({
          where: {
            id: conversationId,
            isGroup: true,
          },
          include: {
            participants: {
              include: {
                user: {
                  select: { 
                    id: true, 
                    name: true, 
                    avatar: true 
                  }
                }
              }
            }
          }
        })

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found or not a group' })
          return
        }

        // Check if the requesting user is a participant in the conversation
        const requestingUserParticipant = conversation.participants.find(
          participant => participant.userId === userId
        )

        if (!requestingUserParticipant) {
          socket.emit('error', { message: 'You are not a participant in this conversation' })
          return
        }

        // Check if the user to add exists
        const userToAdd = await db.user.findUnique({
          where: { id: userIdToAdd },
          select: { id: true, name: true, avatar: true }
        })

        if (!userToAdd) {
          socket.emit('error', { message: 'User not found' })
          return
        }

        // Get the current user's information
        const currentUser = await db.user.findUnique({
          where: { id: userId },
          select: { name: true }
        })

        if (!currentUser) {
          socket.emit('error', { message: 'Current user information not found' })
          return
        }

        // Check if user is already a participant
        const isAlreadyParticipant = conversation.participants.some(
          participant => participant.userId === userIdToAdd
        )

        if (isAlreadyParticipant) {
          socket.emit('error', { message: 'User is already a participant in this conversation' })
          return
        }

        // Add the user to the conversation
        const newParticipant = await db.conversationParticipant.create({
          data: {
            userId: userIdToAdd,
            conversationId: conversationId,
            role: ParticipantRole.MEMBER
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true
              }
            }
          }
        })

        // Create system message
        const systemMessage = await db.message.create({
          data: {
            content: `${userToAdd.name} was added to the conversation by ${currentUser.name}`,
            senderId: userId,
            conversationId: conversationId,
            type: MessageType.SYSTEM
          },
          include: {
            sender: { select: { id: true, name: true, avatar: true } }
          }
        })

        // Update last message
        await db.conversation.update({
          where: { id: conversationId },
          data: { lastMessageId: systemMessage.id, updatedAt: new Date() }
        })

        // Get updated conversation with all participants
        const updatedConversation = await db.conversation.findFirst({
          where: { id: conversationId },
          include: {
            participants: {
              include: {
                user: {
                  select: { id: true, name: true, avatar: true }
                }
              }
            }
          }
        })        
        const roomName = `conversation_${conversationId}`
        
        // 1. First, notify existing room participants that a new user is being added
        console.log(`Notifying existing participants about new user ${userIdToAdd}`)
        socket.to(roomName).emit('conversation:user:adding', {
          conversationId,
          userIdToAdd,
          addedBy: userId
        })

        // 2. Make sure all of the added user's sockets join the conversation room
        const addedUserSockets = await io.in(`user_${userIdToAdd}`).fetchSockets()
        console.log(`Found ${addedUserSockets.length} sockets for user ${userIdToAdd}`)
        for (const userSocket of addedUserSockets) {
          console.log(`Adding socket ${userSocket.id} to room ${roomName}`)
          await userSocket.join(roomName)
        }

        // 3. Notify the added user about being added to the conversation
        console.log(`Notifying user ${userIdToAdd} about being added to conversation ${conversationId}`)
        io.to(`user_${userIdToAdd}`).emit('conversation:added:to', {
          conversationId,
          addedBy: userId,
          conversation: updatedConversation
        })

        // 4. Wait for client acknowledgment before proceeding
        await new Promise(resolve => setTimeout(resolve, 300))

        // 5. Now broadcast the system message and final update to all participants
        console.log(`Broadcasting system message to room ${roomName}`)
        io.in(roomName).emit('message:receive', {
          ...systemMessage,
          conversation: updatedConversation
        })

        // 6. Finally broadcast the user added confirmation
        console.log(`Broadcasting final user addition confirmation to room ${roomName}`)
        io.in(roomName).emit('conversation:user:added', {
          conversationId,
          addedUserId: userIdToAdd,
          addedBy: userId,
          systemMessage,
          conversation: updatedConversation
        })

        // 7. Confirm to the sender
        socket.emit('conversation:add:user:success', {
          conversationId,
          addedUserId: userIdToAdd,
          conversation: updatedConversation
        })      } catch (error) {
        console.error('Socket add user to group error:', error)
        socket.emit('error', { message: 'Failed to add user to conversation' })
      }
    })
    
    // Handle user add notification - used when the user was already added via API
    socket.on('conversation:add:user:notify', async ({ conversationId, userIdToAdd }) => {
      try {
        // Check if the conversation exists and is a group
        const conversation = await db.conversation.findFirst({
          where: {
            id: conversationId,
            isGroup: true,
          },
          include: {
            participants: {
              include: {
                user: {
                  select: { 
                    id: true, 
                    name: true, 
                    avatar: true 
                  }
                }
              }
            }
          }
        })

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found or not a group' })
          return
        }

        // Check if the requesting user is a participant in the conversation
        const requestingUserParticipant = conversation.participants.find(
          participant => participant.userId === userId
        )

        if (!requestingUserParticipant) {
          socket.emit('error', { message: 'You are not a participant in this conversation' })
          return
        }

        // Check if the user to add is actually already added (should be since API was called)
        const userToAddParticipant = conversation.participants.find(
          participant => participant.userId === userIdToAdd
        )

        if (!userToAddParticipant) {
          socket.emit('error', { message: 'User not found in conversation participants' })
          return
        }

        // This event is just for notifications, the database actions were already done by the API call
        
        const roomName = `conversation_${conversationId}`
        
        // 1. First, notify existing room participants that a new user is being added
        console.log(`Notifying existing participants about new user ${userIdToAdd}`)
        socket.to(roomName).emit('conversation:user:adding', {
          conversationId,
          userIdToAdd,
          addedBy: userId
        })

        // 2. Make sure all of the added user's sockets join the conversation room
        const addedUserSockets = await io.in(`user_${userIdToAdd}`).fetchSockets()
        console.log(`Found ${addedUserSockets.length} sockets for user ${userIdToAdd}`)
        for (const userSocket of addedUserSockets) {
          console.log(`Adding socket ${userSocket.id} to room ${roomName}`)
          await userSocket.join(roomName)
        }

        // 3. Notify the added user about being added to the conversation
        console.log(`Notifying user ${userIdToAdd} about being added to conversation ${conversationId}`)
        io.to(`user_${userIdToAdd}`).emit('conversation:added:to', {
          conversationId,
          addedBy: userId,
          conversation
        })

        // 4. Wait for client acknowledgment before proceeding
        await new Promise(resolve => setTimeout(resolve, 300))

        // 5. Finally broadcast the user added confirmation
        console.log(`Broadcasting final user addition confirmation to room ${roomName}`)
        io.in(roomName).emit('conversation:user:added', {
          conversationId,
          addedUserId: userIdToAdd,
          addedBy: userId,
          conversation
        })        // 6. Confirm to the sender
        socket.emit('conversation:add:user:success', {
          conversationId,
          addedUserId: userIdToAdd,
          conversation
        })
      } catch (error) {
        console.error('Socket add user notify error:', error)
        socket.emit('error', { message: 'Failed to notify about added user' })
      }
    })
    
    // Handle role change notification - used when the user role was already changed via API
    socket.on('conversation:change:role:notify', async ({ conversationId, targetUserId, newRole }) => {
      try {
        // Check if the conversation exists and is a group
        const conversation = await db.conversation.findFirst({
          where: {
            id: conversationId,
            isGroup: true,
          },
          include: {
            participants: {
              include: {
                user: {
                  select: { 
                    id: true, 
                    name: true, 
                    avatar: true 
                  }
                }
              }
            }
          }
        })

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found or not a group' })
          return
        }

        // Check if the requesting user is a participant in the conversation with owner role
        const requestingUserParticipant = conversation.participants.find(
          participant => participant.userId === userId
        )

        if (!requestingUserParticipant || requestingUserParticipant.role !== 'OWNER') {
          socket.emit('error', { message: 'You do not have permission to change user roles' })
          return
        }

        // Check if the target user exists in the conversation
        const targetUserParticipant = conversation.participants.find(
          participant => participant.userId === targetUserId
        )

        if (!targetUserParticipant) {
          socket.emit('error', { message: 'Target user not found in conversation participants' })
          return
        }

        // Get user information for the system message
        const currentUser = await db.user.findUnique({
          where: { id: userId },
          select: { name: true }
        })

        const targetUser = await db.user.findUnique({
          where: { id: targetUserId },
          select: { name: true }
        })

        if (!currentUser || !targetUser) {
          socket.emit('error', { message: 'User information not found' })
          return
        }

        // Create system message about role change
        const systemMessage = await db.message.create({
          data: {
            content: `${targetUser.name} is now ${newRole === 'ADMIN' ? 'an admin' : 'a member'}`,
            senderId: userId,
            conversationId: conversationId,
            type: MessageType.SYSTEM
          },
          include: {
            sender: { select: { id: true, name: true, avatar: true } }
          }
        })

        // Update last message
        await db.conversation.update({
          where: { id: conversationId },
          data: { lastMessageId: systemMessage.id, updatedAt: new Date() }
        })

        // Notify all participants in the room
        const roomName = `conversation_${conversationId}`
        
        // Send system message to all participants
        io.in(roomName).emit('message:receive', {
          ...systemMessage,
          conversation
        })        // Also emit specific role change event for UI updates
        io.in(roomName).emit('conversation:role:changed', {
          conversationId,
          targetUserId,
          changedBy: userId,
          newRole,
          systemMessage
        })
        
        // Also send a direct message to the target user to ensure they get the update
        // This ensures the user whose role was changed gets the update even if they need to update their UI
        io.to(`user_${targetUserId}`).emit('conversation:role:changed', {
          conversationId,
          targetUserId,
          changedBy: userId,
          newRole,
          systemMessage
        })

        // Confirm to the sender
        socket.emit('conversation:change:role:success', {
          conversationId,
          targetUserId,
          newRole
        })
      } catch (error) {
        console.error('Socket change role notify error:', error)
        socket.emit('error', { message: 'Failed to notify about role change' })
      }
    })
    
    // Handle removing user from group
    socket.on('conversation:remove:user', async ({ conversationId, userIdToRemove }) => {
      try {
        // Check if the conversation exists and is a group
        const conversation = await db.conversation.findFirst({
          where: {
            id: conversationId,
            isGroup: true,
          },
          include: {
            participants: true,
          },
        })

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found or not a group' })
          return
        }

        // Check if the requesting user is a participant in the conversation
        const requestingUserParticipant = conversation.participants.find(
          participant => participant.userId === userId
        )

        if (!requestingUserParticipant) {
          socket.emit('error', { message: 'You are not a participant in this conversation' })
          return
        }

        // Check if the requesting user has permission to remove users
        // Only OWNER or ADMIN can remove users
        if (
          requestingUserParticipant.role !== ParticipantRole.OWNER &&
          requestingUserParticipant.role !== ParticipantRole.ADMIN &&
          userId !== userIdToRemove
        ) {
          socket.emit('error', { message: 'You do not have permission to remove users' })
          return
        }

        // Check if the user to remove exists in the conversation
        const userToRemoveParticipant = conversation.participants.find(
          participant => participant.userId === userIdToRemove
        )

        if (!userToRemoveParticipant) {
          socket.emit('error', { message: 'User is not a participant in this conversation' })
          return
        }

        // Cannot remove the owner unless it's the owner themselves leaving
        if (userIdToRemove === conversation.ownerId && userId !== conversation.ownerId) {
          socket.emit('error', { message: 'Cannot remove the conversation owner' })
          return
        }

        // Get names for system message
        const userToRemove = await db.user.findUnique({
          where: { id: userIdToRemove },
          select: { name: true },
        })

        const currentUser = await db.user.findUnique({
          where: { id: userId },
          select: { name: true },
        })

        if (!userToRemove || !currentUser) {
          socket.emit('error', { message: 'User information not found' })
          return
        }

        // Remove the participant
        await db.conversationParticipant.delete({
          where: {
            userId_conversationId: {
              userId: userIdToRemove,
              conversationId: conversationId,
            },
          },
        })

        // Create a system message indicating the user was removed
        let systemMessageContent = ''
        if (userId === userIdToRemove) {
          systemMessageContent = `${userToRemove.name} left the conversation`
        } else {
          systemMessageContent = `${userToRemove.name} was removed from the conversation by ${currentUser.name}`
        }

        const systemMessage = await db.message.create({
          data: {
            content: systemMessageContent,
            senderId: userId,
            conversationId: conversationId,
            type: MessageType.SYSTEM,
          },
          include: {
            sender: { select: { id: true, name: true, avatar: true } },
          },
        })

        // If the owner is leaving, transfer ownership to another participant if any remain
        if (userIdToRemove === conversation.ownerId) {
          const remainingParticipants = conversation.participants.filter(
            participant => participant.userId !== userIdToRemove
          )

          if (remainingParticipants.length > 0) {
            // First try to find an admin to promote
            const adminParticipant = remainingParticipants.find(
              participant => participant.role === ParticipantRole.ADMIN
            )

            // If no admin, promote the first member
            const newOwnerId = adminParticipant
              ? adminParticipant.userId
              : remainingParticipants[0].userId

            await db.conversation.update({
              where: { id: conversationId },
              data: { ownerId: newOwnerId },
            })

            await db.conversationParticipant.update({
              where: {
                userId_conversationId: {
                  userId: newOwnerId,
                  conversationId: conversationId,
                },
              },
              data: { role: ParticipantRole.OWNER },
            })

            const newOwner = await db.user.findUnique({
              where: { id: newOwnerId },
              select: { name: true },
            })

            if (newOwner) {
              await db.message.create({
                data: {
                  content: `${newOwner.name} is now the owner of this conversation`,
                  senderId: userId,
                  conversationId: conversationId,
                  type: MessageType.SYSTEM,
                },
              })
            }
          }
        }

        // Update conversation with last message
        await db.conversation.update({
          where: { id: conversationId },
          data: {
            lastMessageId: systemMessage.id,
            updatedAt: new Date(),
          },
        })

        // Notify all participants in the conversation room about the removal
        const roomName = `conversation_${conversationId}`

        // Include updated conversation participants in the response
        const updatedConversation = await db.conversation.findFirst({
          where: { id: conversationId },
          include: {
            participants: {
              include: {
                user: {
                  select: { id: true, name: true, avatar: true },
                },
              },
            },
          },
        })

        io.in(roomName).emit('conversation:user:removed', {
          conversationId,
          removedUserId: userIdToRemove,
          removedBy: userId,
          systemMessage,
          conversation: updatedConversation,
        })

        // Notify the removed user that they've been removed
        if (userId !== userIdToRemove) {
          io.to(`user_${userIdToRemove}`).emit('conversation:removed:from', {
            conversationId,
            removedBy: userId,
          })

          // Make the removed user leave the room
          const removedUserSockets = await io.in(`user_${userIdToRemove}`).fetchSockets()
          for (const socket of removedUserSockets) {
            socket.leave(`conversation_${conversationId}`)
          }
        }

        // Confirm to the sender
        socket.emit('conversation:remove:user:success', {
          conversationId,
          removedUserId: userIdToRemove,
        })
      } catch (error) {
        console.error('Socket remove user from group error:', error)
        socket.emit('error', { message: 'Failed to remove user from conversation' })
      }
    })

    // Mark messages as read
    socket.on('message:read', async ({ conversationId }) => {
      try {
        await db.message.updateMany({
          where: {
            conversationId: Number(conversationId),
            senderId: { not: userId },
            isRead: false,
          },
          data: { isRead: true },
        })

        const roomName = `conversation_${conversationId}`
        socket.to(roomName).emit('message:read:update', { conversationId, userId })
      } catch (error) {
        console.error('Error marking messages as read:', error)
        socket.emit('error', { message: 'Failed to mark messages as read' })
      }
    })

    // Message reactions
    socket.on('message:reaction', async ({ messageId, conversationId, type }) => {
      try {
        // Verify the message exists and user is a participant
        const message = await db.message.findFirst({
          where: {
            id: messageId,
            conversationId,
            conversation: {
              participants: {
                some: {
                  userId,
                },
              },
            },
          },
        })

        if (!message) {
          return socket.emit('error', { message: 'Message not found or access denied' })
        }

        // Check if the user already has a reaction of this type for this message
        const existingReaction = await db.messageReaction.findUnique({
          where: {
            messageId_userId_type: {
              messageId,
              userId,
              type,
            },
          },
        })

        // If the reaction already exists, remove it (toggle behavior)
        if (existingReaction) {
          await db.messageReaction.delete({
            where: {
              messageId_userId_type: {
                messageId,
                userId,
                type,
              },
            },
          })
        } else {
          // If the reaction doesn't exist, create it
          await db.messageReaction.create({
            data: {
              messageId,
              userId,
              type,
            },
          })
        }

        // Get all reactions for this message grouped by type
        const allReactions = await db.messageReaction.groupBy({
          by: ['type'],
          where: {
            messageId,
          },
          _count: {
            type: true,
          },
        })
        // Format the reactions for the response
        const formattedReactions = allReactions.reduce(
          (acc: Record<string, number>, curr) => {
            acc[curr.type] = curr._count.type
            return acc
          },
          {} as Record<string, number>
        )

        // Get this user's reactions for the updated UI state
        const userReactions = await db.messageReaction.findMany({
          where: {
            messageId,
            userId,
          },
          select: {
            type: true,
          },
        })
        // Broadcast reaction update to all users in the conversation
        const roomName = `conversation_${conversationId}`
        io.in(roomName).emit('message:reaction:update', {
          messageId,
          conversationId,
          reactions: formattedReactions,
          userId,
          userReactions: userReactions.map(r => r.type), // Include user's reactions in the update
        })
      } catch (error) {
        console.error('Socket message reaction error:', error)
        socket.emit('error', { message: 'Failed to process message reaction' })
      }
    }) // Friend request handling
    socket.on('friend:request:send', async ({ receiverId }) => {
      try {
        console.log(`User ${userId} sending friend request notification to user ${receiverId}`)

        // Get the sender's data to provide more context
        const sender = await db.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            avatar: true,
          },
        })

        if (!sender) {
          return socket.emit('error', { message: 'Sender not found' })
        }

        // Look up existing friend request in the database
        const existingRequest = await db.friendRequest.findFirst({
          where: {
            senderId: userId,
            receiverId: receiverId,
            status: 'PENDING',
          },
          include: {
            sender: {
              select: {
                id: true,
                name: true,
                email: true,
                phoneNumber: true,
                avatar: true,
              },
            },
          },
        })

        // Emit to the receiver's room with sender info
        io.to(`user_${receiverId}`).emit(
          'friend:request',
          existingRequest || {
            id: Date.now(), // temporary ID for notification
            sender,
            receiverId,
            status: 'PENDING',
            createdAt: new Date(),
          }
        )
      } catch (error) {
        console.error('Socket friend request error:', error)
        socket.emit('error', { message: 'Failed to send friend request notification' })
      }
    }) // Handle friend request status changes
    socket.on('friend:request:status', async ({ requestId, status, senderId }) => {
      try {
        console.log(
          `User ${userId} changing friend request status for request ${requestId} to ${status}`
        )

        // Verify the friend request exists and belongs to this user
        const friendRequest = await db.friendRequest.findFirst({
          where: {
            id: requestId,
            receiverId: userId,
            senderId: senderId,
          },
        })

        if (!friendRequest) {
          console.error(
            `Friend request not found: ID ${requestId}, senderId ${senderId}, receiverId ${userId}`
          )
          return socket.emit('error', { message: 'Friend request not found or unauthorized' })
        }        // Emit detailed information including both users' IDs
        if (status === 'ACCEPTED') {
          // Update the friend request status in the database
          await db.friendRequest.update({
            where: { id: requestId },
            data: { status: 'ACCEPTED' },
          })
            // Create a new conversation between the users (if one doesn't already exist)
          // First check if they already have a conversation
          const existingConversation = await db.conversation.findFirst({
            where: {
              isGroup: false,
              AND: [
                {
                  participants: {
                    some: {
                      userId: userId
                    }
                  }
                },
                {
                  participants: {
                    some: {
                      userId: senderId
                    }
                  }
                }
              ]
            }
          });
            // Only create a new conversation if one doesn't already exist
          let newConversation = existingConversation;
          if (!existingConversation) {
            // Create a new conversation between the two users
            newConversation = await db.conversation.create({
              data: {
                isGroup: false,
                ownerId: userId,
                participants: {
                  createMany: {
                    data: [
                      { userId: userId, role: 'MEMBER' },
                      { userId: senderId, role: 'MEMBER' },
                    ]
                  }
                }
              },
              include: {
                participants: {
                  include: {
                    user: true,
                  },
                },
              }
            });
            
            console.log(`Created new conversation ${newConversation.id} for users ${userId} and ${senderId}`);
            
            // Broadcast the new conversation to both users
            if (newConversation) {
              io.to(`user_${userId}`).emit('conversation:added:to', {
                conversationId: newConversation.id,
                conversation: newConversation
              });
              
              io.to(`user_${senderId}`).emit('conversation:added:to', {
                conversationId: newConversation.id,
                conversation: newConversation
              });
            }
          }

          // Use io.to to send to a specific user's room
          io.to(`user_${senderId}`).emit('friend:request:accepted', {
            requestId,
            senderId,
            receiverId: userId,
          })
          console.log(`Friend request ${requestId} accepted by user ${userId}`)
        } else if (status === 'REJECTED') {
          // Update the friend request status in the database
          await db.friendRequest.update({
            where: { id: requestId },
            data: { status: 'REJECTED' },
          })

          // Send detailed rejection information
          io.to(`user_${senderId}`).emit('friend:request:rejected', {
            requestId,
            senderId,
            receiverId: userId,
          })
          console.log(`Friend request ${requestId} rejected by user ${userId}`)
        }
      } catch (error) {
        console.error('Socket friend request status error:', error)
        socket.emit('error', { message: 'Failed to update friend request status' })
      }
    })

    // Handle user info updates (name, bio, avatar)
    socket.on('user:info:update', async ({ name, bio, avatar }) => {
      try {
        // Update user info in database
        const updatedUser = await db.user.update({
          where: { id: userId },
          data: {
            ...(name && { name }),
            ...(bio !== undefined && { bio }),
            ...(avatar && { avatar }),
          },
          select: {
            id: true,
            name: true,
            bio: true,
            avatar: true,
          },
        })

        // Find all conversations where this user is a participant
        const userConversations = await db.conversationParticipant.findMany({
          where: { userId },
          include: {
            conversation: {
              include: {
                participants: {
                  select: { userId: true },
                },
              },
            },
          },
        })

        // Get all unique user IDs who have conversations with this user
        const connectedUserIds = new Set<number>()
        
        userConversations.forEach(({ conversation }) => {
          conversation.participants.forEach(({ userId: participantId }) => {
            if (participantId !== userId) {
              connectedUserIds.add(participantId)
            }
          })
        })

        // Prepare the user update payload
        const userUpdatePayload = {
          userId: updatedUser.id,
          name: updatedUser.name,
          bio: updatedUser.bio,
          avatar: updatedUser.avatar,
        }

        // Notify all connected users about the user info update
        connectedUserIds.forEach((connectedUserId) => {
          io.to(`user_${connectedUserId}`).emit('user:info:updated', userUpdatePayload)
        })

        // Also broadcast to all conversation rooms this user is part of
        userConversations.forEach(({ conversation }) => {
          const roomName = `conversation_${conversation.id}`
          io.in(roomName).emit('user:info:updated', userUpdatePayload)
        })

        // Confirm to the user who updated their info
        socket.emit('user:info:update:success', updatedUser)

        console.log(`User ${userId} updated their info, notified ${connectedUserIds.size} connected users`)
      } catch (error) {
        console.error('Socket user info update error:', error)
        socket.emit('error', { message: 'Failed to update user info' })
      }
    })

    // Handle avatar update specifically
    socket.on('user:avatar:update', async ({ avatar }) => {
      try {
        // Update user avatar in database
        const updatedUser = await db.user.update({
          where: { id: userId },
          data: { avatar },
          select: {
            id: true,
            name: true,
            bio: true,
            avatar: true,
          },
        })

        // Find all conversations where this user is a participant
        const userConversations = await db.conversationParticipant.findMany({
          where: { userId },
          include: {
            conversation: {
              include: {
                participants: {
                  select: { userId: true },
                },
              },
            },
          },
        })

        // Get all unique user IDs who have conversations with this user
        const connectedUserIds = new Set<number>()
        
        userConversations.forEach(({ conversation }) => {
          conversation.participants.forEach(({ userId: participantId }) => {
            if (participantId !== userId) {
              connectedUserIds.add(participantId)
            }
          })
        })

        // Prepare the user update payload
        const userUpdatePayload = {
          userId: updatedUser.id,
          name: updatedUser.name,
          bio: updatedUser.bio,
          avatar: updatedUser.avatar,
        }

        // Notify all connected users about the avatar update
        connectedUserIds.forEach((connectedUserId) => {
          io.to(`user_${connectedUserId}`).emit('user:info:updated', userUpdatePayload)
        })

        // Also broadcast to all conversation rooms this user is part of
        userConversations.forEach(({ conversation }) => {
          const roomName = `conversation_${conversation.id}`
          io.in(roomName).emit('user:info:updated', userUpdatePayload)
        })

        // Confirm to the user who updated their avatar
        socket.emit('user:avatar:update:success', updatedUser)

        console.log(`User ${userId} updated their avatar, notified ${connectedUserIds.size} connected users`)
      } catch (error) {
        console.error('Socket user avatar update error:', error)
        socket.emit('error', { message: 'Failed to update user avatar' })
      }
    })    // Handle group creation notification
    socket.on('conversation:group:created', async ({ conversationId, participantIds }) => {
      try {
        // Verify the conversation exists and the user is the creator
        const conversation = await db.conversation.findFirst({
          where: {
            id: conversationId,
            isGroup: true,
            ownerId: userId
          },
          include: {
            participants: {
              include: {
                user: {
                  select: { 
                    id: true, 
                    name: true, 
                    avatar: true 
                  }
                }
              }
            },
            owner: {
              select: {
                id: true,
                name: true,
                avatar: true
              }
            }
          }
        })

        if (!conversation) {
          socket.emit('error', { message: 'Conversation not found or you are not the owner' })
          return
        }

        console.log(`Group conversation created: ${conversationId} by user ${userId}`)

        // Notify all participants about the new group
        for (const participantId of participantIds) {
          if (participantId !== userId) { // Don't notify the creator
            io.to(`user_${participantId}`).emit('conversation:added', {
              conversation,
              addedBy: userId
            })
            
            // Also make the participant join the conversation room
            const participantSockets = await io.in(`user_${participantId}`).fetchSockets()
            for (const participantSocket of participantSockets) {
              await participantSocket.join(`conversation_${conversationId}`)
            }
          }
        }

        // Confirm to the creator
        socket.emit('conversation:group:created:success', { conversation })

      } catch (error) {
        console.error('Error processing group creation notification:', error)
        socket.emit('error', { message: 'Failed to notify about group creation' })
      }
    })
    
    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`User ${userId} disconnected: ${socket.id}`)
      socket.leave(`user_${userId}`)
      io.emit('user:offline', { userId })
    })
  })

  return io
}
