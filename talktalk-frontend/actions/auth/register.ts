'use server'

import http from '@/lib/http'
import { UserResponse } from '@/types'
import { RegisterSchemaType } from '@/schemas/auth'
import { sendEmailOTP } from '@/actions/auth/verify-otp'

export const register = async (data: RegisterSchemaType) => {
  const { payload } = await http.post<UserResponse>(`/auth/register`, JSON.stringify(data), {
    noAuth: true,
  })

  await sendEmailOTP(data.email)

  return payload
}
