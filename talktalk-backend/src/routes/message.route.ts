import express from 'express'
import {
  getMessagesByConversationId,
  sendMessage,
  uploadMultipleMessageAttachments,
  forwardMessage,
} from '@/controllers/message.controller'
import { protectAuth } from '@/middlewares/auth.middleware'
import { upload } from '@/middlewares/upload.middleware'

const router = express.Router()

/**
 * @swagger
 * /api/messages/conversation/{conversationId}:
 *   get:
 *     summary: Get all messages by conversationId with pagination
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID of the conversation to get messages for
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *         description: Number of messages per page
 *     responses:
 *       200:
 *         description: List of messages retrieved successfully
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
 *                     messages:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Message'
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         hasMore:
 *                           type: boolean
 *       400:
 *         description: Missing required parameters
 *       401:
 *         description: Unauthorized or not a participant in the conversation
 *       500:
 *         description: Internal server error
 */
router.get('/conversation/:conversationId', protectAuth, getMessagesByConversationId)

/**
 * @swagger
 * /api/messages/send:
 *   post:
 *     summary: Send a message with optional media attachments
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - receiverId
 *               - content
 *             properties:
 *               receiverId:
 *                 type: integer
 *                 description: The ID of the message recipient
 *                 example: 2
 *               content:
 *                 type: string
 *                 description: The text content of the message
 *                 example: "Hello, how are you?"
 *               replyToId:
 *                 type: integer
 *                 description: Optional ID of a message being replied to
 *                 example: 123
 *               mediaAttachments:
 *                 type: array
 *                 description: Optional media files attached to the message
 *                 items:
 *                   type: object
 *                   required:
 *                     - url
 *                   properties:
 *                     url:
 *                       type: string
 *                       format: uri
 *                       description: S3 URL of the uploaded file
 *                       example: "https://bucket-name.s3.region.amazonaws.com/file-uuid.jpg"
 *                     fileName:
 *                       type: string
 *                       description: Original name of the file
 *                       example: "vacation.jpg"
 *                     fileType:
 *                       type: string
 *                       description: MIME type of the file
 *                       example: "image/jpeg"
 *                     fileSize:
 *                       type: integer
 *                       description: Size of file in bytes
 *                       example: 2048000
 *                     thumbnailUrl:
 *                       type: string
 *                       format: uri
 *                       description: Optional thumbnail URL for images/videos
 *                       example: "https://bucket-name.s3.region.amazonaws.com/thumb-uuid.jpg"
 *     responses:
 *       200:
 *         description: Message sent successfully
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
 *                     id:
 *                       type: integer
 *                     content:
 *                       type: string
 *                     senderId:
 *                       type: integer
 *                     receiverId:
 *                       type: integer
 *                     conversationId:
 *                       type: integer
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     sender:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: integer
 *                         name:
 *                           type: string
 *                         avatar:
 *                           type: string
 *                     mediaAttachments:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/MessageAttachment'
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post('/send', protectAuth, sendMessage)

/**
 * @swagger
 * /api/messages/upload-attachments:
 *   post:
 *     summary: Upload multiple file attachments for messages
 *     description: Upload multiple files to S3 and get back URLs to use in message attachments
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     consumes:
 *       - multipart/form-data
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Files to upload (maximum 10)
 *     responses:
 *       200:
 *         description: Files uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       url:
 *                         type: string
 *                         format: uri
 *                       fileName:
 *                         type: string
 *                       fileType:
 *                         type: string
 *                       fileSize:
 *                         type: integer
 *                       thumbnailUrl:
 *                         type: string
 *                         format: uri
 *       400:
 *         description: Invalid files or files too large
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post(
  '/upload-attachments',
  protectAuth,
  upload.array('files', 10),
  uploadMultipleMessageAttachments
)

/**
 * @swagger
 * /api/messages/forward:
 *   post:
 *     summary: Forward a message to another conversation/user
 *     tags: [Messages]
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
 *               - receiverId
 *             properties:
 *               messageId:
 *                 type: integer
 *                 description: The ID of the message to forward
 *                 example: 123
 *               receiverId:
 *                 type: integer
 *                 description: The ID of the recipient user
 *                 example: 2
 *     responses:
 *       200:
 *         description: Message forwarded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/Message'
 *       400:
 *         description: Invalid request data
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Message not found
 *       500:
 *         description: Server error
 */
router.post('/forward', protectAuth, forwardMessage)

export default router
