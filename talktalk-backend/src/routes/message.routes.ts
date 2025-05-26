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
  replyToMessage, // Added the new controller function
  pinMessage,
  unpinMessage,
  getPinnedMessages,
  searchMessages,
} from '@/controllers/message.controller'
import { protectAuth } from '@/middlewares/auth.middleware'
import { upload } from '@/middlewares/upload.middleware'

const router = express.Router()

/**
 * @swagger
 * components:
 *   schemas:
 *     MessageAttachment:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           description: Unique identifier for the attachment
 *         messageId:
 *           type: integer
 *           description: ID of the message this attachment belongs to
 *         url:
 *           type: string
 *           format: uri
 *           description: URL to access the attachment file
 *         thumbnailUrl:
 *           type: string
 *           format: uri
 *           description: URL for thumbnail preview (for images/videos)
 *         fileName:
 *           type: string
 *           description: Original filename of the attachment
 *         fileType:
 *           type: string
 *           description: MIME type of the file
 *         fileSize:
 *           type: integer
 *           description: Size of the file in bytes
 *       required:
 *         - id
 *         - messageId
 *         - url
 *
 *     Message:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           description: Unique identifier for the message
 *         content:
 *           type: string
 *           description: Text content of the message
 *         senderId:
 *           type: integer
 *           description: ID of the user who sent the message
 *         conversationId:
 *           type: integer
 *           description: ID of the conversation this message belongs to
 *         likeCount:
 *           type: integer
 *           description: Number of likes the message has received
 *         isRead:
 *           type: boolean
 *           description: Whether the message has been read by the recipient
 *         isDeleted:
 *           type: boolean
 *           description: Whether the message has been deleted
 *         isEdited:
 *           type: boolean
 *           description: Whether the message has been edited
 *         isForwarded:
 *           type: boolean
 *           description: Whether the message has been forwarded from another message
 *         originalMessageId:
 *           type: integer
 *           description: ID of the original message if this is a forwarded message
 *         deletedAt:
 *           type: string
 *           format: date-time
 *           description: When the message was deleted
 *         editedAt:
 *           type: string
 *           format: date-time
 *           description: When the message was last edited
 *         createdAt:
 *           type: string
 *           format: date-time
 *           description: When the message was created
 *         updatedAt:
 *           type: string
 *           format: date-time
 *           description: When the message was last updated
 *         replyToId:
 *           type: integer
 *           description: ID of the message this is a reply to
 *         sender:
 *           type: object
 *           properties:
 *             id:
 *               type: integer
 *             name:
 *               type: string
 *             avatar:
 *               type: string
 *         mediaAttachments:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/MessageAttachment'
 *       required:
 *         - id
 *         - content
 *         - senderId
 *         - conversationId
 *         - createdAt
 */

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
 *               - conversationId
 *               - content
 *             properties:
 *               conversationId:
 *                 type: integer
 *                 description: The ID of the conversation to send the message to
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
 *                   $ref: '#/components/schemas/MessageAttachment'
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
 *                   $ref: '#/components/schemas/Message'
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
 *     summary: Forward a message to another conversation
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
 *               - conversationId
 *             properties:
 *               messageId:
 *                 type: integer
 *                 description: The ID of the message to forward
 *                 example: 123
 *               conversationId:
 *                 type: integer
 *                 description: The ID of the conversation to forward the message to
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
router.put('/delete/:messageId', protectAuth, deleteSenderMessageById)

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

/**
 * @swagger
 * /api/messages/reply:
 *   post:
 *     summary: Reply to a specific message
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
 *               - conversationId
 *               - content
 *               - replyToId
 *             properties:
 *               conversationId:
 *                 type: integer
 *                 description: The ID of the conversation where the message is being sent
 *                 example: 2
 *               content:
 *                 type: string
 *                 description: The text content of the reply message
 *                 example: "This is my reply to your message"
 *               replyToId:
 *                 type: integer
 *                 description: ID of the message being replied to
 *                 example: 123
 *               mediaAttachments:
 *                 type: array
 *                 description: Optional media files attached to the reply message
 *                 items:
 *                   $ref: '#/components/schemas/MessageAttachment'
 *     responses:
 *       200:
 *         description: Reply message sent successfully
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
 *         description: Invalid request data or referenced message not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post('/reply', protectAuth, replyToMessage)

/**
 * @swagger
 * /api/messages/{messageId}:
 *   delete:
 *     summary: Delete a message permanently
 *     description: Permanently removes a message from the database. The authenticated user must be the sender and a participant in the conversation. Requires a valid JWT token in the Authorization header.
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The ID of the message to delete permanently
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
 *       401:
 *         description: Unauthorized access (invalid token, not the sender, or not a participant)
 *       500:
 *         description: Server error
 */
