export type MessageAttachment = {
  url: string
  fileName?: string
  fileType?: string
  fileSize?: number
  thumbnailUrl?: string
}

export type Message = {
  id: number
  content: string
  senderId: number
  receiverId: number
  conversationId: number
  createdAt: string
  updatedAt: string
  isRead: boolean
  isDeleted: boolean
  isEdited: boolean
  isForwarded?: boolean
  originalMessageId?: number
  mediaAttachments: MessageAttachment[]
  sender: {
    id: number
    name: string
    avatar: string
  }
  replyTo?: {
    id: number
    content: string
    senderId: number
  }
}

export type MessagesResponse = {
  success: boolean
  data: {
    messages: Message[]
    pagination: {
      page: number
      limit: number
      hasMore: boolean
    }
  }
  message?: string
}

export type MessageResponse = {
  success: boolean
  data: Message
  message?: string
}

export type AttachmentResponse = {
  success: boolean
  data: MessageAttachment[]
  message?: string
}
