'use server'

import { VerifyEmailSchemaType } from '@/schemas/auth'
import http from '@/lib/http'
import { MessageResponse } from '@/types'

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
