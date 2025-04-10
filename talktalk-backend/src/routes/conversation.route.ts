import express from 'express'
import {
  addConversation,
  getConversationByUser,
  getMessagesByConversationId, getMyConversations,
  sendMessage,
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
 * /api/conversations/get-messages/{conversationId}:
 *   get:
 *     summary: Get all messages by conversationId
 *     tags: [Conversation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: integer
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
router.get('/get-messages/:conversationId', protectAuth, getMessagesByConversationId)

/**
 * @swagger
 * /api/conversations/send-messages:
 *   post:
 *     summary: Send a message to a receiver in a conversation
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
 *               receiverId:
 *                 type: integer
 *                 description: The ID of the receiver in the conversation
 *                 example: 2
 *               content:
 *                 type: string
 *                 description: The content of the message to send
 *                 example: "Hello, how are you?"
 *     responses:
 *       200:
 *         description: Message sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 id:
 *                   type: integer
 *                   description: The ID of the newly created message
 *                 senderId:
 *                   type: integer
 *                   description: The ID of the sender
 *                 receiverId:
 *                   type: integer
 *                   description: The ID of the receiver
 *                 conversationId:
 *                   type: integer
 *                   description: The ID of the conversation
 *                 content:
 *                   type: string
 *                   description: The content of the message
 *                 sender:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                     name:
 *                       type: string
 *                 receiver:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                     name:
 *                       type: string
 *       400:
 *         description: Invalid data or missing parameters
 *       401:
 *         description: Unauthorized access
 *       404:
 *         description: Conversation not found
 *       500:
 *         description: Internal server error
 */

router.post('/send-messages', protectAuth, sendMessage)
export default router
