import { Request, Response } from 'express'

import { db } from '@/lib/db'
import { CustomRequest } from '@/types/auth.type'
import {
  sendBadRequestResponse,
  sendErrorResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
} from '@/utils/apiResponse'

import { sendMessageSchema } from '@/schemas/conversation.schema'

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

export const getMessagesByConversationId = async (req: Request, res: Response) => {
  try {
    const { conversationId } = req.params // Lấy conversationId từ params

    if (!conversationId) {
      return sendBadRequestResponse(res, 'Missing conversationId parameter')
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

export const sendMessage = async (req: CustomRequest, res: Response) => {
  const { receiverId, content } = req.body // lấy receiverId và nội dung tin nhắn từ body

  // Validate input
  const validationResult = sendMessageSchema.safeParse({ receiverId, content })

  if (!validationResult.success) {
    return sendBadRequestResponse(res)
  }

  if (!req.userId) {
    return sendUnauthorizedResponse(res)
  }

  try {
    // Find the conversation using senderId (req.userId) and receiverId
    const conversation = await db.conversation.findFirst({
      where: {
        participants: {
          every: {
            id: { in: [req.userId, receiverId] }, // Ensure both user and receiver are participants
          },
        },
      },
      include: {
        participants: true,
      },
    })

    if (!conversation) {
      return sendBadRequestResponse(res)
    }

    // Create the new message in the conversation
    const newMessage = await db.message.create({
      data: {
        senderId: req.userId!,
        receiverId: receiverId,
        conversationId: conversation.id, // Use the found conversation's ID
        content: content,
      },
    })

    res.json(newMessage)
  } catch (error) {
    return sendErrorResponse(res)
  }
}
