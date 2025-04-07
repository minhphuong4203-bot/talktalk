import { Request, Response } from 'express'

import { db } from '@/lib/db'
import { CustomRequest } from '@/types/auth.type'
import { sendBadRequestResponse, sendErrorResponse, sendSuccessResponse } from '@/utils/apiResponse'

export const getMyInfo = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId

    if (!userId) {
      return sendBadRequestResponse(res, 'User not found')
    }

    const user = await db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        bio: true,
        avatar: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    sendSuccessResponse(res, user)
  } catch (error) {
    console.error('Get user info error:', error)
    sendErrorResponse(res, 'Failed to get user info')
  }
}

export const updateUser = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { name, email, phoneNumber, bio } = req.body

    if (!userId) {
      return sendErrorResponse(res, 'User not found', 401)
    }

    const updatedUser = await db.user.update({
      where: { id: userId },
      data: {
        name,
        email,
        phoneNumber,
        bio,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        bio: true,
        avatar: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    sendSuccessResponse(res, { user: updatedUser })
  } catch (error) {
    console.error('Update profile error:', error)
    sendErrorResponse(res, 'Failed to update profile')
  }
}

export const addFriend = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { friendId } = req.body

    if (!userId) {
      return sendErrorResponse(res, 'User not authenticated', 401)
    }

    if (!friendId) {
      return sendBadRequestResponse(res, 'Friend ID is required')
    }

    if (userId === friendId) {
      return sendBadRequestResponse(res, 'Cannot add yourself as a friend')
    }

    // Optional: Kiểm tra xem conversation đã tồn tại chưa
    const existingConversation = await db.conversation.findFirst({
      where: {
        isGroup: false,
        participants: {
          every: {
            id: { in: [userId, friendId] },
          },
        },
      },
      include: {
        participants: true,
      },
    })

    if (existingConversation) {
      return sendBadRequestResponse(res, 'Conversation already exists')
    }

    // Tạo conversation mới
    const newConversation = await db.conversation.create({
      data: {
        isGroup: false,
        participants: {
          connect: [
            { id: userId },
            { id: friendId },
          ],
        },
      },
      select: {
        id: true,
        isGroup: true,
        createdAt: true,
        updatedAt: true,
        participants: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    })

    sendSuccessResponse(res, { conversation: newConversation })
  } catch (error) {
    console.error('Add friend error:', error)
    sendErrorResponse(res, 'Failed to add friend')
  }
}