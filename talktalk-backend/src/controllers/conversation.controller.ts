import { Request, Response } from 'express'

import { db } from '@/lib/db'
import { CustomRequest } from '@/types/auth.type'
import {
  sendBadRequestResponse,
  sendErrorResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
} from '@/utils/apiResponse'

import { customConversationRequestSchema } from '@/schemas/conversation.schema'

export const addConversation = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { receiveId } = req.body

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (userId === receiveId) {
      return sendBadRequestResponse(res, 'Cannot start a conversation with yourself')
    }

    const conversation = await db.conversation.create({
      data: {
        participants: {
          connect: [{ id: userId }, { id: receiveId }],
        },
      },
    })

    sendSuccessResponse(res, conversation)
  } catch (error) {
    console.error('Add conversation error:', error)
    sendErrorResponse(res, 'Failed to create conversation')
  }
}

export const getConversationByUser = async (req: CustomRequest, res: Response) => {
  try {
    const currentUserId = req.userId
    const userIdParam = req.query.userId // <-- lấy userId từ query

    const targetUserId = userIdParam ? parseInt(userIdParam as string, 10) : currentUserId

    if (!targetUserId) {
      return sendUnauthorizedResponse(res)
    }

    const conversations = await db.conversation.findMany({
      where: {
        participants: {
          some: {
            id: targetUserId,
          },
        },
      },
      include: {
        participants: true,
        lastMessage: true,
      },
      orderBy: {
        updatedAt: 'desc',
      },
    })

    sendSuccessResponse(res, conversations)
  } catch (error) {
    console.error('Get conversations error:', error)
    sendErrorResponse(res, 'Failed to fetch conversations')
  }
}

export const getMessagesByConversationId = async (req: Request, res: Response) => {
  try {
    const { conversationId } = req.query

    if (!conversationId || isNaN(Number(conversationId))) {
      return sendBadRequestResponse(res, 'Missing or invalid conversationId parameter')
    }

    const messages = await db.message.findMany({
      where: {
        conversationId: Number(conversationId),
        isDeleted: false,
      },
      include: {
        sender: {
          select: {
            id: true, // chỉ lấy id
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
      orderBy: {
        createdAt: 'asc',
      },
    })

    // Đổi tên id -> senderId cho chuẩn theo yêu cầu
    const transformedMessages = messages.map(msg => ({
      ...msg,
      senderId: msg.sender.id,
      sender: undefined, // bỏ sender đi
    }))

    sendSuccessResponse(res, transformedMessages)
  } catch (error) {
    console.error('Get messages error:', error)
    sendErrorResponse(res, 'Failed to fetch messages')
  }
}
