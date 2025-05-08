'use server'

import http from '@/lib/http'
import { revalidateTag } from 'next/cache'
import {
  AttachmentResponse,
  MessageAttachmentType,
  MessageResponse,
  MessagesResponse,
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
