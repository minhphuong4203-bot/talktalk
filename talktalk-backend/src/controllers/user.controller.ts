import { Request, Response } from 'express'

import { db } from '@/lib/db'
import {
  customEmailRequestSchema,
  customOTPRequestSchema,
  customResetPasswordRequestSchema,
  friendRequestStatusSchema,
  phoneNumberSchema,
  sendFriendRequestSchema,
} from '@/schemas/user.schema'
import { CustomRequest } from '@/types/auth.type'
import {
  sendBadRequestResponse,
  sendErrorResponse,
  sendSuccessNoDataResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
  sendValidationError,
} from '@/utils/apiResponse'

import { sendEmail } from '@/services/mailer.service'
import { generateOtp, saveOtp, verifyOtp } from '@/services/otpStore.service'
import { uploadFileToS3 } from '@/services/s3.service'

import { comparePasswords, hashPassword } from '@/lib/bcrypt'
import { MessageType } from '@/types/prisma.types'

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

export const deleteMyInfo = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    const user = await db.user.findUnique({
      where: { id: userId },
    })

    if (!user) {
      return sendBadRequestResponse(res, 'User not found')
    }

    await db.user.delete({
      where: { id: userId },
    })

    sendSuccessNoDataResponse(res, 'Account deleted successfully')
  } catch (error) {
    console.error('Delete account error:', error)
    sendErrorResponse(res, 'Failed to delete account')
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
      return sendBadRequestResponse(res, 'Friend request already sent to this user')
    } // Check if users are already friends (have a direct conversation)
    const existingConversation = await db.conversation.findFirst({
      where: {
        isGroup: false,
        participants: {
          some: {
            userId: userId,
          },
        },
        AND: [
          {
            participants: {
              some: {
                userId: friendId,
              },
            },
          },
        ],
      },
      include: {
        participants: true,
      },
    })

    // If a direct conversation between exactly these two users exists
    if (existingConversation && existingConversation.participants.length === 2) {
      return sendBadRequestResponse(
        res,
        'You are already friends with this user (direct conversation exists)'
      )
    } // Create the friend request with comprehensive details
    const friendRequest = await db.friendRequest.create({
      data: {
        senderId: userId,
        receiverId: friendId,
        status: 'PENDING',
        createdAt: new Date(),
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            bio: true,
            avatar: true,
          },
        },
        receiver: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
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
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            bio: true,
            avatar: true,
          },
        },
        receiver: {
          select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            bio: true,
            avatar: true,
          },
        },
      },
    })

    sendSuccessResponse(res, updatedRequest)
  } catch (error) {
    console.error('Change friend request status error:', error)
    sendErrorResponse(res, 'Failed to change friend request status [PENDING, ACCEPTED, REJECTED]')
  }
}

export const getReceivedFriendRequests = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    const pendingRequests = await db.friendRequest.findMany({
      where: {
        receiverId: userId,
        status: 'PENDING',
      },
      include: {
        sender: {
          select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            bio: true,
            avatar: true,
          },
        },
      },
    })

    sendSuccessResponse(res, pendingRequests)
  } catch (error) {
    console.error('Failed to get received friend requests:', error)
    sendErrorResponse(res, 'Failed to get received friend requests')
  }
}

export const deleteFriendRequest = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { requestId } = req.params

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    // Check if the user is either the sender or receiver of the request
    const friendRequest = await db.friendRequest.findUnique({
      where: { id: parseInt(requestId) },
    })

    if (!friendRequest) {
      return sendBadRequestResponse(res, 'Friend request not found')
    }

    if (friendRequest.senderId !== userId && friendRequest.receiverId !== userId) {
      return sendBadRequestResponse(res, 'Unauthorized to delete this request', 403)
    }

    await db.friendRequest.delete({
      where: { id: parseInt(requestId) },
    })

    sendSuccessNoDataResponse(res, 'Friend request deleted successfully')
  } catch (error) {
    console.error('Delete friend request error:', error)
    sendErrorResponse(res, 'Failed to delete friend request')
  }
}

export const updateProfilePicture = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    if (!req.file) {
      return sendBadRequestResponse(res, 'No file uploaded')
    }

    const key = await uploadFileToS3(req.file)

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
    console.error('Update profile picture error:', error)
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
      return sendBadRequestResponse(res, 'User not found')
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

    sendSuccessNoDataResponse(res, 'OTP sent to your email')
  } catch (error) {
    console.log('Send OTP error:', error)
    sendErrorResponse(res, 'Failed to send OTP')
  }
}

