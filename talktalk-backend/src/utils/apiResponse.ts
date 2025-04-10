import { Response } from 'express'
import HttpStatusCode from './HttpStatusCode'

interface SuccessResponse<T> {
  success: true
  message?: string
  data: T
}

interface ErrorResponse<T> {
  success: false
  message?: string
  error: {
    message: T
  }
}

// Success response with data
export const sendSuccessResponse = <T>(
  res: Response,
  data: T,
  message = 'Operation successful',
  status = HttpStatusCode.OK
): Response<SuccessResponse<T>> => {
  return res.status(status).json({ success: true, message, data })
}

// Success response without data (e.g., for delete operations)
export const sendSuccessNoDataResponse = (
  res: Response,
  message = 'Operation successful',
  status = HttpStatusCode.OK
): Response<SuccessResponse<null>> => {
  return res.status(status).json({ success: true, message })
}

// Error response
export const sendErrorResponse = <T>(
  res: Response,
  message = 'Internal Server Error',
  status = HttpStatusCode.INTERNAL_SERVER_ERROR
): Response<ErrorResponse<T>> => {
  return res.status(status).json({ success: false, message })
}

// Not Found response
export const sendNotFoundResponse = <T>(
  res: Response,
  message = 'Not Found',
  status = HttpStatusCode.NOT_FOUND
): Response<ErrorResponse<T>> => {
  return res.status(status).json({ success: false, message })
}

// Validation Error response
export const sendValidationError = <T>(
  res: Response,
  message: string,
  errors: T[],
  status = HttpStatusCode.BAD_REQUEST
): Response<ErrorResponse<T>> => {
  return res.status(status).json({
    success: false,
    error: {
      message: message,
      errors: errors,
    },
  })
}

// Unauthorized response
export const sendUnauthorizedResponse = <T>(
  res: Response,
  message = 'Unauthorized',
  status = HttpStatusCode.UNAUTHORIZED
): Response<ErrorResponse<T>> => {
  return res.status(status).json({ success: false, message })
}

// Forbidden response
export const sendForbiddenResponse = <T>(
  res: Response,
  message = 'Forbidden',
  status = HttpStatusCode.FORBIDDEN
): Response<ErrorResponse<T>> => {
  return res.status(status).json({ success: false, message })
}

// Bad Request response
export const sendBadRequestResponse = <T>(
  res: Response,
  message = 'Bad Request',
  status = HttpStatusCode.BAD_REQUEST
): Response<ErrorResponse<T>> => {
  return res.status(status).json({ success: false, message })
}
