import { db } from '@/lib/db'
import { updateGroupInfoSchema } from '@/schemas/conversation.schema'
import { uploadFileToS3 } from '@/services/s3.service'
import { CustomRequest } from '@/types/auth.type'
import {
  sendBadRequestResponse,
  sendErrorResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
} from '@/utils/apiResponse'
import { Response } from 'express'
import {
  Conversation,
  ConversationParticipant,
  MessageType,
  ParticipantRole,
} from '../types/prisma.types'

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
    const participantsData = isGroup
      ? [
          { userId: userId, role: ParticipantRole.OWNER },
          ...participantIds.map(participantId => ({
            userId: participantId,
            role: ParticipantRole.MEMBER,
          })),
        ]
      : [
          { userId: userId, role: ParticipantRole.MEMBER },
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
    const formattedConversations = conversations.map((conversation: Conversation) => {
      // If it's a group chat, keep data as is
      if (conversation.isGroup) {
        return conversation
      }

      // For single chats, find the other participant (not current user)
      const otherParticipant = conversation.participants?.find(
        (p: ConversationParticipant) => p.userId !== userId
      )?.user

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
      const otherParticipant = conversation.participants.find(
        (p: ConversationParticipant) => p.userId !== userId
      )?.user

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
    if (conversation.ownerId !== userId && conversation.isGroup) {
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

export const addUserToGroup = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { conversationId, userIdToAdd } = req.body

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (!conversationId || !userIdToAdd) {
      return sendBadRequestResponse(res, 'Conversation ID and User ID are required')
    }

    // Check if the conversation exists and is a group
    const conversation = await db.conversation.findUnique({
      where: {
        id: conversationId,
        isGroup: true,
      },
      include: {
        participants: true,
      },
    })

    if (!conversation) {
      return sendBadRequestResponse(res, 'Group conversation not found')
    }

    // Check if the requesting user is a participant in the conversation
    const requestingUserParticipant = conversation.participants.find(
      (participant: ConversationParticipant) => participant.userId === userId
    )

    if (!requestingUserParticipant) {
      return sendBadRequestResponse(res, 'You are not a participant in this conversation', 403)
    }

    // Check if the user to add exists
    const userToAdd = await db.user.findUnique({
      where: { id: userIdToAdd },
    })

    if (!userToAdd) {
      return sendBadRequestResponse(res, 'User to add not found')
    }

    // Get the current user's information
    const currentUser = await db.user.findUnique({
      where: { id: userId },
      select: { name: true },
    })

    if (!currentUser) {
      return sendBadRequestResponse(res, 'Current user information not found')
    }

    // Check if the user is already a participant
    const isAlreadyParticipant = conversation.participants.some(
      (participant: ConversationParticipant) => participant.userId === userIdToAdd
    )

    if (isAlreadyParticipant) {
      return sendBadRequestResponse(res, 'User is already a participant in this conversation')
    }

    // Add the user to the conversation
    const newParticipant = await db.conversationParticipant.create({
      data: {
        userId: userIdToAdd,
        conversationId: conversationId,
        role: 'MEMBER',
      },
      include: {
        user: {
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

    // Create a system message indicating the user was added
    await db.message.create({
      data: {
        content: `${userToAdd.name} was added to the conversation by ${currentUser.name}`,
        senderId: userId,
        conversationId: conversationId,
        type: MessageType.SYSTEM,
      },
    })

    sendSuccessResponse(res, {
      participant: newParticipant,
      message: 'User added to conversation successfully',
    })
  } catch (error) {
    console.error('Add user to group error:', error)
    sendErrorResponse(res, 'Failed to add user to conversation')
  }
}

export const removeUserFromGroup = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { conversationId, userIdToRemove } = req.body

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (!conversationId || !userIdToRemove) {
      return sendBadRequestResponse(res, 'Conversation ID and User ID are required')
    }

    // Check if the conversation exists and is a group
    const conversation = await db.conversation.findUnique({
      where: {
        id: conversationId,
        isGroup: true,
      },
      include: {
        participants: true,
      },
    })

    if (!conversation) {
      return sendBadRequestResponse(res, 'Group conversation not found')
    }

    // Check if the requesting user is a participant in the conversation
    const requestingUserParticipant = conversation.participants.find(
      (participant: ConversationParticipant) => participant.userId === userId
    )

    if (!requestingUserParticipant) {
      return sendBadRequestResponse(res, 'You are not a participant in this conversation', 403)
    }

    // Check if the requesting user has permission to remove users
    // Only OWNER or ADMIN can remove users
    if (
      requestingUserParticipant.role !== ParticipantRole.OWNER &&
      requestingUserParticipant.role !== ParticipantRole.ADMIN &&
      userId !== userIdToRemove // Users can always remove themselves
    ) {
      return sendBadRequestResponse(
        res,
        'You do not have permission to remove users from this conversation',
        403
      )
    }

    // Check if the user to remove exists in the conversation
    const userToRemoveParticipant = conversation.participants.find(
      (participant: ConversationParticipant) => participant.userId === userIdToRemove
    )

    if (!userToRemoveParticipant) {
      return sendBadRequestResponse(res, 'User is not a participant in this conversation')
    }

    // Cannot remove the owner unless it's the owner themselves leaving
    if (userIdToRemove === conversation.ownerId && userId !== conversation.ownerId) {
      return sendBadRequestResponse(res, 'Cannot remove the owner of the conversation', 403)
    }

    // Get names for system message
    const userToRemove = await db.user.findUnique({
      where: { id: userIdToRemove },
      select: { name: true },
    })

    const currentUser = await db.user.findUnique({
      where: { id: userId },
      select: { name: true },
    })

    if (!userToRemove || !currentUser) {
      return sendBadRequestResponse(res, 'User information not found')
    }

    // Remove the participant
    await db.conversationParticipant.delete({
      where: {
        userId_conversationId: {
          userId: userIdToRemove,
          conversationId: conversationId,
        },
      },
    })

    // Create a system message indicating the user was removed
    let systemMessageContent = ''
    if (userId === userIdToRemove) {
      systemMessageContent = `${userToRemove.name} left the conversation`
    } else {
      systemMessageContent = `${userToRemove.name} was removed from the conversation by ${currentUser.name}`
    }

    await db.message.create({
      data: {
        content: systemMessageContent,
        senderId: userId,
        conversationId: conversationId,
        type: MessageType.SYSTEM,
      },
    })

    // If the owner is leaving, transfer ownership to another participant if any remain
    if (userIdToRemove === conversation.ownerId) {
      const remainingParticipants = conversation.participants.filter(
        (participant: ConversationParticipant) => participant.userId !== userIdToRemove
      )

      if (remainingParticipants.length > 0) {
        // Find an admin to promote first, or default to the first remaining member
        const newOwner =
          remainingParticipants.find(
            (p: ConversationParticipant) => p.role === ParticipantRole.ADMIN
          ) || remainingParticipants[0]

        // Update conversation with new owner
        await db.conversation.update({
          where: { id: conversationId },
          data: { ownerId: newOwner.userId },
        })

        // Update the new owner's role
        await db.conversationParticipant.update({
          where: {
            userId_conversationId: {
              userId: newOwner.userId,
              conversationId: conversationId,
            },
          },
          data: { role: ParticipantRole.OWNER },
        })

        // Add system message about ownership transfer
        const newOwnerUser = await db.user.findUnique({
          where: { id: newOwner.userId },
          select: { name: true },
        })

        if (newOwnerUser) {
          await db.message.create({
            data: {
              content: `${newOwnerUser.name} is now the owner of the conversation`,
              senderId: userId,
              conversationId: conversationId,
              type: MessageType.SYSTEM,
            },
          })
        }
      }
    }

    sendSuccessResponse(res, {
      message: 'User removed from conversation successfully',
    })
  } catch (error) {
    console.error('Remove user from group error:', error)
    sendErrorResponse(res, 'Failed to remove user from conversation')
  }
}

export const changeUserRole = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    const { conversationId, targetUserId, newRole } = req.body

    if (!userId) {
      return sendUnauthorizedResponse(res)
    }

    if (!conversationId || !targetUserId || !newRole) {
      return sendBadRequestResponse(
        res,
        'Conversation ID, target user ID, and new role are required'
      )
    }

    // Validate that newRole is a valid ParticipantRole (excluding OWNER)
    if (newRole !== ParticipantRole.ADMIN && newRole !== ParticipantRole.MEMBER) {
      return sendBadRequestResponse(res, 'Invalid role. Role must be either ADMIN or MEMBER')
    }

    // Check if the conversation exists and is a group
    const conversation = await db.conversation.findUnique({
      where: {
        id: conversationId,
        isGroup: true,
      },
      include: {
        participants: true,
      },
    })

    if (!conversation) {
      return sendBadRequestResponse(res, 'Group conversation not found')
    }

    // Check if the requesting user is a participant in the conversation
    const requestingUserParticipant = conversation.participants.find(
      (participant: ConversationParticipant) => participant.userId === userId
    )

    if (!requestingUserParticipant) {
      return sendBadRequestResponse(res, 'You are not a participant in this conversation', 403)
    }

    // Check if the requesting user has permission to change roles
    // Only OWNER can change roles
    if (requestingUserParticipant.role !== ParticipantRole.OWNER) {
      return sendBadRequestResponse(res, 'Only the group owner can change user roles', 403)
    }

    // Check if the target user exists in the conversation
    const targetUserParticipant = conversation.participants.find(
      (participant: ConversationParticipant) => participant.userId === targetUserId
    )

    if (!targetUserParticipant) {
      return sendBadRequestResponse(res, 'Target user is not a participant in this conversation')
    }

    // Cannot change the role of the conversation owner
    if (targetUserId === conversation.ownerId) {
      return sendBadRequestResponse(res, 'Cannot change the role of the conversation owner', 403)
    }

    // If the role is already set to the requested role, return early
    if (targetUserParticipant.role === newRole) {
      return sendBadRequestResponse(res, `User is already a ${newRole}`)
    }

    // Get user names for the system message
    const currentUser = await db.user.findUnique({
      where: { id: userId },
      select: { name: true },
    })

    const targetUser = await db.user.findUnique({
      where: { id: targetUserId },
      select: { name: true },
    })

    if (!currentUser || !targetUser) {
      return sendBadRequestResponse(res, 'User information not found')
    }

    // Update the role
    const updatedParticipant = await db.conversationParticipant.update({
      where: {
        userId_conversationId: {
          userId: targetUserId,
          conversationId: conversationId,
        },
      },
      data: { role: newRole },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
      },
    })

    // Create a system message indicating the role change
    await db.message.create({
      data: {
        content: `${targetUser.name} is now a ${newRole.toLowerCase()} of the conversation`,
        senderId: userId,
        conversationId: conversationId,
        type: MessageType.SYSTEM,
      },
    })

    sendSuccessResponse(res, {
      participant: updatedParticipant,
      message: `User role changed to ${newRole} successfully`,
    })
  } catch (error) {
    console.error('Change user role error:', error)
    sendErrorResponse(res, 'Failed to change user role')
  }
}

export const updateGroupInfo = async (req: CustomRequest, res: Response) => {
  try {
    const userId = req.userId
    if (!userId) return sendUnauthorizedResponse(res)

    // Validate request body
    const result = updateGroupInfoSchema.safeParse(req.body)
    if (!result.success) {
      return sendBadRequestResponse(res, result.error.errors[0].message)
    }

    const { conversationId, name } = result.data

    // Find conversation and validate user access
    const conversation = await db.conversation.findFirst({
      where: {
        id: conversationId,
        isGroup: true,
        participants: { some: { userId } },
      },
      include: { participants: true },
    })

    if (!conversation) {
      return sendBadRequestResponse(
        res,
        'Group conversation not found or you are not a participant'
      )
    }

    // Prepare update data
    const updateData: Partial<{
      name: string
      avatar: string
    }> = {}

    if (name) updateData.name = name

    if (req.file) {
      updateData.avatar = await uploadFileToS3(req.file)
    }

    if (Object.keys(updateData).length === 0) {
      return sendBadRequestResponse(res, 'No updates provided')
    }

    // Update conversation
    const updatedConversation = await db.conversation.update({
      where: { id: conversationId },
      data: updateData,
      include: {
        participants: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                avatar: true,
              },
            },
          },
        },
      },
    })

    // Get current user name for system message
    const currentUser = await db.user.findUnique({
      where: { id: userId },
      select: { name: true },
    })

    if (currentUser) {
      // Create appropriate update message
      const updateMessage =
        name && req.file
          ? `${currentUser.name} updated the group name and avatar`
          : name
            ? `${currentUser.name} updated the group name to "${name}"`
            : `${currentUser.name} updated the group avatar`

      // Add system message
      await db.message.create({
        data: {
          content: updateMessage,
          senderId: userId,
          conversationId,
          type: MessageType.SYSTEM,
        },
      })
    }

    sendSuccessResponse(res, {
      conversation: updatedConversation,
      message: 'Group information updated successfully',
    })
  } catch (error) {
    console.error('Update group info error:', error)
    sendErrorResponse(res, 'Failed to update group information')
  }
}
