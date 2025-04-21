'use server'

import http from '@/lib/http'
import { revalidateTag } from 'next/cache'
import { ApiMessageResponse, ConversationResponse, ConversationsResponse } from '@/types'
import { CreateGroupSchemaType } from '@/schemas/auth'

export const createConversation = async (participantIds: number | number[]) => {
  const participantsArray = Array.isArray(participantIds) ? participantIds : [participantIds];
  
  const { payload } = await http.post<ConversationResponse>(
    '/conversations/new', 
    JSON.stringify({ participantIds: participantsArray })
  )
  revalidateTag('/chat')
  return payload
}

export const createGroupConversation = async (values: CreateGroupSchemaType) => {
  const { payload } = await http.post<ConversationResponse>(
    '/conversations/new',
    JSON.stringify(values)
  )
  revalidateTag('/chat')
  return payload
}

export const getConversations = async () => {
  const { payload } = await http.get<ConversationsResponse>('/conversations/me')
  return payload
}

export const getConversationById = async (conversationId: number) => {
  const { payload } = await http.get<ConversationResponse>(`/conversations/${conversationId}`, {
    next: { tags: [`conversation-${conversationId}`] },
  })
  return payload
}

export const deleteConversation = async (conversationId: number) => {
  const { payload } = await http.delete<ApiMessageResponse>(`/conversations/${conversationId}`)
  revalidateTag('/chat')
  return payload
}

// Updated to use http utility for file upload
export const updateGroupConversation = async (formData: FormData) => {
  try {
    // Use the http utility which already has the correct API URL and auth headers
    const { payload } = await http.post<ApiMessageResponse>(
      '/conversations/group/update',
      formData,
      { isFileUpload: true } // This flag ensures proper headers for file upload
    )

    // Revalidate the conversation data
    const conversationId = formData.get('conversationId')
    if (conversationId) {
      revalidateTag(`conversation-${conversationId}`)
      revalidateTag('/chat')
    }

    return payload
  } catch (error) {
    console.error('Error updating conversation:', error)
    throw error
  }
}

export const changeUserRole = async (conversationId: number, targetUserId: number, newRole: string) => {
  try {
    const { payload } = await http.post<ApiMessageResponse>(
      '/conversations/group/change-role',
      JSON.stringify({ 
        conversationId, 
        targetUserId, 
        newRole 
      })
    )
    
    // Revalidate conversation data
    revalidateTag(`conversation-${conversationId}`)
    revalidateTag('/chat')
    
    return payload
  } catch (error) {
    console.error('Error changing user role:', error)
    throw error
  }
}

export const addUserToGroup = async (conversationId: number, userIdToAdd: number) => {
  try {
    const { payload } = await http.post<ApiMessageResponse>(
      '/conversations/group/add-user',
      JSON.stringify({ 
        conversationId, 
        userIdToAdd
      })
    )
    
    // Revalidate conversation data
    revalidateTag(`conversation-${conversationId}`)
    revalidateTag('/chat')
    
    return payload
  } catch (error) {
    console.error('Error adding user to group:', error)
    throw error
  }
}

export const removeUserFromGroup = async (conversationId: number, userIdToRemove: number) => {
  try {
    const { payload } = await http.post<ApiMessageResponse>(
      '/conversations/group/remove-user',
      JSON.stringify({ 
        conversationId, 
        userIdToRemove
      })
    )
    
    // Revalidate conversation data
    revalidateTag(`conversation-${conversationId}`)
    revalidateTag('/chat')
    
    return payload
  } catch (error) {
    console.error('Error removing user from group:', error)
    throw error
  }
}
