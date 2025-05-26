'use server'

import http from '@/lib/http'
import { revalidateTag } from 'next/cache'
import {
  AttachmentResponse,
  MessageAttachmentType,
  MessageResponse,
  MessagesResponse,
  Message,
  SearchMessagesResponse,
} from '@/types'

export async function getMessagesByConversationId(
  conversationId: number,
  page: number = 1,
  limit: number = 50
) {
  const { payload } = await http.get<MessagesResponse>(
    `/messages/conversation/${conversationId}?page=${page}&limit=${limit}`,
    { next: { tags: ['messages'] } }
  )
  return payload
}

export async function uploadMultipleMessageAttachments(files: File[]) {
  const formData = new FormData()
  files.forEach(file => formData.append('files', file))

  const { payload } = await http.post<AttachmentResponse>(
    '/messages/upload-attachments',
    formData,
    {
      isFileUpload: true, // Add this flag to handle Content-Type properly
    }
  )
  return payload
}

export async function sendMessage(data: {
  conversationId: number
  content: string
  replyToId?: number
  mediaAttachments?: MessageAttachmentType[]
}) {
  const { payload } = await http.post<MessageResponse>('/messages/send', JSON.stringify(data))
  revalidateTag('messages')
  return payload
}

export async function forwardMessage(data: { messageId: number; conversationId: number }) {
  const { payload } = await http.post<MessageResponse>('/messages/forward', JSON.stringify(data))
  revalidateTag('messages')
  return payload
}

export async function unsendMessage(messageId: number) {
  const { payload } = await http.put<{ success: boolean; message: string }>(
    `/messages/unsend/${messageId}`,
    JSON.stringify({})
  )
  revalidateTag('messages')
  return payload
}

/**
 * Delete a message for the current user only
 * @param messageId ID of the message to delete
 * @returns API response with success status and message
 */
export async function deleteMessage(messageId: number) {
  const { payload } = await http.put<{ success: boolean; message: string }>(
    `/messages/delete/${messageId}`,
    JSON.stringify({})
  )
  revalidateTag('messages')
  return payload
}

/**
 * Delete a message permanently - NOTE: This function is not currently used in the UI
 * Only maintained for potential future use or admin functionality
 * 
 * @param messageId ID of the message to delete permanently
 * @returns API response with success status and message
 */
export async function deleteMessagePermanently(messageId: number) {
  const { payload } = await http.delete<{ success: boolean; message: string }>(
    `/messages/${messageId}`
  )
  revalidateTag('messages')
  return payload
}

/**
 * Delete a message for the current user who received this message (not the sender)
 * @param messageId ID of the message to delete for receiver
 * @returns API response with success status and message
 */
export async function deleteMessageForReceiver(messageId: number) {
  const { payload } = await http.put<{ success: boolean; message: string }>(
    `/messages/delete-receiver/${messageId}`,
    JSON.stringify({})
  )
  revalidateTag('messages')
  return payload
}

/**
 * Pin a message in a conversation
 * @param messageId ID of the message to pin
 * @returns API response with success status and pinned message data
 */
export async function pinMessage(messageId: number) {
  const { payload } = await http.put<MessageResponse>(
    `/messages/pin/${messageId}`,
    JSON.stringify({})
  )
  revalidateTag('messages')
  revalidateTag('pinned-messages')
  return payload
}

/**
 * Unpin a message in a conversation
 * @param messageId ID of the message to unpin
 * @returns API response with success status and unpinned message data
 */
export async function unpinMessage(messageId: number) {
  const { payload } = await http.put<MessageResponse>(
    `/messages/unpin/${messageId}`,
    JSON.stringify({})
  )
  revalidateTag('messages')
  revalidateTag('pinned-messages')
  return payload
}

/**
 * Get all pinned messages in a conversation
 * @param conversationId ID of the conversation
 * @returns API response with array of pinned messages
 */
export async function getPinnedMessages(conversationId: number) {
  const { payload } = await http.get<{ success: boolean; data: Message[] }>(
    `/messages/pinned/${conversationId}`,
    { next: { tags: ['pinned-messages'] } }
  )
  return payload
}

/**
 * Search for messages in a conversation or globally
 * @param query Search query string
 * @param conversationId (Optional) ID of the conversation to restrict search
 * @param page (Optional) Page number for paginated results
 * @param limit (Optional) Number of results per page
 * @returns API response with search results
 */
export async function searchMessages(
  query: string,
  conversationId?: number,
  page: number = 1,
  limit: number = 20
) {
  const params = new URLSearchParams({
    q: query,
    page: page.toString(),
    limit: limit.toString(),
  })

  if (conversationId) {
    params.append('conversationId', conversationId.toString())
  }

  const { payload } = await http.get<SearchMessagesResponse>(
    `/messages/search?${params.toString()}`,
    { next: { tags: ['messages'] } }
  )
  return payload
}
