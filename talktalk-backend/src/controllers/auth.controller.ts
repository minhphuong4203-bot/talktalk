import { Request, Response } from 'express'
import {
  sendUnauthorizedResponse,
  sendForbiddenResponse,
  sendSuccessResponse,
  sendValidationError,
} from '@/utils/apiResponse'
import { loginSchema, registerSchema } from '@/schemas/auth.schema'
import { db } from '@/lib/db'
import { comparePasswords, hashPassword } from '@/lib/bcrypt'
import { generateToken } from '@/lib/jwt'

export const register = async (req: Request, res: Response) => {
  try {
    const validatedRequest = registerSchema.safeParse(req.body)
    if (!validatedRequest.success) {
      return sendValidationError(res, 'Invalid registration data', validatedRequest.error.errors)
    }

    const { phoneNumber, name, email, password } = validatedRequest.data

    const existingUser = await db.user.findUnique({
      where: { phoneNumber },
    })
    if (existingUser) return sendForbiddenResponse(res, 'User already exists')

    const hashedPassword = await hashPassword(password)
    const defaultAvatar = `https://ui-avatars.com/api/?name=${name.replace(/\s+/g, '+')}`

    const newUser = await db.user.create({
      data: {
        phoneNumber,
        name,
        email,
        password: hashedPassword,
        avatar: defaultAvatar,
      },
    })

    const accessToken = generateToken({ id: newUser.id }, '15m')
    const refreshToken = generateToken({ id: newUser.id }, '30d')

    sendSuccessResponse(res, {
      accessToken,
      refreshToken,
    })
  } catch (error) {
    console.error('Register error:', error)
    sendForbiddenResponse(res, 'Registration failed')
  }
}

export const login = async (req: Request, res: Response) => {
  try {
    const validatedRequest = loginSchema.safeParse(req.body)
    if (!validatedRequest.success) {
      return sendValidationError(res, 'Invalid credentials', validatedRequest.error.errors)
    }

    const { phoneNumber, password } = validatedRequest.data

    const user = await db.user.findUnique({
      where: { phoneNumber },
    })
    if (!user) return sendUnauthorizedResponse(res, 'Invalid credentials')

    const isPasswordValid = await comparePasswords(password, user.password)
    if (!isPasswordValid) return sendUnauthorizedResponse(res, 'Invalid credentials')

    const accessToken = await generateToken({ id: user.id }, '15m')
    const refreshToken = await generateToken({ id: user.id }, '30d')

    sendSuccessResponse(res, {
      accessToken,
      refreshToken,
    })
  } catch (error) {
    console.error('Login error:', error)
    sendUnauthorizedResponse(res, 'Invalid credentials')
  }
}
