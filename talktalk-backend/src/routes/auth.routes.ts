import express from 'express'
import { login } from '@/controllers/auth.controller'
import { register } from '@/controllers/auth.controller'

const router = express.Router()

/**
 * @access public
 * @method POST
 * @route /api/auth/register
 */
router.post('/register', register)

/**
 * @access public
 * @method POST
 * @route /api/auth/login
 */
router.post('/login', login)

export default router
