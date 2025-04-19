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
  conversationId: number // Add this parameter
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
 * Permanently delete a message - note that based on the backend implementation
 * this will likely need to be implemented in the backend first
 */
export async function deleteMessage(messageId: number) {
  // Since there's no dedicated "hard delete" endpoint in the backend yet,
  // we'll use the delete-sender endpoint which is closest in functionality
  const { payload } = await http.put<{ success: boolean; message: string }>(
    `/messages/delete/${messageId}`,
    JSON.stringify({})
  )
  revalidateTag('messages')
  return payload
}

/**
 * Delete a message from sender side only without removing it for receivers
 * @param messageId ID of the message to delete
 * @returns API response with success status and message
 */
export async function deleteSenderMessage(messageId: number) {
  const { payload } = await http.put<{ success: boolean; message: string }>(
    `/messages/delete/${messageId}`, // Fixed: using correct endpoint path
    JSON.stringify({})
  )
  revalidateTag('messages')
  return payload
}

/**
 * Delete a message from receiver side only without removing it for the sender
 * @param messageId ID of the message to delete
 * @returns API response with success status and message
 */
export async function deleteReceiverMessage(messageId: number) {
  const { payload } = await http.put<{ success: boolean; message: string }>(
    `/messages/delete-receiver/${messageId}`,
    JSON.stringify({})
  )
  revalidateTag('messages')
  return payload
}