export const verifyEmailOtp = async (req: Request, res: Response) => {
  try {
    const safeParse = customOTPRequestSchema.safeParse(req.body)
    if (!safeParse.success) {
      return sendValidationError(res, 'Invalid OTP request', safeParse.error.errors)
    }

    const { email, otp } = safeParse.data

    const isValid = verifyOtp(email, otp)
    if (!isValid) {
      return sendBadRequestResponse(res, 'Invalid or expired OTP')
    }

    const user = await db.user.findUnique({ where: { email } })
    if (!user) {
      return sendBadRequestResponse(res, 'User not found')
    }

    await db.user.update({
      where: { email },
      data: { isVerified: true },
    })

    sendSuccessNoDataResponse(res, 'OTP verified successfully')
  } catch (error) {
    console.error('Verify OTP error:', error)
    sendErrorResponse(res, 'Invalid or expired OTP')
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

export const getFriends = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    // Find all accepted friend requests where the user is either the sender or receiver
    const acceptedFriendRequests = await db.friendRequest.findMany({
      where: {
        OR: [{ senderId: userId }, { receiverId: userId }],
        status: 'ACCEPTED',
      },
      include: {
        sender: {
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
        },
        receiver: {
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
        },
      },
    })

    const friends = acceptedFriendRequests.map(request => {
      // Use type assertion to align Prisma types with our custom types
      return request.senderId === userId ? request.receiver : request.sender
    })

    const uniqueFriends = friends.filter(
      (friend, index, self) => index === self.findIndex(f => f.id === friend.id)
    )

    sendSuccessResponse(res, uniqueFriends)
  } catch (error) {
    console.error('Get friends error:', error)
    sendErrorResponse(res, 'Failed to get friends')
  }
}

export const leaveGroup = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { conversationId } = req.params

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (!conversationId || isNaN(parseInt(conversationId))) {
      return sendBadRequestResponse(res, 'Invalid conversation ID')
    }

    const convId = parseInt(conversationId)

    // Check if the conversation exists
    const conversation = await db.conversation.findUnique({
      where: { id: convId },
      include: {
        participants: true,
      },
    })

    if (!conversation) {
      return sendBadRequestResponse(res, 'Conversation not found')
    }

    // Check if user is a participant in the conversation
    const isParticipant = conversation.participants.some(p => p.userId === userId)
    if (!isParticipant) {
      return sendBadRequestResponse(res, 'You are not a member of this conversation')
    } // Check if user is the owner of the conversation
    if (conversation.ownerId === userId) {
      // If the user is the owner, check if there are other participants
      if (conversation.participants.length > 1) {
<<<<<<< HEAD
        // Find another participant to make owner
        const newOwner = conversation.participants.find(p => p.userId !== userId)
=======
        // First, get the participant role of the leaving user
        const userParticipant = conversation.participants.find(
          (p: ConversationParticipant) => p.userId === userId
        )
>>>>>>> origin

        let newOwner

        // If the user is an OWNER, first try to find an ADMIN to transfer ownership
        if (userParticipant?.role === 'OWNER') {
          // Try to find an ADMIN participant first
          newOwner = conversation.participants.find(
            (p: ConversationParticipant) => p.userId !== userId && p.role === 'ADMIN'
          )

          // If no ADMIN is found, find any MEMBER
          if (!newOwner) {
            newOwner = conversation.participants.find(
              (p: ConversationParticipant) => p.userId !== userId
            )
          }
        } else {
          // If user is not owner (safety check), just find any other participant
          newOwner = conversation.participants.find(
            (p: ConversationParticipant) => p.userId !== userId
          )
        }

        if (newOwner) {
          // Make another participant the owner before leaving
          await db.conversation.update({
            where: { id: convId },
            data: {
              ownerId: newOwner.userId,
            },
          })

          // Also update the participant role to owner
          await db.conversationParticipant.update({
            where: {
              userId_conversationId: {
                userId: newOwner.userId,
                conversationId: convId,
              },
            },
            data: {
              role: 'OWNER',
            },
          })

          console.log(`Transferred ownership of conversation ${convId} to user ${newOwner.userId}`)
        }
      } else {
        // If the user is the only participant and owner, delete the entire conversation
        await db.conversation.delete({
          where: { id: convId },
        })

        return sendSuccessNoDataResponse(
          res,
          'Conversation deleted as you were the only participant'
        )
      }
    }

    // Get user name before removing from conversation
    const userName = await db.user.findUnique({
      where: { id: userId },
      select: { name: true },
    })

    // Remove the user from the conversation
    await db.conversationParticipant.delete({
      where: {
        userId_conversationId: {
          userId: userId,
          conversationId: convId,
        },
      },
    })

    // Add a notification message to inform others that the user has left
    if (conversation.isGroup) {
      await db.message.create({
        data: {
          content: `${userName ? userName.name : 'A user'} has left the group`,
          senderId: userId,
          conversationId: convId,
          type: MessageType.SYSTEM,
        },
      })
    }

    sendSuccessNoDataResponse(res, 'Successfully left the conversation')
  } catch (error) {
    console.error('Leave group error:', error)
    sendErrorResponse(res, 'Failed to leave the conversation')
  }
}
