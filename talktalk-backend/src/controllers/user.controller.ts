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

export const sendFriendRequest = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId;
    const { friendId } = req.body;

    if (!userId) {
      return sendErrorResponse(res, 'User not authenticated', 401);
    }

    if (!friendId) {
      return sendBadRequestResponse(res, 'Friend ID is required');
    }

    if (userId === friendId) {
      return sendBadRequestResponse(res, 'Cannot add yourself as a friend');
    }

    // Kiểm tra đã gửi lời mời chưa
    const existingRequest = await db.friendRequest.findFirst({
      where: {
        OR: [
          { senderId: userId, receiverId: friendId },
          { senderId: friendId, receiverId: userId },
        ],
        status: 'PENDING',
      },
    });

    if (existingRequest) {
      return sendBadRequestResponse(res, 'Friend request already sent');
    }

    // Gửi lời mời kết bạn (status = PENDING)
    const friendRequest = await db.friendRequest.create({
      data: {
        senderId: userId,
        receiverId: friendId,
        status: 'PENDING',
      },
    });

    sendSuccessResponse(res, { friendRequest });
  } catch (error) {
    console.error('Send friend request error:', error);
    sendErrorResponse(res, 'Failed to send friend request');
  }
};

export const changeFriendRequestStatus = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId;
    const { requestId, status } = req.body; // status: ACCEPTED hoặc REJECTED

    if (!userId) {
      return sendErrorResponse(res, 'User not authenticated', 401);
    }

    if (!requestId || !status) {
      return sendBadRequestResponse(res, 'Request ID and status are required');
    }

    if (!['ACCEPTED', 'REJECTED'].includes(status)) {
      return sendBadRequestResponse(res, 'Invalid status value');
    }

    // Tìm friend request
    const friendRequest = await db.friendRequest.findUnique({
      where: { id: requestId },
    });

    if (!friendRequest) {
      return sendBadRequestResponse(res, 'Friend request not found');
    }

    // Chỉ receiver mới có quyền thay đổi trạng thái
    if (friendRequest.receiverId !== userId) {
      return sendErrorResponse(res, 'Unauthorized', 403);
    }

    if (friendRequest.status !== 'PENDING') {
      return sendBadRequestResponse(res, 'Friend request already handled');
    }

    // Cập nhật status
    const updatedRequest = await db.friendRequest.update({
      where: { id: requestId },
      data: { status },
    });

    sendSuccessResponse(res, { friendRequest: updatedRequest });
  } catch (error) {
    console.error('Change friend request status error:', error);
    sendErrorResponse(res, 'Failed to change friend request status');
  }
};

export const addConversation = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId;  // userId đã có sẵn từ middleware
    const { receiveId } = req.body;

    if (!userId) {
      return sendErrorResponse(res, 'User not authenticated', 401);
    }

    if (!receiveId) {
      return sendBadRequestResponse(res, 'Receiver ID is required');
    }

    // Kiểm tra nếu người dùng gửi lời mời trò chuyện với chính mình
    if (userId === receiveId) {
      return sendBadRequestResponse(res, 'Cannot start a conversation with yourself');
    }

    // Tạo một cuộc trò chuyện mới
    const conversation = await db.conversation.create({
      data: {
        participants: {
          connect: [
            { id: userId },
            { id: receiveId },
          ],
        },
      },
    });

    sendSuccessResponse(res, { conversation });
  } catch (error) {
    console.error('Add conversation error:', error);
    sendErrorResponse(res, 'Failed to create conversation');
  }
};

export const getByPhone = async (req: CustomRequest, res: Response) => {
  try {
    const { phoneNumber } = req.query;

    if (!phoneNumber) {
      return sendBadRequestResponse(res, 'Phone number is required');
    }

    // Tìm người dùng theo số điện thoại
    const user = await db.user.findUnique({
      where: { phoneNumber: String(phoneNumber) },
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
    });

    if (!user) {
      return sendBadRequestResponse(res, 'User not found');
    }

    sendSuccessResponse(res, { user });
  } catch (error) {
    console.error('Get user by phone error:', error);
    sendErrorResponse(res, 'Failed to get user by phone number');
  }
};
