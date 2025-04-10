import express from 'express'
import {
  addConversation,
  getConversationByUser,
  getMessagesByConversationId,
} from '@/controllers/conversation.controller'
import { protectAuth } from '@/middlewares/auth.middleware'

const router = express.Router()

/**
 * @swagger
 * /api/conversations/new:
 *   post:
 *     summary: Add a conversation with a friend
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
 *               receiveId:
 *                 type: integer
 *                 description: ID of the friend to start the conversation with
 *     responses:
 *       200:
 *         description: Conversation created successfully
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 */
router.post('/new', protectAuth, addConversation)

/**
 * @swagger
 * /api/conversations/get-Conversations:
 *   get:
 *     summary: Get all conversations of a user
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: integer
 *         description: Optional. ID of the user to get conversations for. If not provided, uses the current logged-in user.
 *     responses:
 *       200:
 *         description: List of conversations retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/get-Conversations', protectAuth, getConversationByUser)

/**
 * @swagger
 * /api/conversations/get-Messages:
 *   get:
 *     summary: Get all messages by conversationId
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: conversationId
 *         schema:
 *           type: integer
 *         required: true
 *         description: ID of the conversation to get messages for.
 *     responses:
 *       200:
 *         description: List of messages retrieved successfully
 *       400:
 *         description: Missing conversationId parameter
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/get-Messages', protectAuth, getMessagesByConversationId)

export default router
