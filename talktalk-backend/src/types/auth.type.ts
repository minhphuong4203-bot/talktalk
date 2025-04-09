import { Request } from 'express'

export interface CustomRequest extends Request {
  userId?: number
}

export interface CustomEmailRequest extends Request {
  body: {
    email: string
  }
}

export interface CustomOTPRequest extends Request {
  body: {
    OTP: string
  }
}
