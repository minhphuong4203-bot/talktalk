import express from 'express'
import { protectAuth } from '@/middlewares/auth.middleware'
import { addReaction, deleteReaction, getMessageReactions } from '@/controllers/reaction.controller'

const router = express.Router()

/**
 * @swagger
 * /api/reactions/add:
 *   post:
 *     summary: Add or toggle a reaction to a message
 *     description: Adds a reaction of specified type to a message. If the user already has the same reaction type, it will be removed (toggle behavior).
 *     tags: [Reactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - messageId
 *               - type
 *             properties:
 *               messageId:
 *                 type: integer
 *                 description: The ID of the message to react to
 *               type:
 *                 type: string
 *                 enum: [LIKE, LOVE, HAHA, WOW, SAD, ANGRY]
 *                 description: The type of reaction
 *     responses:
 *       200:
 *         description: Reaction added or toggled successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     messageId:
 *                       type: integer
 *                     type:
 *                       type: string
 *                       enum: [LIKE, LOVE, HAHA, WOW, SAD, ANGRY]
 *                     count:
 *                       type: integer
 *                     reactions:
 *                       type: object
 *                     added:
 *                       type: boolean
 *       400:
 *         description: Invalid message ID or message not found
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.post('/add', protectAuth, addReaction)

/**
 * @swagger
 * /api/reactions/delete:
 *   post:
 *     summary: Delete a reaction from a message
 *     description: Removes a specific reaction type from a message
 *     tags: [Reactions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - messageId
 *               - type
 *             properties:
 *               messageId:
 *                 type: integer
 *                 description: The ID of the message to remove reaction from
 *               type:
 *                 type: string
 *                 enum: [LIKE, LOVE, HAHA, WOW, SAD, ANGRY]
 *                 description: The type of reaction to remove
 *     responses:
 *       200:
 *         description: Reaction deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     messageId:
 *                       type: integer
 *                     type:
 *                       type: string
 *                       enum: [LIKE, LOVE, HAHA, WOW, SAD, ANGRY]
 *                     count:
 *                       type: integer
 *                     reactions:
 *                       type: object
 *                     deleted:
 *                       type: boolean
 *       400:
 *         description: Invalid message ID or reaction not found
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.post('/delete', protectAuth, deleteReaction)

/**
 * @swagger
 * /api/reactions/{messageId}:
 *   get:
 *     summary: Get all reactions for a message
 *     description: Retrieves all reactions for a specific message
 *     tags: [Reactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The ID of the message to get reactions for
 *     responses:
 *       200:
 *         description: Reactions retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     messageId:
 *                       type: integer
 *                     reactions:
 *                       type: object
 *                       additionalProperties:
 *                         type: integer
 *                     userReactions:
 *                       type: array
 *                       items:
 *                         type: string
 *                         enum: [LIKE, LOVE, HAHA, WOW, SAD, ANGRY]
 *       400:
 *         description: Invalid message ID
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/:messageId', protectAuth, getMessageReactions)

export default router