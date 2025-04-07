'use server'

import http from '@/lib/http'
import { UserResponse } from '@/types'

export async function getMyInfo() {
  const { payload } = await http.get<UserResponse>('/users/me')
  return payload
}
