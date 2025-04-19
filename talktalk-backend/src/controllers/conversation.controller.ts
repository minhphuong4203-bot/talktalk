import { Response } from 'express'
import { ParticipantRole } from '@prisma/client'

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
    const { participantIds, name } = req.body
    const isGroup = participantIds.length > 1

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (!participantIds || !Array.isArray(participantIds) || participantIds.length === 0) {
      return sendBadRequestResponse(res, 'You must provide at least one participant ID')
    }

    // Check if user is trying to add themselves as a participant
    if (participantIds.includes(userId)) {
      return sendBadRequestResponse(
        res,
        'You are automatically added to the conversation, no need to include yourself in participants'
      )
    }

    // Create an array of participants including the owner and all other participants
    const participantsData = [
      { userId: userId, role: ParticipantRole.OWNER },
      ...participantIds.map(participantId => ({
        userId: participantId,
        role: ParticipantRole.MEMBER,
      })),
    ]

    // Set default avatar for group conversations
    let avatar = undefined
    if (isGroup && name) {
      avatar = `https://ui-avatars.com/api/?name=${name.replace(/\s+/g, '+')}`
    }

    // Create conversation with owner field and add participants through ConversationParticipant
    const conversation = await db.conversation.create({
      data: {
        ownerId: userId,
        isGroup,
        // Include name if provided
        ...(name && { name }),
        // Include avatar if it's a group chat
        ...(avatar && { avatar }),
        participants: {
          createMany: {
            data: participantsData,
          },
        },
      },
      include: {
        participants: {
          include: {
            user: true,
          },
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
            userId: userId,
          },
        },
      },
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
              },
            },
          },
        },
        lastMessage: true,
      },
      orderBy: {
        updatedAt: 'desc',
      },
    })

    // Format conversations to display correct name and avatar for single chats
    const formattedConversations = conversations.map(conversation => {
      // If it's a group chat, keep data as is
      if (conversation.isGroup) {
        return conversation
      }

      // For single chats, find the other participant (not current user)
      const otherParticipant = conversation.participants.find(p => p.userId !== userId)?.user

      if (otherParticipant) {
        // Create a new conversation object with the other participant's info
        return {
          ...conversation,
          name: otherParticipant.name,
          avatar: otherParticipant.avatar,
        }
      }

      return conversation
    })

    sendSuccessResponse(res, formattedConversations)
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
            userId: targetUserId,
          },
        },
      },
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
              },
            },
          },
        },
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
          some: {
            userId: userId,
          },
        },
      },
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                avatar: true,
              },
            },
          },
        },
        lastMessage: true,
      },
    })

    if (!conversation) {
      return sendUnauthorizedResponse(res, 'Not authorized to access this conversation')
    }

    // For non-group chats, set name and avatar to the other participant's details
    if (!conversation.isGroup) {
      // Find the other participant (not the current user)
      const otherParticipant = conversation.participants.find(p => p.userId !== userId)?.user

      if (otherParticipant) {
        // Update conversation with recipient info
        conversation.name = otherParticipant.name
        conversation.avatar = otherParticipant.avatar
      }
    }

    sendSuccessResponse(res, conversation)
  } catch (error) {
    console.error('Get conversation by ID error:', error)
    sendErrorResponse(res, 'Failed to fetch conversation details')
  }
}

export const deleteConversationById = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { conversationId } = req.params

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (!conversationId || isNaN(parseInt(conversationId))) {
      return sendBadRequestResponse(res, 'Invalid conversation ID')
    }

    const conversation = await db.conversation.findUnique({
      where: {
        id: parseInt(conversationId),
      },
      include: {
        participants: {
          where: {
            userId: userId,
          },
        },
      },
    })

    if (!conversation) {
      return sendBadRequestResponse(res, 'Conversation not found')
    }

    // Check if user is a participant
    if (conversation.participants.length === 0) {
      return sendUnauthorizedResponse(res, 'You are not a participant of this conversation')
    }

    // Check if user is the owner
    if (conversation.ownerId !== userId) {
      return sendUnauthorizedResponse(res, 'Only the owner can delete the conversation')
    }

    await db.conversation.delete({
      where: {
        id: parseInt(conversationId),
      },
    })

    sendSuccessResponse(res, null, 'Conversation deleted successfully')
  } catch (error) {
    console.error('Delete conversation error:', error)
    sendErrorResponse(res, 'Failed to delete conversation')
  }
}
