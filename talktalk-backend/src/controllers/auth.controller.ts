import { Request, Response } from 'express'
import {
  sendUnauthorizedResponse,
  sendForbiddenResponse,
  sendSuccessResponse,
} from '@/utils/apiResponse'

export const register = async (req: Request, res: Response) => {
  try {
    const data = {
      accessToken: '123123123',
      refreshToken: 'zxczxczcx',
    }

    sendSuccessResponse(res, data)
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
