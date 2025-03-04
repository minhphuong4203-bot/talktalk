import express from 'express'
import { updateUser } from '@/controllers/user.controller'
import { protectAuth } from '@/middlewares/auth.middleware'

const router = express.Router()

// PUT /api/users/profile - Cập nhật thông tin người dùng
router.put('/profile', protectAuth, updateUser)

export default router
