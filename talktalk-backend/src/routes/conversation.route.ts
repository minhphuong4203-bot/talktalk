import express from 'express'
import { addConversation, getConversationByUser } from '@/controllers/conversation.controller'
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

export default router
