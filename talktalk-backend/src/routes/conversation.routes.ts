import express from 'express'
import {
  addConversation,
  getMyConversations,
  getConversationByUser,
  getConversationById,
  deleteConversationById,
  addUserToGroup,
  removeUserFromGroup,
  changeUserRole,
  updateGroupInfo,
} from '@/controllers/conversation.controller'

import { protectAuth } from '@/middlewares/auth.middleware'
import { upload } from '@/middlewares/upload.middleware'

const router = express.Router()

/**
 * @swagger
 * components:
 *   schemas:
 *     ParticipantRole:
 *       type: string
 *       enum: [ADMIN, MEMBER]
 *       description: The role of a participant in a conversation (excluding OWNER which is handled separately)
 *
 * /api/conversations/new:
 *   post:
 *     summary: Create a new conversation
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - participantIds
 *             properties:
 *               participantIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 description: Array of participant user IDs
 *               name:
 *                 type: string
 *                 description: Group name (optional, for group chats)
 *     responses:
 *       200:
 *         description: Conversation created successfully
 *       401:
 *         description: Unauthorized
 *       400:
 *         description: Bad request
 *       500:
 *         description: Internal server error
 */
router.post('/new', protectAuth, addConversation)

/**
 * @swagger
 * /api/conversations/me:
 *   get:
 *     summary: Get all conversations for the current user
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Conversations retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/me', protectAuth, getMyConversations)

/**
 * @swagger
 * /api/conversations/user/{userId}:
 *   get:
 *     summary: Get conversations for a specific user
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Conversations retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/user/:userId', protectAuth, getConversationByUser)

/**
 * @swagger
 * /api/conversations/{conversationId}:
 *   get:
 *     summary: Get a conversation by ID
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Conversation retrieved successfully
 *       401:
 *         description: Unauthorized
 *       400:
 *         description: Bad request
 *       500:
 *         description: Internal server error
 */
router.get('/:conversationId', protectAuth, getConversationById)

/**
 * @swagger
 * /api/conversations/{conversationId}:
 *   delete:
 *     summary: Delete a conversation
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Conversation deleted successfully
 *       401:
 *         description: Unauthorized
 *       400:
 *         description: Bad request
 *       500:
 *         description: Internal server error
 */
router.delete('/:conversationId', protectAuth, deleteConversationById)

/**
 * @swagger
 * /api/conversations/group/add-user:
 *   post:
 *     summary: Add a user to a group conversation
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - conversationId
 *               - userIdToAdd
 *             properties:
 *               conversationId:
 *                 type: integer
 *                 description: ID of the group conversation
 *               userIdToAdd:
 *                 type: integer
 *                 description: ID of the user to add to the group
 *     responses:
 *       200:
 *         description: User added to conversation successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     participant:
 *                       type: object
 *                     message:
 *                       type: string
 *       400:
 *         description: Bad request - invalid input or user already in group
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - requesting user is not a participant
 *       500:
 *         description: Internal server error
 */
router.post('/group/add-user', protectAuth, addUserToGroup)

/**
 * @swagger
 * /api/conversations/group/remove-user:
 *   post:
 *     summary: Remove a user from a group conversation
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - conversationId
 *               - userIdToRemove
 *             properties:
 *               conversationId:
 *                 type: integer
 *                 description: ID of the group conversation
 *               userIdToRemove:
 *                 type: integer
 *                 description: ID of the user to remove from the group
 *     responses:
 *       200:
 *         description: User removed from conversation successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: string
 *       400:
 *         description: Bad request - invalid input or user not in group
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - requesting user doesn't have permission
 *       500:
 *         description: Internal server error
 */
router.post('/group/remove-user', protectAuth, removeUserFromGroup)

/**
 * @swagger
 * /api/conversations/group/change-role:
 *   post:
 *     summary: Change a user's role in a group conversation
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - conversationId
 *               - targetUserId
 *               - newRole
 *             properties:
 *               conversationId:
 *                 type: integer
 *                 description: ID of the group conversation
 *               targetUserId:
 *                 type: integer
 *                 description: ID of the user whose role will be changed
 *               newRole:
 *                 $ref: '#/components/schemas/ParticipantRole'
 *     responses:
 *       200:
 *         description: User role changed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     participant:
 *                       type: object
 *                     message:
 *                       type: string
 *       400:
 *         description: Bad request - invalid input or user already has that role
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - requesting user is not the owner
 *       500:
 *         description: Internal server error
 */
router.post('/group/change-role', protectAuth, changeUserRole)

/**
 * @swagger
 * /api/conversations/group/update:
 *   post:
 *     summary: Update a group conversation's name and/or avatar
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - conversationId
 *             properties:
 *               conversationId:
 *                 type: integer
 *                 description: ID of the group conversation to update
 *               name:
 *                 type: string
 *                 description: New name for the group conversation
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: New avatar image for the group conversation
 *     responses:
 *       200:
 *         description: Group information updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     conversation:
 *                       type: object
 *                     message:
 *                       type: string
 *       400:
 *         description: Bad request - invalid input or no updates provided
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - requesting user doesn't have permission
 *       500:
 *         description: Internal server error
 */
router.post('/group/update', protectAuth, upload.single('file'), updateGroupInfo)

export default router