router.delete('/:messageId', protectAuth, deleteMessageById)

/**
 * @swagger
 * /api/messages/delete-receiver/{messageId}:
 *   put:
 *     summary: Delete a message for the receiver only
 *     description: Marks a message as deleted only for the receiver while keeping it visible to other participants. The authenticated user must NOT be the sender but a participant in the conversation. Requires a valid JWT token in the Authorization header.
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
 *                   example: Message deleted for you successfully!
 *                 data:
 *                   type: null
 *       400:
 *         description: Invalid message ID, message not found, or user is the sender
 *       401:
 *         description: Unauthorized access (invalid token or not a participant)
 *       500:
 *         description: Server error
 */
router.put('/delete-receiver/:messageId', protectAuth, deleteReceiverMessageById)

/**
 * @swagger
 * /api/messages/pin/{messageId}:
 *   put:
 *     summary: Pin a message in a conversation
 *     description: Pins a message in a conversation. Only participants can pin messages. Requires a valid JWT token in the Authorization header.
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The ID of the message to pin
 *     responses:
 *       200:
 *         description: Message pinned successfully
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
 *                   example: Message pinned successfully
 *                 data:
 *                   $ref: '#/components/schemas/Message'
 *       400:
 *         description: Invalid message ID or message already pinned
 *       401:
 *         description: Unauthorized access (invalid token or not a participant)
 *       500:
 *         description: Server error
 */
router.put('/pin/:messageId', protectAuth, pinMessage)

/**
 * @swagger
 * /api/messages/unpin/{messageId}:
 *   put:
 *     summary: Unpin a message in a conversation
 *     description: Unpins a previously pinned message in a conversation. Only participants can unpin messages. Requires a valid JWT token in the Authorization header.
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: messageId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The ID of the message to unpin
 *     responses:
 *       200:
 *         description: Message unpinned successfully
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
 *                   example: Message unpinned successfully
 *                 data:
 *                   $ref: '#/components/schemas/Message'
 *       400:
 *         description: Invalid message ID or message not pinned
 *       401:
 *         description: Unauthorized access (invalid token or not a participant)
 *       500:
 *         description: Server error
 */
router.put('/unpin/:messageId', protectAuth, unpinMessage)

/**
 * @swagger
 * /api/messages/pinned/{conversationId}:
 *   get:
 *     summary: Get all pinned messages in a conversation
 *     description: Retrieves all pinned messages in a specific conversation. Only participants can access pinned messages. Requires a valid JWT token in the Authorization header.
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The ID of the conversation
 *     responses:
 *       200:
 *         description: Pinned messages retrieved successfully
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
 *                     $ref: '#/components/schemas/Message'
 *       400:
 *         description: Invalid conversation ID
 *       401:
 *         description: Unauthorized access (invalid token or not a participant)
 *       500:
 *         description: Server error
 */
router.get('/pinned/:conversationId', protectAuth, getPinnedMessages)

/**
 * @swagger
 * /api/messages/search:
 *   get:
 *     summary: Search messages by keywords
 *     description: Search for messages containing specific keywords across all conversations or within a specific conversation. Only messages from conversations where the user is a participant will be returned.
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *           minLength: 1
 *         description: Search query/keywords
 *         example: "hello world"
 *       - in: query
 *         name: conversationId
 *         schema:
 *           type: integer
 *         description: Optional conversation ID to search within a specific conversation
 *         example: 123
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
 *           default: 20
 *           maximum: 100
 *         description: Number of messages per page
 *     responses:
 *       200:
 *         description: Search results retrieved successfully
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
 *                     messages:
 *                       type: array
 *                       items:
 *                         allOf:
 *                           - $ref: '#/components/schemas/Message'
 *                           - type: object
 *                             properties:
 *                               conversation:
 *                                 type: object
 *                                 properties:
 *                                   id:
 *                                     type: integer
 *                                   name:
 *                                     type: string
 *                                   isGroup:
 *                                     type: boolean
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         totalCount:
 *                           type: integer
 *                         totalPages:
 *                           type: integer
 *                         hasMore:
 *                           type: boolean
 *                     searchQuery:
 *                       type: string
 *       400:
 *         description: Missing or invalid search query
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.get('/search', protectAuth, searchMessages)

export default router
