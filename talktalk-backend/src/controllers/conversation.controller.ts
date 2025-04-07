import { Request, Response } from 'express'

import { db } from '@/lib/db'
import { CustomRequest } from '@/types/auth.type'
import { sendBadRequestResponse, sendErrorResponse, sendSuccessResponse } from '@/utils/apiResponse'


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