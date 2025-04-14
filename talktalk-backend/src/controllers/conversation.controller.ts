import { Response } from 'express'

import { db } from '@/lib/db'
import { CustomRequest } from '@/types/auth.type'
import {
  sendBadRequestResponse,
  sendErrorResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
} from '@/utils/apiResponse'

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

export const getMyConversations = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    const conversations = await db.conversation.findMany({
      where: {
        participants: {
          some: {
            id: userId,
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

export const getConversationByUser = async (req: CustomRequest, res: Response) => {
  try {
    const currentUserId = req.userId
    const userIdParam = req.params.userId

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

export const getConversationById = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { conversationId } = req.params

    if (!userId || !conversationId) {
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
      include: {
        participants: true,
        lastMessage: true,
      },
    })

    if (!conversation) {
      return sendUnauthorizedResponse(res, 'Not authorized to access this conversation')
    }

    sendSuccessResponse(res, conversation)
  } catch (error) {
    console.error('Get conversation by ID error:', error)
    sendErrorResponse(res, 'Failed to fetch conversation details')
  }
}
