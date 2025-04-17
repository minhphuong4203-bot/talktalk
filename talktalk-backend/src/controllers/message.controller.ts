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
import { io } from '@/server'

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

export const deleteMessageById = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { messageId } = req.params

    // Kiểm tra xem người dùng đã đăng nhập chưa
    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    // Kiểm tra xem messageId hợp lệ
    if (!messageId || isNaN(parseInt(messageId))) {
      return sendBadRequestResponse(res, 'Invalid message ID')
    }

    // Tìm tin nhắn
    const message = await db.message.findUnique({
      where: {
        id: parseInt(messageId),
      },
      include: {
        conversation: {
          select: {
            lastMessageId: true,
            participants: {
              select: {
                id: true,
              },
            },
          },
        },
      },
    })

    // Kiểm tra xem tin nhắn có tồn tại
    if (!message) {
      return sendBadRequestResponse(res, 'Message not found')
    }

    // Kiểm tra xem người dùng có phải là người gửi tin nhắn
    if (message.senderId !== userId) {
      return sendUnauthorizedResponse(res, 'You are not authorized to delete this message')
    }

    // Kiểm tra xem người dùng có trong cuộc hội thoại
    const isParticipant = message.conversation.participants.some(
      participant => participant.id === userId
    )
    if (!isParticipant) {
      return sendUnauthorizedResponse(res, 'You are not a participant of this conversation')
    }

    // Nếu tin nhắn là lastMessage của cuộc hội thoại, tìm tin nhắn trước đó để cập nhật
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

      // Cập nhật lastMessageId của cuộc hội thoại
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

    // Xóa tin nhắn
    await db.message.delete({
      where: {
        id: parseInt(messageId),
      },
    })

    // Emit socket event to notify clients about the deleted message
    io.emit('message_deleted', {
      messageId: parseInt(messageId),
      conversationId: message.conversationId,
    })

    // Trả về phản hồi thành công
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
              select: {
                id: true,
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
    const isParticipant = message.conversation.participants.some(
      participant => participant.id === userId
    )
    if (!isParticipant) {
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
    await db.message.update({
      where: {
        id: parseInt(messageId),
      },
      data: {
        isDeleted: true,
        deletedAt: now,
        content: 'This message has been unsent', // Replace the content
        updatedAt: now, // Also update the updatedAt timestamp
      },
    })

    // Emit socket event to notify clients about the unsent message
    io.emit('message_unsent', {
      messageId: parseInt(messageId),
      conversationId: message.conversationId,
    })

    // Return success response
    sendSuccessResponse(res, null, 'Message unsent successfully')
  } catch (error) {
    console.error('Unsend message error:', error)
    sendErrorResponse(res, 'Failed to unsend message')
  }
}

export const likeMessage = async (req: CustomRequest, res: Response) => {
  try {
    // Lấy messageId từ params và userId từ req (được thêm bởi protectAuth middleware)
    const { messageId } = req.params
    const userId = req.userId

    // Kiểm tra xem các tham số cần thiết có tồn tại và hợp lệ không
    if (!messageId || isNaN(Number(messageId))) {
      return sendBadRequestResponse(res, 'Invalid message ID')
    }
    if (!userId) {
      return sendUnauthorizedResponse(res, 'User not authenticated')
    }

    // Tìm tin nhắn với thông tin cuộc hội thoại và danh sách người tham gia
    const message = await db.message.findUnique({
      where: { id: Number(messageId) },
      select: {
        id: true,
        isDeleted: true,
        conversation: {
          select: {
            participants: {
              select: { id: true },
            },
          },
        },
      },
    })

    // Kiểm tra xem tin nhắn có tồn tại và chưa bị xóa không
    if (!message || message.isDeleted) {
      return sendBadRequestResponse(res, 'Message not found or has been deleted')
    }

    // Kiểm tra xem người dùng có phải là thành viên của cuộc hội thoại không
    const isParticipant = message.conversation.participants.some(
      participant => participant.id === userId
    )
    if (!isParticipant) {
      return sendUnauthorizedResponse(res, 'You are not authorized to like this message')
    }

    // Tăng likeCount một cách an toàn bằng cách sử dụng toán tử increment của Prisma
    const updatedMessage = await db.message.update({
      where: { id: Number(messageId) },
      data: { likeCount: { increment: 1 } },
      select: { likeCount: true },
    })

    // Trả về phản hồi thành công với likeCount mới
    sendSuccessResponse(res, { likeCount: updatedMessage.likeCount })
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
          select: {
            id: true,
            participants: {
              select: {
                id: true,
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
    const isParticipant = message.conversation.participants.some(
      participant => participant.id === userId
    )
    if (!isParticipant) {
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

    // Emit socket event to notify the sender's clients about the deleted message
    io.to(`user_${userId}`).emit('message_deleted_for_sender', {
      messageId: parseInt(messageId),
      conversationId: message.conversationId,
      userId: userId,
    })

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
          select: {
            id: true,
            participants: {
              select: {
                id: true,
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

    // Check if user is the receiver of the message
    if (message.receiverId !== userId) {
      return sendUnauthorizedResponse(
        res,
        'You are not authorized to delete this message for yourself'
      )
    }

    // Check if user is a participant in the conversation
    const isParticipant = message.conversation.participants.some(
      participant => participant.id === userId
    )
    if (!isParticipant) {
      return sendUnauthorizedResponse(res, 'You are not a participant of this conversation')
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

    // Emit socket event to notify the receiver's clients about the deleted message
    io.to(`user_${userId}`).emit('message_deleted_for_receiver', {
      messageId: parseInt(messageId),
      conversationId: message.conversationId,
      userId: userId,
    })

    // Return success response
    sendSuccessResponse(res, null, 'Message deleted for you successfully!')
  } catch (error) {
    console.error('Delete message for receiver error:', error)
    sendErrorResponse(res, 'Failed to delete message for receiver')
  }
}
