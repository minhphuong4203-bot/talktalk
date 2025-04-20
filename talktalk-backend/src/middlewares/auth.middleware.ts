import { NextFunction, Response } from 'express'
import { TokenExpiredError } from 'jsonwebtoken'

import { db } from '@/lib/db'
import { verifyToken } from '@/lib/jwt'
import { sendBadRequestResponse, sendUnauthorizedResponse } from '@/utils/apiResponse'
import { CustomRequest } from '@/types/auth.type'

const protectAuth = async (req: CustomRequest, res: Response, next: NextFunction) => {
  try {
    const accessToken = req.header('Authorization')?.replace('Bearer ', '')

    if (!accessToken) {
      return sendBadRequestResponse(res, 'Access token is missing')
    }

    try {
      const decoded = verifyToken(accessToken)

      if (!decoded) {
        return sendUnauthorizedResponse(res, 'Invalid token')
      }

      const user = await db.user.findUnique({
        where: {
          id: decoded.id,
        },
      })

      if (!user) {
        return sendUnauthorizedResponse(res, 'User not found')
      }

      req.userId = user.id
      next()
    } catch (tokenError) {
      if (tokenError instanceof TokenExpiredError) {
        return sendUnauthorizedResponse(res, 'Access token has expired')
      }
      return sendUnauthorizedResponse(res, 'Invalid token')
    }
  } catch (error: unknown) {
    next(error)
  }
}

export { protectAuth }
