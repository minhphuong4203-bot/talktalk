import { Request, Response } from 'express'
import { db } from '@/lib/db'
import { CustomRequest } from '@/types/auth.type'
import {
  sendBadRequestResponse,
  sendErrorResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
} from '@/utils/apiResponse'
import { MediaAttachment, sendMessageSchema, forwardMessageSchema } from '@/schemas/message.schema'
import { uploadFileToS3 } from '@/services/s3.service'
import { getSocketIO } from '../lib/socket'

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
          some: { id: userId },
        },
      },
    })

    if (!conversation) {
      return sendUnauthorizedResponse(res, 'Not authorized to access this conversation')
    }

    // Get messages with pagination
    const skip = (Number(page) - 1) * Number(limit)
    const messages = await db.message.findMany({
      where: {
        conversationId: Number(conversationId),
        isDeleted: false,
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
      orderBy: { createdAt: 'desc' },
      skip,
      take: Number(limit),
    })

    // Mark unread messages as read
    await db.message.updateMany({
      where: {
        conversationId: Number(conversationId),
        receiverId: userId,
        isRead: false,
      },
      data: { isRead: true },
    })

    sendSuccessResponse(res, {
      messages: messages.reverse(), // Return in ascending order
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
  const { receiverId, content, replyToId, mediaAttachments } = req.body
  const userId = req.userId

  try {
    // Validate request
    const validationResult = sendMessageSchema.safeParse({
      receiverId,
      content,
      replyToId,
      mediaAttachments,
    })
    if (!validationResult.success || !userId) {
      return sendBadRequestResponse(res, 'Invalid request data')
    }

    // Find or create conversation
    let conversation = await db.conversation.findFirst({
      where: {
        participants: {
          every: {
            id: { in: [userId, receiverId] },
          },
        },
      },
    })

    if (!conversation) {
      conversation = await db.conversation.create({
        data: {
          participants: {
            connect: [{ id: userId }, { id: receiverId }],
          },
        },
      })
    }

    // Create the message
    const newMessage = await db.message.create({
      data: {
        senderId: userId,
        receiverId,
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

    sendSuccessResponse(res, newMessage)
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
    const { messageId, receiverId } = req.body

    // Validate request
    const validationResult = forwardMessageSchema.safeParse({
      messageId,
      receiverId,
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

    // Find or create conversation
    let conversation = await db.conversation.findFirst({
      where: {
        participants: {
          every: {
            id: { in: [userId, receiverId] },
          },
        },
      },
    })

    if (!conversation) {
      conversation = await db.conversation.create({
        data: {
          participants: {
            connect: [{ id: userId }, { id: receiverId }],
          },
        },
      })
    }

    // Create the forwarded message
    const newMessage = await db.message.create({
      data: {
        senderId: userId,
        receiverId,
        conversationId: conversation.id,
        content: originalMessage.content,
        isForwarded: true,
        originalMessageId: messageId,
        ...(originalMessage.mediaAttachments.length > 0 && {
          mediaAttachments: {
            createMany: {
              data: originalMessage.mediaAttachments.map(attachment => ({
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

    // Get the socket.io instance
    const io = getSocketIO()
    if (io) {
      // Get online users from socket config
      const onlineUsers = global.onlineUsers || []

      // Find receiver's socket and send them the message
      const receiverSocket = onlineUsers.find(user => user.userId === receiverId)
      if (receiverSocket) {
        io.to(receiverSocket.socketId).emit('new_message', {
          ...newMessage,
          conversation: { id: conversation.id },
        })
      }
    }

    sendSuccessResponse(res, newMessage)
  } catch (error) {
    console.error('Forward message error:', error)
    sendErrorResponse(res, 'Failed to forward message')
  }
}
