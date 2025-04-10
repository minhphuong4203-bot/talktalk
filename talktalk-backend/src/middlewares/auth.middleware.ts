import { NextFunction, Response } from 'express'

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

    const decoded = verifyToken(accessToken)

    if (!decoded) {
      return sendUnauthorizedResponse(res)
    }

    const user = await db.user.findUnique({
      where: {
        id: decoded.id,
      },
    })

    if (!user) {
      return sendUnauthorizedResponse(res)
    }

    req.userId = user.id

    next()
  } catch (error: unknown) {
    next(error)
  }
}

export { protectAuth }
