import { db } from '@/lib/db'
import { verifyToken } from '@/lib/jwt'
import { sendBadRequestResponse } from '@/utils/apiResponse'
import { NextFunction, Request, Response } from 'express'

export interface AuthRequest extends Request {
  user?: {
    id: string
  }
}

const protectAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Get access token from header
    const accessToken = req.header('Authorization')?.replace('Bearer ', '')

    if (!accessToken) {
      return sendBadRequestResponse(res, 'Unauthorized - you need to login')
    }

    const decoded = verifyToken(accessToken)

    const user = await db.user.findUnique({
      where: {
        id: decoded.id,
      },
    })

    if (!user) {
      return sendBadRequestResponse(res, 'Unauthorized - you need to login')
    }

    // req.user = { id: user.id }

    next()
  } catch (error: unknown) {
    next(error)
  }
}

export { protectAuth }
