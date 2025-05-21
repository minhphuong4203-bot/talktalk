'use server'

import { ProfileSchemaType } from '@/app/chat/_components/user-profile-form'
import http from '@/lib/http'
import { ApiMessageResponse, UserResponse } from '@/types'
import { revalidateTag } from 'next/cache'
import { ChangePasswordSchemaType, ResetPasswordSchemaType } from '@/schemas/auth'

export async function getMyInfo() {
  const { payload } = await http.get<UserResponse>('/users/me')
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
  revalidateTag('/chat')
  return payload
}

export async function updatePassword(data: ChangePasswordSchemaType) {
  const { payload } = await http.patch<ApiMessageResponse>(
    '/users/profile/password',
    JSON.stringify(data)
  )
  return payload
}

export async function resetPassword(data: ResetPasswordSchemaType) {
  const { payload } = await http.patch<ApiMessageResponse>(
    '/users/profile/reset-password',
    JSON.stringify(data)
  )
  return payload
}

export async function getUserByPhone(phone: string) {
  const { payload } = await http.get<UserResponse>(`/users/phone/${phone}`)
  return payload
}

/**
 * Leave a group conversation
 * @param conversationId The ID of the conversation/group to leave
 * @returns API response with success status
 */
export async function leaveGroup(conversationId: number) {
  const { payload } = await http.post<{ success: boolean; message: string }>(
    `/users/group/leave/${conversationId}`,
    JSON.stringify({})
  )
  revalidateTag('/chat')
  return payload
}
