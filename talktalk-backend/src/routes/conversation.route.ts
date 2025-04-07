import express from 'express'
import { addConversation } from '@/controllers/conversation.controller'
import { protectAuth } from '@/middlewares/auth.middleware'

const router = express.Router()

/**
 * @swagger
 * /api/users/conversation:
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
router.post('/conversation', protectAuth, addConversation)

export default router
