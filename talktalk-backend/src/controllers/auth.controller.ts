import { Request, Response } from 'express'
import {
  sendForbiddenResponse,
  sendSuccessResponse,
  sendUnauthorizedResponse,
  sendValidationError,
} from '@/utils/apiResponse'
import { loginSchema, refreshTokenSchema, registerSchema } from '@/schemas/auth.schema'
import { db } from '@/lib/db'
import { comparePasswords, hashPassword } from '@/lib/bcrypt'
import { generateToken, verifyToken } from '@/lib/jwt'

export const register = async (req: Request, res: Response) => {
  try {
    const safeParse = registerSchema.safeParse(req.body)
    if (!safeParse.success) {
      return sendValidationError(res, 'Invalid registration data', safeParse.error.errors)
    }

    const { phoneNumber, name, email, password } = safeParse.data

    const existingUser = await db.user.findFirst({
      where: {
        OR: [{ phoneNumber }, { email }],
      },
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

    sendSuccessResponse(res, newUser, 'Register succesfully. Please verify your email.')
  } catch (error) {
    console.error('Register error:', error)
    sendForbiddenResponse(res, 'Registration failed')
  }
}

export const login = async (req: Request, res: Response) => {
  try {
    const safeParse = loginSchema.safeParse(req.body)
    if (!safeParse.success) {
      return sendValidationError(res, 'Invalid credentials', safeParse.error.errors)
    }

    const { phoneNumber, password } = safeParse.data

    const user = await db.user.findUnique({
      where: { phoneNumber },
    })
    if (!user) return sendUnauthorizedResponse(res, 'Invalid credentials')

    const isPasswordValid = await comparePasswords(password, user.password)
    if (!isPasswordValid) return sendUnauthorizedResponse(res, 'Invalid credentials')

    if (!user.isVerified) {
      return sendForbiddenResponse(res, 'Please verify your email')
    }

    const accessToken = generateToken({ id: user.id }, '15m')
    const refreshToken = generateToken({ id: user.id }, '30d')
    const data = {
      accessToken,
      refreshToken,
    }

    sendSuccessResponse(res, data, 'Login successfully')
  } catch (error) {
    console.error('Login error:', error)
    sendUnauthorizedResponse(res, 'Invalid credentials')
  }
}

export const refreshToken = async (req: Request, res: Response) => {
  try {
    const safeParse = refreshTokenSchema.safeParse(req.body)
    if (!safeParse.success) {
      return sendValidationError(res, 'Invalid refresh token', safeParse.error.errors)
    }

    const { refreshToken } = safeParse.data

    // Verify the refresh token
    const decodedToken = verifyToken(refreshToken)
    if (!decodedToken || !decodedToken.id) {
      return sendUnauthorizedResponse(res, 'Invalid refresh token')
    }

    // Get the user associated with the token
    const user = await db.user.findUnique({
      where: { id: decodedToken.id },
    })

    if (!user || !user.isVerified) {
      return sendUnauthorizedResponse(res, 'Invalid refresh token')
    }

    // Generate new tokens
    const accessToken = generateToken({ id: user.id }, '15m')
    const newRefreshToken = generateToken({ id: user.id }, '30d')

    sendSuccessResponse(
      res,
      {
        accessToken,
        refreshToken: newRefreshToken,
      },
      'Token refreshed successfully'
    )
  } catch (error) {
    console.error('Refresh token error:', error)
    sendUnauthorizedResponse(res, 'Invalid refresh token')
  }
}
