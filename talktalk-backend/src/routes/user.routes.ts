import express from 'express'
import {
  getMyInfo,
  deleteMyInfo,
  updateUser,
  sendFriendRequest,
  changeFriendRequestStatus,
  getByPhone,
  updateProfilePicture,
  changePassword,
  verifyEmailOtp,
  resetPassword,
  getReceivedFriendRequests,
  deleteFriendRequest,
  getFriends,
  leaveGroup,
} from '@/controllers/user.controller'

import { sendEmailVerify } from '@/controllers/user.controller'
import { protectAuth } from '@/middlewares/auth.middleware'
import { upload } from '@/middlewares/upload.middleware'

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
 */
router.get('/me', protectAuth, getMyInfo)

/**
 * @swagger
 * /api/users/delete:
 *   delete:
 *     summary: Delete user account
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User account deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       401:
 *         description: Unauthorized
 */
router.delete('/delete', protectAuth, deleteMyInfo)

/**
 * @swagger
 * /api/users/update:
 *   put:
 *     summary: Update user profile (name and bio)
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
 *               name:
 *                 type: string
 *                 example: John Doe
 *               bio:
 *                 type: string
 *                 example: Software Developer
 *     responses:
 *       200:
 *         description: Profile updated successfully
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
 *                     email:
 *                       type: string
 *                     phoneNumber:
 *                       type: string
 *                     bio:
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
 *       400:
 *         description: Bad Request
 *       500:
 *         description: Internal Server Error
 */

router.put('/update', protectAuth, updateUser)

/**
 * @swagger
 * /api/users/friends/me:
 *   get:
 *     summary: Get the current user's friends list
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Friends list retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                       name:
 *                         type: string
 *                       email:
 *                         type: string
 *                       phoneNumber:
 *                         type: string
 *                       bio:
 *                         type: string
 *                       avatar:
 *                         type: string
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/friends/me', protectAuth, getFriends)

/**
 * @swagger
 * /api/users/friend/add:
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
router.post('/friend/add', protectAuth, sendFriendRequest)

/**
 * @swagger
 * /api/users/friend/status:
 *   patch:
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
 *                 enum: [PENDING, ACCEPTED, REJECTED]
 *                 description: New status of the friend request
 *     responses:
 *       200:
 *         description: Friend request status updated successfully
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 */
router.patch('/friend/status', protectAuth, changeFriendRequestStatus)

/**
 * @swagger
 * /api/users/friend/requests:
 *   get:
 *     summary: Get pending friend requests received by the user
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Pending friend requests retrieved successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/friend/requests', protectAuth, getReceivedFriendRequests)

/**
 * @swagger
 * /api/users/friend/delete/{requestId}:
 *   delete:
 *     summary: Delete a friend request
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: requestId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID of the friend request to delete
 *     responses:
 *       200:
 *         description: Friend request deleted successfully
 *       400:
 *         description: Bad request or friend request not found
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - not authorized to delete this request
 *       500:
 *         description: Internal server error
 */
router.delete('/friend/delete/:requestId', protectAuth, deleteFriendRequest)

/**
 * @swagger
 * /api/users/phone/{phoneNumber}:
 *   get:
 *     summary: Get user information by phone number
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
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
router.get('/phone/:phoneNumber', protectAuth, getByPhone)

/**
 * @swagger
 * /api/users/profile/picture:
 *   patch:
 *     summary: Update user's profile picture
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: The image file to upload (JPEG/PNG)
 *     responses:
 *       200:
 *         description: Profile picture updated successfully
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

// router.put("/profile/picture", upload.single('file'), updateProfilePicture);
router.patch('/profile/picture', upload.single('file'), protectAuth, updateProfilePicture)

/**
 * @swagger
 * /api/users/profile/password:
 *   patch:
 *     summary: Change user's password
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - currentPassword
 *               - newPassword
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 description: The user's current password
 *               newPassword:
 *                 type: string
 *                 description: The new password to set
 *     responses:
 *       200:
 *         description: Password changed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                   example: Password changed successfully
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.patch('/profile/password', protectAuth, changePassword)

/**
 * @swagger
 * /api/users/profile/send-email-verify:
 *   post:
 *     summary: Request OTP for password reset
 *     tags: [User]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 description: The email address to send the OTP to
 *     responses:
 *       200:
 *         description: OTP sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: OTP sent to your email
 *       400:
 *         description: User not found or bad request
 *       500:
 *         description: Internal server error
 */

router.post('/profile/send-email-verify', sendEmailVerify)

/**
 * @swagger
 * /api/users/profile/verify-otp:
 *   post:
 *     summary: Verify OTP for password reset
 *     tags: [User]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email:
 *                 type: string
 *                 example: "user@example.com"
 *               otp:
 *                 type: string
 *                 example: "123456"
 *             required:
 *               - email
 *               - otp
 *     responses:
 *       200:
 *         description: OTP verified successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 accessToken:
 *                   type: string
 *                 message:
 *                   type: string
 *       400:
 *         description: Invalid OTP or expired
 *       500:
 *         description: Internal server error
 */

router.post('/profile/verify-otp', verifyEmailOtp)

/**
 * @swagger
 * /api/users/profile/reset-password:
 *   patch:
 *     summary: Reset password after verifying OTP
 *     tags: [User]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email:
 *                 type: string
 *                 example: "user@example.com"
 *               newPassword:
 *                 type: string
 *                 example: "newStrongPassword123"
 *             required:
 *               - email
 *               - newPassword
 *     responses:
 *       200:
 *         description: Password reset successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *       400:
 *         description: User not found, not verified or invalid input
 *       500:
 *         description: Internal server error
 */
router.patch('/profile/reset-password', resetPassword)

/**
 * @swagger
 * /api/users/group/leave/{conversationId}:
 *   post:
 *     summary: Leave a conversation or group
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: conversationId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID of the conversation/group to leave
 *     responses:
 *       200:
 *         description: Successfully left the group/conversation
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
 *                   example: Successfully left the conversation
 *       400:
 *         description: Invalid request or conversation not found
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Cannot leave the conversation (e.g. if you are the owner)
 *       500:
 *         description: Internal server error
 */
router.post('/group/leave/:conversationId', protectAuth, leaveGroup)

export default router
