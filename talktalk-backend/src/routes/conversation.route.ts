import express from 'express'
import {
  addConversation,
  getConversationById,
  getConversationByUser,
  getMyConversations,
  deleteConversationById,
  addUserToGroup,
} from '@/controllers/conversation.controller'
import { protectAuth } from '@/middlewares/auth.middleware'

const router = express.Router()

/**
 * @swagger
 * /api/conversations/new:
 *   post:
 *     summary: Add a new conversation with one or more participants
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               participantIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 description: Array of user IDs to include as participants in the conversation
 *               name:
 *                 type: string
 *                 description: Name of the conversation (required for group chats)
 *             required:
 *               - participantIds
 *     responses:
 *       200:
 *         description: Conversation created successfully
 *       400:
 *         description: Bad request - Invalid or missing participant IDs
 *       401:
 *         description: Unauthorized
 */
router.post('/new', protectAuth, addConversation)

/**
 * @swagger
 * /api/conversations/me:
 *   get:
 *     summary: Get all conversations for the current authenticated user
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of conversations retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/me', protectAuth, getMyConversations)

/**
 * @swagger
 * /api/conversations/get-conversations/{userId}:
 *   get:
 *     summary: Get all conversations of a user
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID of the user to get conversations for.
 *     responses:
 *       200:
 *         description: List of conversations retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/get-conversations/:userId', protectAuth, getConversationByUser)

/**
 * @swagger
 * /api/conversations/{conversationId}:
 *   get:
 *     summary: Get a conversation by its ID
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID of the conversation to retrieve.
 *     responses:
 *       200:
 *         description: Conversation details retrieved successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Conversation not found
 *       500:
 *         description: Internal server error
 */
router.get('/:conversationId', protectAuth, getConversationById)

/**
 * @swagger
 * /api/conversations/delete/{conversationId}:
 *   delete:
 *     summary: Delete a conversation by ID
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID of the conversation to delete.
 *     responses:
 *       200:
 *         description: Conversation deleted successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.delete('/delete/:conversationId', protectAuth, deleteConversationById)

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

export default router
