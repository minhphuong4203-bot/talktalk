'use server'

import { VerifyEmailSchemaType } from '@/schemas/auth'
import http from '@/lib/http'
import { MessageResponse } from '@/types'

export const sendEmailOTP = async (email: string) => {
  await http.post<MessageResponse>(
    `/users/profile/send-email-verify`,
    JSON.stringify({
      email,
    }),
    {
      noAuth: true,
    }
  )
}

export const verifyOTP = async (data: VerifyEmailSchemaType) => {
  const { payload } = await http.post<MessageResponse>(
    `/users/profile/verify-otp`,
    JSON.stringify(data),
    {
      noAuth: true,
    }
  )

  return payload
}
