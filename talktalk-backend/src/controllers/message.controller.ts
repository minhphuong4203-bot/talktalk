import { db } from '@/lib/db'
import {
  forwardMessageSchema,
  MediaAttachment,
  replyMessageSchema,
  sendMessageSchema,
  searchMessageSchema,
} from '@/schemas/message.schema'
import { uploadFileToS3 } from '@/services/s3.service'
import { CustomRequest } from '@/types/auth.type'
import { MessageType } from '@/types/prisma.types'
import {
  sendBadRequestResponse,
  sendErrorResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
} from '@/utils/apiResponse'
import { Response } from 'express'

/**
 * Helper function to get all recipients (non-sender participants) of a message in a conversation
 */
async function getMessageRecipients(conversationId: number, senderId: number) {
  const participants = await db.conversationParticipant.findMany({
    where: {
      conversationId,
      userId: {
        not: senderId,
      },
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          avatar: true,
        },
      },
    },
  })

  return participants.map(p => p.user)
}

export const getMessagesByConversationId = async (req: CustomRequest, res: Response) => {
  try {
    const { conversationId } = req.params
    const userId = req.userId
    const { page = 1, limit = 50 } = req.query

    if (!conversationId || !userId) {
      return sendBadRequestResponse(res, 'Missing required parameters')
    }

    // Verify user is a participant in this conversation
    const conversation = await db.conversation.findFirst({
      where: {
        id: Number(conversationId),
        participants: {
          some: { userId },
        },
      },
    })

    if (!conversation) {
      return sendUnauthorizedResponse(res, 'Not authorized to access this conversation')
    }    // Get messages with pagination
    const skip = (Number(page) - 1) * Number(limit)
    const messages = await db.message.findMany({
      where: {
        conversationId: Number(conversationId),
        // Filter out messages that have been deleted for this user
        userStates: {
          none: {
            userId: userId,
            isDeletedForUser: true,
          },
        },
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
        mediaAttachments: true,
        replyTo: {
          select: {
            id: true,
            content: true,
            senderId: true,
          },
        },
        reactions: {
          select: {
            type: true,
            userId: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: Number(limit),
    })

    // Mark unread messages as read
    await db.message.updateMany({
      where: {
        conversationId: Number(conversationId),
        senderId: { not: userId },
        isRead: false,
      },
      data: { isRead: true },
    })    // Process messages to include reaction data in the expected format
    const processedMessages = messages.map(message => {
      // Group reactions by type and count them
      const reactions = message.reactions.reduce((acc: any, reaction) => {
        if (!acc[reaction.type]) {
          acc[reaction.type] = 0;
        }
        acc[reaction.type]++;
        return acc;
      }, {});
      
      // Get this user's reactions for this message
      const userReactions = message.reactions
        .filter(reaction => reaction.userId === userId)
        .map(reaction => reaction.type);
        
      // Omit reactions from the returned message to avoid sending raw data
      const { reactions: _, ...messageWithoutReactions } = message;
      
      return {
        ...messageWithoutReactions,
        reactions,
        userReactions,
        // For backward compatibility
        likeCount: reactions['LIKE'] || 0
      };
    });
    
    sendSuccessResponse(res, {
      messages: processedMessages.reverse(), // Return in ascending order
      pagination: {
        page: Number(page),
        limit: Number(limit),
        hasMore: messages.length === Number(limit),
      },
    })
  } catch (error) {
    console.error('Get messages error:', error)
    sendErrorResponse(res, 'Failed to fetch messages')
  }
}

export const sendMessage = async (req: CustomRequest, res: Response) => {
  const { conversationId, content, replyToId, mediaAttachments } = req.body
  const userId = req.userId

  try {
    // Validate request
    const validationResult = sendMessageSchema.safeParse({
      conversationId,
      content,
      replyToId,
      mediaAttachments,
    })
    if (!validationResult.success || !userId) {
      return sendBadRequestResponse(res, 'Invalid request data')
    }

    // Verify that the conversation exists and the user is a participant
    const conversation = await db.conversation.findFirst({
      where: {
        id: conversationId,
        participants: {
          some: {
            userId: userId,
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
      return sendUnauthorizedResponse(res, 'Conversation not found or you are not a participant')
    }

    // Create the message
    const newMessage = await db.message.create({
      data: {
        senderId: userId,
        conversationId: conversation.id,
        content,
        replyToId: replyToId || null,
        ...(mediaAttachments && {
          mediaAttachments: {
            createMany: {
              data: mediaAttachments.map((attachment: MediaAttachment) => ({
                url: attachment.url,
                fileName: attachment.fileName,
                fileType: attachment.fileType,
                fileSize: attachment.fileSize,
                thumbnailUrl: attachment.thumbnailUrl,
              })),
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
    await db.conversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageId: newMessage.id,
        updatedAt: new Date(),
      },
    })

    // Get all recipients of this message
    const recipients = await getMessageRecipients(conversation.id, userId)

    sendSuccessResponse(res, {
      ...newMessage,
      recipients,
    })
  } catch (error) {
    console.error('Send message error:', error)
    sendErrorResponse(res, 'Failed to send message')
  }
}

export const uploadMultipleMessageAttachments = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const files = req.files as Express.Multer.File[]

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (!files || files.length === 0) {
      return sendBadRequestResponse(res, 'No files uploaded')
    }

    // Process each file and upload to S3
    const uploadPromises = files.map(async file => {
      const fileUrl = await uploadFileToS3(file)

      return {
        url: fileUrl,
        fileName: file.originalname,
        fileType: file.mimetype,
        fileSize: file.size,
        thumbnailUrl: file.mimetype.startsWith('image/') ? fileUrl : undefined,
      }
    })

    // Wait for all uploads to complete
    const uploadedFiles = await Promise.all(uploadPromises)

    sendSuccessResponse(res, uploadedFiles)
  } catch (error) {
    console.error('Multiple file upload error:', error)
    sendErrorResponse(res, 'Failed to upload files')
  }
}

export const forwardMessage = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { messageId, conversationId } = req.body

    // Validate request
    const validationResult = forwardMessageSchema.safeParse({
      messageId,
      conversationId,
    })

    if (!validationResult.success || !userId) {
      return sendBadRequestResponse(res, 'Invalid request data')
    }

    // Find the message to forward
    const originalMessage = await db.message.findUnique({
      where: {
        id: messageId,
      },
      include: {
        mediaAttachments: true,
      },
    })

    if (!originalMessage) {
      return sendBadRequestResponse(res, 'Message not found', 404)
    }

    // Verify that the conversation exists and the user is a participant
    const conversation = await db.conversation.findFirst({
      where: {
        id: conversationId,
        participants: {
          some: {
            userId: userId,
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
      return sendUnauthorizedResponse(res, 'Conversation not found or you are not a participant')
    }

    // Prepare media attachments data if needed
    let mediaAttachmentsData
    if (originalMessage.mediaAttachments && originalMessage.mediaAttachments.length > 0) {
      mediaAttachmentsData = {
        createMany: {
          data: originalMessage.mediaAttachments.map(
            (attachment: {
              url: string
              fileName?: string | null
              fileType?: string | null
              fileSize?: number | null
              thumbnailUrl?: string | null
            }) => ({
              url: attachment.url,
              fileName: attachment.fileName,
              fileType: attachment.fileType,
              fileSize: attachment.fileSize,
              thumbnailUrl: attachment.thumbnailUrl,
            })
          ),
        },
      }
    }

    // Create the forwarded message with explicit data structure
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

    // Get all recipients of this message
    const recipients = await getMessageRecipients(conversation.id, userId)

    sendSuccessResponse(res, {
      ...newMessage,
      recipients,
    })
  } catch (error) {
    console.error('Forward message error:', error)
    sendErrorResponse(res, 'Failed to forward message')
  }
}

export const deleteMessageById = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { messageId } = req.params

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (!messageId || isNaN(parseInt(messageId))) {
      return sendBadRequestResponse(res, 'Invalid message ID')
    }

    // Find message with conversation details
    const message = await db.message.findUnique({
      where: {
        id: parseInt(messageId),
      },
      include: {
        conversation: {
          include: {
            participants: {
              where: {
                userId: userId,
              },
            },
          },
        },
      },
    })

    // Check if message exists
    if (!message) {
      return sendBadRequestResponse(res, 'Message not found')
    }

    // Check if user is the sender of the message
    if (message.senderId !== userId) {
      return sendUnauthorizedResponse(res, 'You are not authorized to delete this message')
    }

    // Check if user is a participant in the conversation
    if (message.conversation.participants.length === 0) {
      return sendUnauthorizedResponse(res, 'You are not a participant of this conversation')
    }

    // If message is lastMessage of conversation, find previous message to update
    if (message.conversation.lastMessageId === message.id) {
      const previousMessage = await db.message.findFirst({
        where: {
          conversationId: message.conversationId,
          id: {
            not: message.id,
          },
          isDeleted: false,
        },
        orderBy: {
          createdAt: 'desc',
        },
      })

      // Update conversation's lastMessageId
      await db.conversation.update({
        where: {
          id: message.conversationId,
        },
        data: {
          lastMessageId: previousMessage ? previousMessage.id : null,
          updatedAt: new Date(),
        },
      })
    }

    // Delete the message
    await db.message.delete({
      where: {
        id: parseInt(messageId),
      },
    })

    // Get all participants in the conversation to broadcast the delete event
    const participants = await db.conversationParticipant.findMany({
      where: { conversationId: message.conversationId },
      select: { userId: true },
    })

    // Get access to the socket.io instance
    const io = req.app.get('io')

    if (io) {
      const payload = {
        messageId: parseInt(messageId),
        conversationId: message.conversationId,
        deletedBy: userId,
      }

      // Broadcast to all participants directly
      participants.forEach((participant: { userId: number }) => {
        io.to(`user_${participant.userId}`).emit('message:delete', payload)
      })

      // Also broadcast to the conversation room
      const roomName = `conversation_${message.conversationId}`
      io.in(roomName).emit('message:delete', payload)
    }

    sendSuccessResponse(res, null, 'Message deleted successfully')
  } catch (error) {
    console.error('Delete message error:', error)
    sendErrorResponse(res, 'Failed to delete message')
  }
}

export const unsendMessageById = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { messageId } = req.params

    // Check if user is authenticated
    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    // Validate messageId
    if (!messageId || isNaN(parseInt(messageId))) {
      return sendBadRequestResponse(res, 'Invalid message ID')
    }

    // Find the message
    const message = await db.message.findUnique({
      where: {
        id: parseInt(messageId),
      },
      include: {
        conversation: {
          select: {
            id: true,
            lastMessageId: true,
            participants: {
              where: {
                userId: userId,
              },
            },
          },
        },
      },
    })

    // Check if message exists
    if (!message) {
      return sendBadRequestResponse(res, 'Message not found')
    }

    // Check if user is the sender of the message
    if (message.senderId !== userId) {
      return sendUnauthorizedResponse(res, 'You are not authorized to unsend this message')
    }

    // Check if user is a participant in the conversation
    if (message.conversation.participants.length === 0) {
      return sendUnauthorizedResponse(res, 'You are not a participant of this conversation')
    }

    // If this message is the last message in the conversation, find the previous message to update
    if (message.conversation.lastMessageId === message.id) {
      const previousMessage = await db.message.findFirst({
        where: {
          conversationId: message.conversationId,
          id: {
            not: message.id,
          },
          isDeleted: false,
        },
        orderBy: {
          createdAt: 'desc',
        },
      })

      // Update the conversation's lastMessageId
      await db.conversation.update({
        where: {
          id: message.conversationId,
        },
        data: {
          lastMessageId: previousMessage ? previousMessage.id : null,
          updatedAt: new Date(),
        },
      })
    }

    // Get current timestamp
    const now = new Date()

    // Soft delete the message by marking it as deleted with timestamp
    const updatedMessage = await db.message.update({
      where: {
        id: parseInt(messageId),
      },
      data: {
        isDeleted: true,
        deletedAt: now,
        content: 'This message has been unsent', // Replace the content
        updatedAt: now, // Also update the updatedAt timestamp
        type: MessageType.SYSTEM,
      },
    })

    // Get all participants in the conversation to broadcast the unsend event
    const participants = await db.conversationParticipant.findMany({
      where: { conversationId: message.conversationId },
      select: { userId: true },
    })

    // Get access to the socket.io instance
    const io = req.app.get('io')

    if (io) {
      const payload = {
        messageId: parseInt(messageId),
        conversationId: message.conversationId,
        deletedAt: updatedMessage.deletedAt,
      }

      // Broadcast to all participants directly
      participants.forEach((participant: { userId: number }) => {
        io.to(`user_${participant.userId}`).emit('message:unsend', payload)
      })

      // Also broadcast to the conversation room
      const roomName = `conversation_${message.conversationId}`
      io.in(roomName).emit('message:unsend', payload)
    }

    // Return success response
    sendSuccessResponse(res, null, 'Message unsent successfully')
  } catch (error) {
    console.error('Unsend message error:', error)
    sendErrorResponse(res, 'Failed to unsend message')
  }
}

export const likeMessage = async (req: CustomRequest, res: Response) => {
  try {
    const { messageId } = req.params
    const userId = req.userId

    // Validate input parameters
    if (!messageId || isNaN(Number(messageId))) {
      return sendBadRequestResponse(res, 'Invalid message ID')
    }
    if (!userId) {
      return sendUnauthorizedResponse(res, 'User not authenticated')
    }

    // Find message and check if user is a participant
    const message = await db.message.findUnique({
      where: { id: Number(messageId) },
      include: {
        conversation: {
          include: {
            participants: {
              where: {
                userId: userId,
              },
            },
          },
        },
      },
    })

    // Check if message exists and is not deleted
    if (!message || message.isDeleted) {
      return sendBadRequestResponse(res, 'Message not found or has been deleted')
    }

    // Check if user is a participant in the conversation
    if (message.conversation.participants.length === 0) {
      return sendUnauthorizedResponse(res, 'You are not authorized to like this message')
    }

    // Check if the user already has a LIKE reaction for this message
    const existingReaction = await db.messageReaction.findUnique({
      where: {
        messageId_userId_type: {
          messageId: Number(messageId),
          userId,
          type: 'LIKE',
        },
      },
    })

    if (existingReaction) {
      // If reaction exists, remove it (toggle behavior)
      await db.messageReaction.delete({
        where: {
          messageId_userId_type: {
            messageId: Number(messageId),
            userId,
            type: 'LIKE',
          },
        },
      })
    } else {
      // If no reaction, create one
      await db.messageReaction.create({
        data: {
          messageId: Number(messageId),
          userId,
          type: 'LIKE',
        },
      })
    }

    // For backward compatibility, also update the message's likeCount
    const likeCount = await db.messageReaction.count({
      where: {
        messageId: Number(messageId),
        type: 'LIKE',
      },
    })
    
    const updatedMessage = await db.message.update({
      where: { id: Number(messageId) },
      data: { likeCount },
      select: { likeCount: true },
    })

    // Get all reactions for this message
    const allReactions = await db.messageReaction.groupBy({
      by: ['type'],
      where: {
        messageId: Number(messageId),
      },
      _count: {
        type: true,
      },
    })

    // Format the reactions for the response
    const formattedReactions = allReactions.reduce((acc, curr) => {
      acc[curr.type] = curr._count.type
      return acc
    }, {} as Record<string, number>)

    // Get socket.io instance to emit events
    const io = req.app.get('io')
    if (io) {
      const payload = {
        messageId: Number(messageId),
        conversationId: message.conversationId,
        reactions: formattedReactions,
        userId,
      }

      // Broadcast to all participants in the conversation
      const roomName = `conversation_${message.conversationId}`
      io.in(roomName).emit('message:reaction:update', payload)
    }

    // Return success response with both old and new formats
    sendSuccessResponse(res, { 
      likeCount: updatedMessage.likeCount,
      reactions: formattedReactions,
      added: !existingReaction
    })
  } catch (error) {
    console.error('Like message error:', error)
    sendErrorResponse(res, 'Failed to like message')
  }
}

export const deleteSenderMessageById = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { messageId } = req.params

    // Check if user is authenticated
    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    // Validate messageId
    if (!messageId || isNaN(parseInt(messageId))) {
      return sendBadRequestResponse(res, 'Invalid message ID')
    }

    // Find the message
    const message = await db.message.findUnique({
      where: {
        id: parseInt(messageId),
      },
      include: {
        conversation: {
          include: {
            participants: {
              where: {
                userId: userId,
              },
            },
          },
        },
      },
    })

    // Check if message exists
    if (!message) {
      return sendBadRequestResponse(res, 'Message not found')
    }

    // Check if user is the sender of the message
    if (message.senderId !== userId) {
      return sendUnauthorizedResponse(
        res,
        'You are not authorized to delete this message for yourself'
      )
    }

    // Check if user is a participant in the conversation
    if (message.conversation.participants.length === 0) {
      return sendUnauthorizedResponse(res, 'You are not a participant of this conversation')
    }

    // Create or update MessageUserState to mark this message as deleted for the sender
    await db.messageUserState.upsert({
      where: {
        messageId_userId: {
          messageId: parseInt(messageId),
          userId: userId,
        },
      },
      update: {
        isDeletedForUser: true,
        updatedAt: new Date(),
      },
      create: {
        messageId: parseInt(messageId),
        userId: userId,
        isDeletedForUser: true,
        updatedAt: new Date(),
      },
    })

    // Get access to the socket.io instance
    const io = req.app.get('io')

    if (io) {
      const payload = {
        messageId: parseInt(messageId),
        conversationId: message.conversationId,
        userId: userId, // User for whom the message is deleted
        deletedBy: userId, // User who performed the deletion
      }

      // Emit socket event to the specific user (which is the sender in this case)
      io.to(`user_${userId}`).emit('message:delete:for:sender', payload)
    }

    // Return success response
    sendSuccessResponse(res, null, 'Message deleted for you successfully')
  } catch (error) {
    console.error('Delete message for sender error:', error)
    sendErrorResponse(res, 'Failed to delete message for sender')
  }
}

/**
 * Delete a message for the receiver only, without affecting the sender's view
 */
export const deleteReceiverMessageById = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { messageId } = req.params

    // Check if user is authenticated
    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    // Validate messageId
    if (!messageId || isNaN(parseInt(messageId))) {
      return sendBadRequestResponse(res, 'Invalid message ID')
    }

    // Find the message
    const message = await db.message.findUnique({
      where: {
        id: parseInt(messageId),
      },
      include: {
        conversation: {
          include: {
            participants: {
              where: {
                userId: userId,
              },
            },
          },
        },
      },
    })

    // Check if message exists
    if (!message) {
      return sendBadRequestResponse(res, 'Message not found')
    }

    // Check if user is a participant in the conversation
    if (message.conversation.participants.length === 0) {
      return sendUnauthorizedResponse(res, 'You are not a participant of this conversation')
    }

    // Check if user is NOT the sender of the message
    if (message.senderId === userId) {
      return sendBadRequestResponse(
        res,
        'This method is for receivers. Use deleteSenderMessageById for your own messages'
      )
    }

    // Create or update MessageUserState to mark this message as deleted for the receiver
    await db.messageUserState.upsert({
      where: {
        messageId_userId: {
          messageId: parseInt(messageId),
          userId: userId,
        },
      },
      update: {
        isDeletedForUser: true,
        updatedAt: new Date(),
      },
      create: {
        messageId: parseInt(messageId),
        userId: userId,
        isDeletedForUser: true,
        updatedAt: new Date(),
      },
    })

    // Get access to the socket.io instance
    const io = req.app.get('io')

    if (io) {
      const payload = {
        messageId: parseInt(messageId),
        conversationId: message.conversationId,
        userId: userId, // User for whom the message is deleted
        deletedBy: userId, // User who performed the deletion
      }

      // Emit socket event to the receiver only
      io.to(`user_${userId}`).emit('message:delete:for:receiver', payload)
    }

    // Return success response
    sendSuccessResponse(res, null, 'Message deleted for you successfully!')
  } catch (error) {
    console.error('Delete message for receiver error:', error)
    sendErrorResponse(res, 'Failed to delete message for receiver')
  }
}

export const replyToMessage = async (req: CustomRequest, res: Response) => {
  const { conversationId, content, replyToId, mediaAttachments } = req.body
  const userId = req.userId

  try {
    // Validate request using schema
    const validationResult = replyMessageSchema.safeParse({
      conversationId,
      content,
      replyToId,
      mediaAttachments,
    })

    if (!validationResult.success || !userId) {
      return sendBadRequestResponse(res, 'Invalid request data')
    }

    // Validate conversation exists and user is a participant
    const conversation = await db.conversation.findFirst({
      where: {
        id: conversationId,
        participants: {
          some: {
            userId: userId,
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
      return sendUnauthorizedResponse(res, 'Conversation not found or you are not a participant')
    }

    // Verify that the referenced message exists in this conversation
    const referencedMessage = await db.message.findFirst({
      where: {
        id: replyToId,
        conversationId: conversationId,
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    })

    if (!referencedMessage) {
      return sendBadRequestResponse(res, 'Referenced message not found in this conversation')
    }

    // Create the reply message
    const newReplyMessage = await db.message.create({
      data: {
        senderId: userId,
        conversationId: conversation.id,
        content,
        replyToId: replyToId,
        ...(mediaAttachments && {
          mediaAttachments: {
            createMany: {
              data: mediaAttachments.map((attachment: MediaAttachment) => ({
                url: attachment.url,
                fileName: attachment.fileName,
                fileType: attachment.fileType,
                fileSize: attachment.fileSize,
                thumbnailUrl: attachment.thumbnailUrl,
              })),
            },
          },
        }),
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

    // Update conversation with last message
    await db.conversation.update({
      where: { id: conversation.id },
      data: {
        lastMessageId: newReplyMessage.id,
        updatedAt: new Date(),
      },
    })

    // Get all recipients of this message
    const recipients = await getMessageRecipients(conversation.id, userId)

    sendSuccessResponse(res, {
      ...newReplyMessage,
      recipients,
    })
  } catch (error) {
    console.error('Reply message error:', error)
    sendErrorResponse(res, 'Failed to reply to message')
  }
}

export const pinMessage = async (req: CustomRequest, res: Response) => {
  try {
    const { messageId } = req.params
    const userId = req.userId

    if (!messageId || !userId) {
      return sendBadRequestResponse(res, 'Missing required parameters')
    }

    // Verify the message exists and user is a participant in the conversation
    const message = await db.message.findFirst({
      where: {
        id: Number(messageId),
      },
      include: {
        conversation: {
          include: {
            participants: {
              where: {
                userId,
              },
            },
          },
        },
      },
    })

    if (!message) {
      return sendBadRequestResponse(res, 'Message not found')
    }
    if (message.conversation.participants.length === 0) {
      return sendUnauthorizedResponse(res, 'Not authorized to pin this message')
    }

    // Check if message is already pinned
    if (message.isPinned) {
      return sendBadRequestResponse(res, 'Message is already pinned')
    }

    // Pin the message
    const pinnedMessage = await db.message.update({
      where: {
        id: Number(messageId),
      },
      data: {
        isPinned: true,
        pinnedAt: new Date(),
        pinnedBy: userId,
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
        pinnedByUser: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
        mediaAttachments: true,
        replyTo: {
          select: {
            id: true,
            content: true,
            senderId: true,
          },
        },
      },
    })

    // Get all participants in the conversation to broadcast the pin event
    const participants = await db.conversationParticipant.findMany({
      where: { conversationId: message.conversationId },
      select: { userId: true },
    })

    // Get access to the socket.io instance
    const io = req.app.get('io')

    if (io) {
      const payload = {
        messageId: Number(messageId),
        conversationId: message.conversationId,
        pinnedBy: userId,
        pinnedAt: pinnedMessage.pinnedAt,
        pinnedByUser: pinnedMessage.pinnedByUser,
      }

      // Broadcast to all participants directly
      participants.forEach((participant: { userId: number }) => {
        io.to(`user_${participant.userId}`).emit('message:pin', payload)
      })

      // Also broadcast to the conversation room
      const roomName = `conversation_${message.conversationId}`
      io.in(roomName).emit('message:pin', payload)
    }

    sendSuccessResponse(res, pinnedMessage, 'Message pinned successfully')
  } catch (error) {
    console.error('Pin message error:', error)
    sendErrorResponse(res, 'Failed to pin message')
  }
}

export const unpinMessage = async (req: CustomRequest, res: Response) => {
  try {
    const { messageId } = req.params
    const userId = req.userId

    if (!messageId || !userId) {
      return sendBadRequestResponse(res, 'Missing required parameters')
    }

    // Verify the message exists and user is a participant in the conversation
    const message = await db.message.findFirst({
      where: {
        id: Number(messageId),
      },
      include: {
        conversation: {
          include: {
            participants: {
              where: {
                userId,
              },
            },
          },
        },
      },
    })

    if (!message) {
      return sendBadRequestResponse(res, 'Message not found')
    }
    if (message.conversation.participants.length === 0) {
      return sendUnauthorizedResponse(res, 'Not authorized to unpin this message')
    }

    // Check if message is not pinned
    if (!message.isPinned) {
      return sendBadRequestResponse(res, 'Message is not pinned')
    }

    // Unpin the message
    const unpinnedMessage = await db.message.update({
      where: {
        id: Number(messageId),
      },
      data: {
        isPinned: false,
        pinnedAt: null,
        pinnedBy: null,
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
        mediaAttachments: true,
        replyTo: {
          select: {
            id: true,
            content: true,
            senderId: true,
          },
        },
      },
    })

    // Get all participants in the conversation to broadcast the unpin event
    const participants = await db.conversationParticipant.findMany({
      where: { conversationId: message.conversationId },
      select: { userId: true },
    })

    // Get access to the socket.io instance
    const io = req.app.get('io')

    if (io) {
      const payload = {
        messageId: Number(messageId),
        conversationId: message.conversationId,
      }

      // Broadcast to all participants directly
      participants.forEach((participant: { userId: number }) => {
        io.to(`user_${participant.userId}`).emit('message:unpin', payload)
      })

      // Also broadcast to the conversation room
      const roomName = `conversation_${message.conversationId}`
      io.in(roomName).emit('message:unpin', payload)
    }

    sendSuccessResponse(res, unpinnedMessage, 'Message unpinned successfully')
  } catch (error) {
    console.error('Unpin message error:', error)
    sendErrorResponse(res, 'Failed to unpin message')
  }
}

export const getPinnedMessages = async (req: CustomRequest, res: Response) => {
  try {
    const { conversationId } = req.params
    const userId = req.userId

    if (!conversationId || !userId) {
      return sendBadRequestResponse(res, 'Missing required parameters')
    }

    // Verify user is a participant in this conversation
    const conversation = await db.conversation.findFirst({
      where: {
        id: Number(conversationId),
        participants: {
          some: { userId },
        },
      },
    })

    if (!conversation) {
      return sendUnauthorizedResponse(res, 'Not authorized to access this conversation')
    }

    // Get pinned messages
    const pinnedMessages = await db.message.findMany({
      where: {
        conversationId: Number(conversationId),
        isPinned: true,
        // Filter out messages that have been deleted for this user
        userStates: {
          none: {
            userId: userId,
            isDeletedForUser: true,
          },
        },
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
        pinnedByUser: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
        mediaAttachments: true,
        replyTo: {
          select: {
            id: true,
            content: true,
            senderId: true,
          },
        },
      },
      orderBy: { pinnedAt: 'desc' },
    })

    sendSuccessResponse(res, pinnedMessages)
  } catch (error) {
    console.error('Get pinned messages error:', error)
    sendErrorResponse(res, 'Failed to get pinned messages')
  }
}

export const searchMessages = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    // Validate query parameters
    const validationResult = searchMessageSchema.safeParse(req.query)
    if (!validationResult.success) {
      return sendBadRequestResponse(res, 'Invalid search parameters')
    }

    const { q: searchQuery, conversationId, page, limit } = validationResult.data

    // Build where clause conditionally
    let whereClause

    if (conversationId) {
      // Verify user is a participant in this conversation
      const conversation = await db.conversation.findFirst({
        where: {
          id: conversationId,
          participants: {
            some: { userId },
          },
        },
      })

      if (!conversation) {
        return sendUnauthorizedResponse(res, 'Not authorized to access this conversation')
      }

      whereClause = {
        content: {
          contains: searchQuery,
          mode: 'insensitive' as const,
        },
        isDeleted: false,
        conversationId: conversationId,
        // Filter out messages that have been deleted for this user
        userStates: {
          none: {
            userId: userId,
            isDeletedForUser: true,
          },
        },
      }
    } else {
      // Search only in conversations where the user is a participant
      whereClause = {
        content: {
          contains: searchQuery,
          mode: 'insensitive' as const,
        },
        isDeleted: false,
        conversation: {
          participants: {
            some: { userId },
          },
        },
        // Filter out messages that have been deleted for this user
        userStates: {
          none: {
            userId: userId,
            isDeletedForUser: true,
          },
        },
      }
    }

    // Get messages with pagination
    const skip = (page - 1) * limit
    const messages = await db.message.findMany({
      where: whereClause,
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
        conversation: {
          select: {
            id: true,
            name: true,
            isGroup: true,
          },
        },
        mediaAttachments: true,
        replyTo: {
          select: {
            id: true,
            content: true,
            senderId: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    })

    // Get total count for pagination
    const totalCount = await db.message.count({
      where: whereClause,
    })

    sendSuccessResponse(res, {
      messages,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
        hasMore: skip + messages.length < totalCount,
      },
      searchQuery,
    })
  } catch (error) {
    console.error('Search messages error:', error)
    sendErrorResponse(res, 'Failed to search messages')
  }
}
