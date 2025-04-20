'use server'

import http from '@/lib/http'
import { FriendResponse, FriendsResponse, UsersResponse } from '@/types'
import { revalidateTag } from 'next/cache'

type FriendStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED'

export async function changeFriendStatus(requestId: number, status: FriendStatus) {
  const { payload } = await http.patch<FriendResponse>(
    `/users/friend/status`,
    JSON.stringify({ requestId, status })
  )
  revalidateTag('/chat')
  return payload
}

export async function addFriend(friendId: number) {
  const { payload } = await http.post<FriendResponse>(
    `/users/friend/add`,
    JSON.stringify({ friendId })
  )
  return payload
}

export async function getFriendRequests() {
  const { payload } = await http.get<FriendsResponse>('/users/friend/requests')
  return payload
}

export async function deleteFriendRequest(requestId: number) {
  const { payload } = await http.delete<FriendResponse>(`/users/friend/delete/${requestId}`)
  revalidateTag('/chat')
  return payload
}

export async function getMyFriends() {
  const { payload } = await http.get<UsersResponse>('/users/friends/me')
  return payload
}
