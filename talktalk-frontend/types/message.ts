export interface Message {
  id: number
  content: string
  senderId: number
  receiverId: number
  conversationId: number
  likeCount: number
  mediaAttachments: MediaAttachment[]
  isRead: boolean
  isDeleted: boolean
  isEdited: boolean
  deletedAt: Date | null
  editedAt: Date | null
  createdAt: Date
  updatedAt: Date
  replyToId: number | null
}

export interface MediaAttachment {
  id: number
  messageId: number
  url: string
  thumbnailUrl: string | null
  fileName: string
  fileType: string
  fileSize: number
}
