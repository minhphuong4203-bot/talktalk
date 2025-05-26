'use server'

import http from '@/lib/http'
import { ReactionResponse } from '@/types'
import { ReactionType } from '@/types/message'
import { revalidateTag } from 'next/cache'

/**
 * Add a reaction to a message
 * @param messageId ID of the message to react to
 * @param type Type of reaction (LIKE, LOVE, HAHA, WOW, SAD, ANGRY)
 * @returns API response with reaction details
 */
export async function addReaction(messageId: number, type: ReactionType) {
  const { payload } = await http.post<ReactionResponse>(
    '/reactions/add',
    JSON.stringify({ messageId, type })
  )
  revalidateTag('messages')
  return payload
}

/**
 * Delete a reaction from a message
 * @param messageId ID of the message to remove reaction from
 * @param type Type of reaction to remove
 * @returns API response with reaction details
 */
export async function deleteReaction(messageId: number, type: ReactionType) {
  const { payload } = await http.post<ReactionResponse>(
    '/reactions/delete',
    JSON.stringify({ messageId, type })
  )
  revalidateTag('messages')
  return payload
}

/**
 * Get all reactions for a message
 * @param messageId ID of the message to get reactions for
 * @param conversationId ID of the conversation the message belongs to
 * @returns API response with all reactions for the message
 */
export async function getMessageReactions(messageId: number, conversationId?: number) {
  const { payload } = await http.get<ReactionResponse>(
    `/reactions/${messageId}${conversationId ? `?conversationId=${conversationId}` : ''}`
  )
  return payload
}

/**
 * Toggle a like on a message (using the legacy like endpoint)
 * @param messageId ID of the message to like
 * @returns API response with like count and reactions
 */
export async function likeMessage(messageId: number) {
  const { payload } = await http.post<ReactionResponse>(`/messages/${messageId}/like`, JSON.stringify({}))
  revalidateTag('messages')
  return payload
}
