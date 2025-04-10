'use server'

import http from '@/lib/http'
import { MessageResponse, UserResponse } from '@/types'
import { RegisterSchemaType } from '@/schemas/auth'

export const register = async (data: RegisterSchemaType) => {
  const { payload } = await http.post<UserResponse>(`/auth/register`, JSON.stringify(data), {
    noAuth: true,
  })

  await http.post<MessageResponse>(
    `/users/profile/send-email-verify`,
    JSON.stringify({
      email: data.email,
    }),
    {
      noAuth: true,
    }
  )

  return payload
}
