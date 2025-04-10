'use server'

import http from '@/lib/http'
import { FriendResponse } from '@/types'

type FriendStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED'

export async function changeFriendStatus(requestId: number, status: FriendStatus) {
  const { payload } = await http.patch<FriendResponse>(
    `/users/friend/status`,
    JSON.stringify({ requestId, status })
  )
  return payload
}

export async function addFriend(friendId: number) {
  const { payload } = await http.post<FriendResponse>(
    `/users/friend/add`,
    JSON.stringify({ friendId })
  )
  return payload
}
