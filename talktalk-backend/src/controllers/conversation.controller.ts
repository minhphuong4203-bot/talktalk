import { Request, Response } from 'express'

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
