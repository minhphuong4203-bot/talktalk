import { Request, Response } from 'express'

import { db } from '@/lib/db'
import { CustomRequest } from '@/types/auth.type'
import {
  sendBadRequestResponse,
  sendErrorResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
} from '@/utils/apiResponse'

export const getMyInfo = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId

    if (!userId) {
      return sendUnauthorizedResponse(res)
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
      return sendUnauthorizedResponse(res)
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

    sendSuccessResponse(res, updatedUser)
  } catch (error) {
    console.error('Update profile error:', error)
    sendErrorResponse(res, 'Failed to update profile')
  }
}

export const getByPhone = async (req: CustomRequest, res: Response) => {
  try {
    const { phoneNumber } = req.params

    const user = await db.user.findUnique({
      where: { phoneNumber },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        avatar: true,
        bio: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    if (!user) {
      return sendBadRequestResponse(res, 'User not found')
    }

    sendSuccessResponse(res, user)
  } catch (error) {
    console.error('Get user by phone error:', error)
    sendErrorResponse(res, 'Failed to get user by phone number')
  }
}

export const sendFriendRequest = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { friendId } = req.body

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (userId === friendId) {
      return sendBadRequestResponse(res, 'Cannot add yourself as a friend')
    }

    const existingRequest = await db.friendRequest.findFirst({
      where: {
        OR: [
          { senderId: userId, receiverId: friendId },
          { senderId: friendId, receiverId: userId },
        ],
        status: 'PENDING',
      },
    })

    if (existingRequest) {
      return sendBadRequestResponse(res, 'Friend request already sent')
    }

    const friendRequest = await db.friendRequest.create({
      data: {
        senderId: userId,
        receiverId: friendId,
      },
    })

    sendSuccessResponse(res, friendRequest)
  } catch (error) {
    console.error('Send friend request error:', error)
    sendErrorResponse(res, 'Failed to send friend request')
  }
}

export const changeFriendRequestStatus = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { requestId, status } = req.body

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    const friendRequest = await db.friendRequest.findUnique({
      where: { id: requestId },
    })

    if (!friendRequest) {
      return sendBadRequestResponse(res, 'Friend request not found')
    }

    if (friendRequest.receiverId !== userId) {
      return sendBadRequestResponse(res, 'Unauthorized', 403)
    }

    const updatedRequest = await db.friendRequest.update({
      where: { id: requestId },
      data: { status },
    })

    sendSuccessResponse(res, { friendRequest: updatedRequest })
  } catch (error) {
    console.error('Change friend request status error:', error)
    sendErrorResponse(res, 'Failed to change friend request status [PENDING, ACCEPTED, REJECTED]')
  }
}
