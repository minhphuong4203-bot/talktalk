'use server'

import http from '@/lib/http'
import { revalidateTag } from 'next/cache'
import { ApiMessageResponse, ConversationResponse, ConversationsResponse } from '@/types'
import { CreateGroupSchemaType } from '@/schemas/auth'

export const createConversation = async (receiveId: number) => {
  const { payload } = await http.post<ConversationResponse>('/conversations/new', JSON.stringify({ receiveId }))
  revalidateTag('/chat')
  return payload
}

export const createGroupConversation = async (values: CreateGroupSchemaType) => {
  const { payload } = await http.post<ConversationResponse>('/conversations/new', JSON.stringify(values))
  revalidateTag('/chat')
  return payload
}

export const getConversations = async () => {
  const { payload } = await http.get<ConversationsResponse>('/conversations/me')
  return payload
}

export const getConversationById = async (conversationId: number) => {
  const { payload } = await http.get<ConversationResponse>(
    `/conversations/${conversationId}`,
    { next: { tags: [`conversation-${conversationId}`] } }
  )
  return payload
}

export const deleteConversation = async (conversationId: number) => {
  const { payload } = await http.delete<ApiMessageResponse>(`/conversations/${conversationId}`)
  revalidateTag('/chat')
  return payload
}
