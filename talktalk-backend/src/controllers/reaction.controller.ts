import { db } from '@/lib/db'
import { addReactionSchema, deleteReactionSchema } from '@/schemas/reaction.schema'
import { CustomRequest } from '@/types/auth.type'
import { ReactionType } from '@/types/prisma.types'
import {
  sendBadRequestResponse,
  sendErrorResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
} from '@/utils/apiResponse'
import { Response } from 'express'

/**
 * Add or update a reaction to a message
 * If user already has this reaction type for the message, the quantity is incremented
 * If user has a different reaction type, it's replaced
 */
export const addReaction = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    // Validate the request body
    const validationResult = addReactionSchema.safeParse(req.body)
    if (!validationResult.success) {
      return sendBadRequestResponse(res, 'Invalid request data')
    }

    const { messageId, type } = validationResult.data

    // Verify the message exists
    const message = await db.message.findUnique({
      where: { id: messageId },
      include: {
        conversation: {
          include: {
            participants: {
              where: { userId },
            },
          },
        },
      },
    })

    // Check if message exists and is not deleted
    if (!message || message.isDeleted) {
      return sendBadRequestResponse(res, 'Message not found or has been deleted')
    }

    // Check if user is a participant in the conversation
    if (message.conversation.participants.length === 0) {
      return sendUnauthorizedResponse(res, 'You are not a participant in this conversation')
    }

    // Check if the user already has a reaction of this type for this message
    const existingReaction = await db.messageReaction.findUnique({
      where: {
        messageId_userId_type: {
          messageId,
          userId,
          type,
        },
      },
    })

    // If the reaction already exists, remove it (toggle behavior)
    // This allows users to add and remove individual reaction types
    if (existingReaction) {
      await db.messageReaction.delete({
        where: {
          messageId_userId_type: {
            messageId,
            userId,
            type,
          },
        },
      })
    } else {
      // If the reaction doesn't exist, create it
      // Now multiple reactions per user are allowed (one of each type)
      await db.messageReaction.create({
        data: {
          messageId,
          userId,
          type,
        },
      })
    }

    // Get the updated count for this reaction type
    const count = await db.messageReaction.count({
      where: {
        messageId,
        type,
      },
    })

    // Get all reactions for this message
    const allReactions = await db.messageReaction.groupBy({
      by: ['type'],
      where: {
        messageId,
      },
      _count: {
        type: true,
      },
    })

    // Format the reactions for the response
    const formattedReactions = allReactions.reduce(
      (acc, curr) => {
        acc[curr.type] = curr._count.type
        return acc
      },
      {} as Record<ReactionType, number>
    )

    // Get access to the socket.io instance and emit reaction update event
    const io = req.app.get('io')
    if (io) {
      const payload = {
        messageId,
        conversationId: message.conversationId,
        reactions: formattedReactions,
        userId,
      }

      // Broadcast to all participants in the conversation
      const roomName = `conversation_${message.conversationId}`
      io.in(roomName).emit('message:reaction:update', payload)
    }

    sendSuccessResponse(res, {
      messageId,
      type,
      count,
      reactions: formattedReactions,
      added: !existingReaction,
    })
  } catch (error) {
    console.error('Add reaction error:', error)
    sendErrorResponse(res, 'Failed to add reaction')
  }
}

/**
 * Delete a specific reaction from a message
 */
