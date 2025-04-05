'use server'

import http from '@/lib/http'
import { TokenResponse } from '@/types'
import { RegisterSchemaType } from '@/schemas/auth'
import { setTokenToCookies } from '@/lib/cookies'

export const register = async (data: RegisterSchemaType) => {
  const { payload } = await http.post<TokenResponse>(`/auth/register`, JSON.stringify(data), {
    noAuth: true,
  })

  if (payload.success) {
    await setTokenToCookies(payload.data.accessToken, payload.data.refreshToken)
  }

  return payload
}
