import express from 'express'
import { getMyInfo, updateUser, sendFriendRequest, changeFriendRequestStatus, addConversation, getByPhone } from '@/controllers/user.controller'
import { protectAuth } from '@/middlewares/auth.middleware'

const router = express.Router()

/**
 * @swagger
 * /api/users/me:
 *   get:
 *     summary: Get user information
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User information retrieved successfully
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
 *                     id:
 *                       type: string
 *                     name:
 *                       type: string
 *                     email:
 *                       type: string
 *                     phoneNumber:
 *                       type: string
 *                     boi:
 *                       type: string
 *                     avatar:
 *                       type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 */
router.get('/me', protectAuth, getMyInfo)



router.put('/profile', protectAuth, updateUser)

/**
 * @swagger
 * /api/users/addfriend:
 *   post:
 *     summary: Add a friend and create a conversation
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               friendId:
 *                 type: integer
 *                 description: ID of the friend to add
 *     responses:
 *       200:
 *         description: Friend added and conversation created successfully
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 */
router.post('/sendFriendRequest', protectAuth, sendFriendRequest)

/**
 * @swagger
 * /api/users/changeFriendRequestStatus:
 *   post:
 *     summary: Change status of a friend request
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               requestId:
 *                 type: integer
 *                 description: ID of the friend request
 *               status:
 *                 type: string
 *                 enum: [ACCEPTED, REJECTED]
 *                 description: New status of the friend request
 *     responses:
 *       200:
 *         description: Friend request status updated successfully
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 */
router.patch('/changeFriendRequestStatus', protectAuth, changeFriendRequestStatus)

/**
 * @swagger
 * /api/users/conversation:
 *   post:
 *     summary: Add a conversation with a friend
 *     tags: [User]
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

/**
 * @swagger
 * /api/users/getByPhone:
 *   get:
 *     summary: Get user information by phone number
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: phoneNumber
 *         required: true
 *         schema:
 *           type: string
 *           description: Phone number of the user to fetch
 *     responses:
 *       200:
 *         description: User information retrieved successfully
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
 *                     id:
 *                       type: integer
 *                     name:
 *                       type: string
 *                     phoneNumber:
 *                       type: string
 *                     email:
 *                       type: string
 *                     avatar:
 *                       type: string
 *                     bio:
 *                       type: string
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 */
router.get('/getByPhone', protectAuth, getByPhone)


export default router

