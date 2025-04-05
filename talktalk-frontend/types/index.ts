export interface User {
  id: number
  phoneNumber: string
  email: string
  name: string
  password: string
  avatar: string | null
  bio: string | null
  createdAt: Date
  updatedAt: Date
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

export interface Message {
  id: number
  content: string
  senderId: number
  receiverId: number
  conversationId: number
  likeCount: number
  isRead: boolean
  mediaAttachments: MediaAttachment[]
  isDeleted: boolean
  isEdited: boolean
  deletedAt: Date | null
  editedAt: Date | null
  createdAt: Date
  updatedAt: Date
  replyToId: number | null
}

export interface Conversation {
  id: number
  name: string | null
  avatar: string | null
  isGroup: boolean
  createdAt: Date
  updatedAt: Date
  lastMessageId: number | null
  participants: User[]
  messages: Message[]
}
