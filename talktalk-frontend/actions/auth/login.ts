'use server'

import http from '@/lib/http'
import { LoginSchemaType } from '@/schemas/auth'
import { TokenResponse } from '@/types'
import { setTokenToCookies } from '@/lib/cookies'

export const login = async (data: LoginSchemaType): Promise<TokenResponse> => {
  const { payload } = await http.post<TokenResponse>(`/auth/login`, JSON.stringify(data), {
    noAuth: true,
  })

  if (payload.success) {
    await setTokenToCookies(payload.data.accessToken, payload.data.refreshToken)
  }

  return payload
}
