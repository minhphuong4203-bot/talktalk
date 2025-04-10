'use server'

import { ProfileSchemaType } from '@/app/chat/_components/user-profile-form'
import http from '@/lib/http'
import { UserResponse } from '@/types'
import { revalidateTag } from 'next/cache'

export async function getMyInfo() {
  const { payload } = await http.get<UserResponse>('/users/me')
  console.log(payload)
  return payload
}

export async function updateMyInfo(data: ProfileSchemaType) {
  const { payload } = await http.put<UserResponse>('/users/update', JSON.stringify(data))
  revalidateTag('/chat')
  return payload
}

export async function updateAvatar(data: FormData) {
  const { payload } = await http.patch<UserResponse>('/users/profile/picture', data, {
    isFileUpload: true,
  })
  return payload
}