export const deleteReaction = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    // Validate the request body
    const validationResult = deleteReactionSchema.safeParse(req.body)
    if (!validationResult.success) {
      return sendBadRequestResponse(res, 'Invalid request data')
    }

    const { messageId, type } = validationResult.data

    // Check if the reaction exists
    const existingReaction = await db.messageReaction.findUnique({
      where: {
        messageId_userId_type: {
          messageId,
          userId,
          type,
        },
      },
      include: {
        message: {
          select: {
            conversationId: true,
          },
        },
      },
    })

    if (!existingReaction) {
      return sendBadRequestResponse(res, 'Reaction not found')
    }

    // Delete the reaction
    await db.messageReaction.delete({
      where: {
        messageId_userId_type: {
          messageId,
          userId,
          type,
        },
      },
    })

    // Get the updated count for this reaction type
    const count = await db.messageReaction.count({
      where: {
        messageId,
        type,
      },
    })

    // Get all reactions for this message
    const allReactions = await db.messageReaction.groupBy({
      by: ['type'],
      where: {
        messageId,
      },
      _count: {
        type: true,
      },
    })

    // Format the reactions for the response
    const formattedReactions = allReactions.reduce(
      (acc, curr) => {
        acc[curr.type] = curr._count.type
        return acc
      },
      {} as Record<ReactionType, number>
    )

    // Get access to the socket.io instance and emit reaction update event
    const io = req.app.get('io')
    if (io) {
      const payload = {
        messageId,
        conversationId: existingReaction.message.conversationId,
        reactions: formattedReactions,
        userId,
      }

      // Broadcast to all participants in the conversation
      const roomName = `conversation_${existingReaction.message.conversationId}`
      io.in(roomName).emit('message:reaction:update', payload)
    }

    sendSuccessResponse(res, {
      messageId,
      type,
      count,
      reactions: formattedReactions,
      deleted: true,
    })
  } catch (error) {
    console.error('Delete reaction error:', error)
    sendErrorResponse(res, 'Failed to delete reaction')
  }
}

/**
 * Get all reactions for a specific message
 */
export const getMessageReactions = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const messageId = parseInt(req.params.messageId)

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (isNaN(messageId)) {
      return sendBadRequestResponse(res, 'Invalid message ID')
    }

    // Check if the message exists and if the user is a participant
    const message = await db.message.findUnique({
      where: { id: messageId },
      include: {
        conversation: {
          include: {
            participants: {
              where: { userId },
            },
          },
        },
      },
    })

    if (!message) {
      return sendBadRequestResponse(res, 'Message not found')
    }

    if (message.conversation.participants.length === 0) {
      return sendUnauthorizedResponse(res, 'You are not a participant in this conversation')
    }

  // Get all reactions for this message grouped by type for counts
    const reactions = await db.messageReaction.groupBy({
      by: ['type'],
      where: {
        messageId,
      },
      _count: {
        type: true,
      },
    })

    // Get user's reactions for this message
    const userReactions = await db.messageReaction.findMany({
      where: {
        messageId,
        userId,
      },
      select: {
        type: true,
      },
    })

    // Format the reaction counts for the response
    const formattedReactions = reactions.reduce(
      (acc, curr) => {
        acc[curr.type] = curr._count.type
        return acc
      },
      {} as Record<ReactionType, number>
    )
    
    // Get all reactions with user details
    const reactionDetails = await db.messageReaction.findMany({
      where: {
        messageId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
    })
      // Group reactions by type with user details
    const reactionsByType = reactionDetails.reduce((acc, reaction) => {
      const { type, user } = reaction
      
      if (!acc[type]) {
        acc[type] = []
      }
      
      acc[type].push({
        id: user.id,
        name: user.name,
        avatar: user.avatar,
        type: type as ReactionType, // Explicitly cast the type
      })
      
      return acc
    }, {} as Record<string, Array<{ id: number; name: string; avatar: string | null; type: ReactionType }>>)
    
    // Initialize empty arrays for reaction types without any reactions
    // Use explicit list of reaction types we want to handle in the frontend
    const reactionTypesToHandle: ReactionType[] = [
      ReactionType.LIKE,
      ReactionType.LOVE,
      ReactionType.HAHA,
      ReactionType.WOW,
      ReactionType.SAD,
      ReactionType.ANGRY
    ]
      reactionTypesToHandle.forEach(type => {
      if (!reactionsByType[type]) {
        reactionsByType[type] = []
      }
    })
    
    sendSuccessResponse(res, {
      messageId,
      reactions: formattedReactions,
      userReactions: userReactions.map(r => r.type),
      reactionDetails: reactionsByType as Record<ReactionType, Array<{ id: number; name: string; avatar: string | null; type: ReactionType }>>,
    })
  } catch (error) {
    console.error('Get message reactions error:', error)
    sendErrorResponse(res, 'Failed to get message reactions')
  }
}
