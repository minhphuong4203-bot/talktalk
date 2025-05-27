export type MessageAttachmentType = {
  id: number
  url: string
  fileName: string
  fileType: string
  fileSize: number
  thumbnailUrl?: string
}

export enum MessageType {
  TEXT = 'TEXT',
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  AUDIO = 'AUDIO',
  FILE = 'FILE',
  SYSTEM = 'SYSTEM',
}

export enum ReactionType {
  LIKE = 'LIKE',
  LOVE = 'LOVE',
  HAHA = 'HAHA',
  WOW = 'WOW',
  SAD = 'SAD',
  ANGRY = 'ANGRY',
}

export type MessageReactions = {
  [key in ReactionType]?: number
}

export interface ReactionUser {
  id: number
  name: string
  avatar: string
}

export interface ReactionDetail {
  reactions: {
    [key in ReactionType]: ReactionUser[]
  }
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
  type?: MessageType
  mediaAttachments: MessageAttachmentType[]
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
  isForwarded?: boolean
  likeCount?: number
  reactions?: MessageReactions
  userReactions?: ReactionType[]
  isPinned?: boolean
  pinnedAt?: string
  pinnedBy?: number
  pinnedByUser?: {
    id: number
    name: string
    avatar: string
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
  data: MessageAttachmentType[]
  message?: string
}

export type SearchMessagesResponse = {
  success: boolean
  data: {
    messages: Message[]
    pagination: {
      page: number
      limit: number
      hasMore: boolean
      totalCount: number
      totalPages: number
    }
    searchQuery: string
  }
  message?: string
}
