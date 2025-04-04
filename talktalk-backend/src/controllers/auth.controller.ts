import { Request, Response } from 'express'
import {
  sendUnauthorizedResponse,
  sendForbiddenResponse,
  sendSuccessResponse,
  sendValidationError,
} from '@/utils/apiResponse'
import { registerSchema } from '@/schemas/auth.schema'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/bcrypt'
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
    const newUser = await db.user.create({
      data: {
        phoneNumber,
        name,
        email,
        password: hashedPassword,
      },
    })

    const accessToken = await generateToken({ id: newUser.id }, '15m')
    const refreshToken = await generateToken({ id: newUser.id }, '30d')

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
    const data = {
      accessToken: '123123123',
      refreshToken: 'zxczxczcx',
    }

    sendSuccessResponse(res, data)
  } catch (error) {
    console.error('Login error:', error)
    sendUnauthorizedResponse(res, 'Invalid credentials')
  }
}
