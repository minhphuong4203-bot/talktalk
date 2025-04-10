import { generateToken } from '@/lib/jwt'
import { NextFunction, Response, Request } from 'express'

import { db } from '@/lib/db'
import { CustomRequest } from '@/types/auth.type'
import {
  sendBadRequestResponse,
  sendErrorResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
  sendValidationError,
} from '@/utils/apiResponse'
import {
  friendRequestStatusSchema,
  phoneNumberSchema,
  sendFriendRequestSchema,
  customEmailRequestSchema,
  customOTPRequestSchema,
  customResetPasswordRequestSchema,
} from '@/schemas/user.schema'

import { uploadFileToS3, getPresignedUrl } from '@/services/s3.service'
import { generateOtp, saveOtp, verifyOtp } from '@/services/otpStore.service'
import { sendEmail } from '@/services/mailer.service'

import { comparePasswords, hashPassword } from '@/lib/bcrypt'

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
    const { name, bio } = req.body

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    const updatedUser = await db.user.update({
      where: { id: userId },
      data: {
        name,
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

    const safeParse = phoneNumberSchema.safeParse(phoneNumber)
    if (!safeParse.success) {
      return sendValidationError(res, 'Invalid phone number', safeParse.error.errors)
    }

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

    const safeParse = sendFriendRequestSchema.safeParse(friendId)
    if (!safeParse.success) {
      return sendValidationError(res, 'Invalid friend request', safeParse.error.errors)
    }

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (userId === friendId) {
      return sendBadRequestResponse(res, 'Cannot add yourself as a friend')
    }

    const friend = await db.user.findUnique({
      where: { id: friendId },
    })

    if (!friend) {
      return sendBadRequestResponse(res, 'Friend not found')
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

    const safeParse = friendRequestStatusSchema.safeParse(req.body)
    if (!safeParse.success) {
      return sendValidationError(res, 'Invalid friend status', safeParse.error.errors)
    }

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

    sendSuccessResponse(res, updatedRequest)
  } catch (error) {
    console.error('Change friend request status error:', error)
    sendErrorResponse(res, 'Failed to change friend request status [PENDING, ACCEPTED, REJECTED]')
  }
}

export const updateProfilePicture = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    if (!req.file) {
      return sendBadRequestResponse(res, 'No file uploaded')
    }

    const key = await uploadFileToS3(req.file)

    // Cập nhật avatar cho user trong database
    const updatedUser = await db.user.update({
      where: { id: userId },
      data: { avatar: key },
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
    return sendBadRequestResponse(res, 'Error')
  }
}

export const changePassword = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { currentPassword, newPassword } = req.body

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (!currentPassword || !newPassword) {
      return sendBadRequestResponse(res, 'Current password and new password are required')
    }

    const user = await db.user.findUnique({
      where: { id: userId },
    })

    if (!user || !user.password) {
      return sendBadRequestResponse(res, 'User not found or password not set')
    }

    const isMatch = await comparePasswords(currentPassword, user.password)
    if (!isMatch) {
      return sendBadRequestResponse(res, 'Current password is incorrect')
    }

    const hashedPassword = await hashPassword(newPassword)

    const updatedUser = await db.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    })

    sendSuccessResponse(res, updatedUser)
  } catch (error) {
    console.error('Change password error:', error)
    sendErrorResponse(res, 'Failed to change password')
  }
}

export const sendEmailVerify = async (req: Request, res: Response) => {
  try {
    const safeParse = customEmailRequestSchema.safeParse(req.body)
    if (!safeParse.success) {
      return sendValidationError(res, 'Invalid email', safeParse.error.errors)
    }

    const { email } = safeParse.data

    const user = await db.user.findUnique({ where: { email } })
    if (!user) {
      return res.status(400).json({ message: 'User not found' })
    }

    const otp = generateOtp()
    saveOtp(email, otp)

    await sendEmail({
      to: email,
      subject: 'Talktalk - Your OTP Code',
      html: `
        <div style="font-family: Arial, sans-serif; font-size: 16px;">
          <p>Xin chào,</p>
          <p>Mã OTP của bạn là: <b>${otp}</b></p>
          <p>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>
          <br>
          <p>Trân trọng,</p>
          <p><b>Đội ngũ Talktalk</b></p>
        </div>
      `,
    })

    sendSuccessResponse(res, { message: 'OTP sent to your email', otp })
  } catch (error) {
    console.error('Send email verify error:', error)
    sendUnauthorizedResponse(res, 'Something went wrong')
  }
}

export const verifyOtpApi = async (req: Request, res: Response) => {
  try {
    const safeParse = customOTPRequestSchema.safeParse(req.body)
    if (!safeParse.success) {
      return sendValidationError(res, 'Invalid OTP request', safeParse.error.errors)
    }

    const { email, otp } = safeParse.data

    const isValid = verifyOtp(email, otp)
    if (!isValid) {
      return sendUnauthorizedResponse(res, 'Invalid or expired OTP')
    }

    const user = await db.user.findUnique({ where: { email } })
    if (!user) {
      return sendUnauthorizedResponse(res, 'User not found')
    }

    await db.user.update({
      where: { email },
      data: { isVerified: true },
    })

    const accessToken = generateToken({ id: user.id }, '15m')

    sendSuccessResponse(res, {
      message: 'OTP verified successfully',
      accessToken,
    })
  } catch (error) {
    console.error('Verify OTP error:', error)
    sendUnauthorizedResponse(res, 'Invalid or expired OTP')
  }
}

export const resetPassword = async (req: Request, res: Response) => {
  try {
    const safeParse = customResetPasswordRequestSchema.safeParse(req.body)
    if (!safeParse.success) {
      return sendValidationError(res, 'Invalid reset password request', safeParse.error.errors)
    }

    const { email, newPassword } = safeParse.data

    const user = await db.user.findUnique({ where: { email } })
    if (!user) {
      return sendUnauthorizedResponse(res, 'User not found')
    }

    if (!user.isVerified) {
      return sendUnauthorizedResponse(res, 'User is not verified')
    }

    const hashedPassword = await hashPassword(newPassword)
    await db.user.update({
      where: { email },
      data: { password: hashedPassword },
    })

    sendSuccessResponse(res, { message: 'Password reset successfully' })
  } catch (error) {
    console.error('Reset Password error:', error)
    sendUnauthorizedResponse(res, 'Invalid reset password request')
  }
}
