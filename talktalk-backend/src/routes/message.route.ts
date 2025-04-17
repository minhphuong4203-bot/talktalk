import express from 'express'
import {
  getMessagesByConversationId,
  sendMessage,
  uploadMultipleMessageAttachments,
  forwardMessage,
  deleteMessageById,
  likeMessage,
  unsendMessageById,
  deleteSenderMessageById,
  deleteReceiverMessageById,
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

/**
 * @swagger
 * /api/messages/delete/{messageId}:
 *   delete:
 *     summary: Delete a message by ID
 *     description: Deletes a specific message if the authenticated user is the sender and a participant in the conversation. Requires a valid JWT token in the Authorization header.
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The ID of the message to delete
 *     responses:
 *       200:
 *         description: Message deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Message deleted successfully
 *                 data:
 *                   type: null
 *       400:
 *         description: Invalid message ID or message not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Invalid message ID
 *       401:
 *         description: Unauthorized access (invalid token, not the sender, or not a participant)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: You are not authorized to delete this message
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Failed to delete message
 */
router.delete('/delete/:messageId', protectAuth, deleteMessageById)

/**
 * @swagger
 * /api/messages/delete-sender/{messageId}:
 *   put:
 *     summary: Delete a message for the sender only
 *     description: Marks a message as deleted only for the sender while keeping it visible to other participants. The authenticated user must be the sender and a participant in the conversation. Requires a valid JWT token in the Authorization header.
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The ID of the message to delete for sender
 *     responses:
 *       200:
 *         description: Message deleted for sender successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Message deleted for sender successfully
 *                 data:
 *                   type: null
 *       400:
 *         description: Invalid message ID or message not found
 *       401:
 *         description: Unauthorized access (invalid token, not the sender, or not a participant)
 *       500:
 *         description: Server error
 */
router.put('/delete-sender/:messageId', protectAuth, deleteSenderMessageById)

/**
 * @swagger
 * /api/messages/delete-receiver/{messageId}:
 *   put:
 *     summary: Delete a message for the receiver only
 *     description: Marks a message as deleted only for the receiver while keeping it visible to the sender. The authenticated user must be the receiver and a participant in the conversation. Requires a valid JWT token in the Authorization header.
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The ID of the message to delete for receiver
 *     responses:
 *       200:
 *         description: Message deleted for receiver successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Message deleted for receiver successfully
 *                 data:
 *                   type: null
 *       400:
 *         description: Invalid message ID or message not found
 *       401:
 *         description: Unauthorized access (invalid token, not the receiver, or not a participant)
 *       500:
 *         description: Server error
 */
router.put('/delete-receiver/:messageId', protectAuth, deleteReceiverMessageById)

/**
 * @swagger
 * /api/messages/unsend/{messageId}:
 *   put:
 *     summary: Unsend a message by ID (soft delete)
 *     description: Soft-deletes a specific message by marking it as unsent without actually deleting it from the database. The authenticated user must be the sender and a participant in the conversation. Requires a valid JWT token in the Authorization header.
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The ID of the message to unsend
 *     responses:
 *       200:
 *         description: Message unsent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Message unsent successfully
 *                 data:
 *                   type: null
 *       400:
 *         description: Invalid message ID or message not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Invalid message ID
 *       401:
 *         description: Unauthorized access (invalid token, not the sender, or not a participant)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: You are not authorized to unsend this message
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Failed to unsend message
 */
router.put('/unsend/:messageId', protectAuth, unsendMessageById)

/**
 * @swagger
 * /api/messages/{messageId}/like:
 *   post:
 *     summary: Like a message
 *     description: Increments the likeCount of a message if the authenticated user is a participant in the conversation. Requires a valid JWT token in the Authorization header.
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The ID of the message to like
 *     responses:
 *       200:
 *         description: Message liked successfully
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
 *                     likeCount:
 *                       type: integer
 *                       example: 5
 *       400:
 *         description: Invalid message ID or message not found/has been deleted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Invalid message ID
 *       401:
 *         description: Unauthorized access (invalid token or not a conversation participant)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: You are not authorized to like this message
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Failed to like message
 */
router.post('/:messageId/like', protectAuth, likeMessage)

export default router
