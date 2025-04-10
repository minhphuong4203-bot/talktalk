import { Message, User } from '@/types'

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

export interface Conversation {
  id: number
  name: string | null
  avatar: string | null
  isGroup: boolean
  createdAt: Date
  updatedAt: Date
  participants: User[]
  lastMessageId: number | null
  lastMessage: Message | null
}

export interface ConversationResponse extends ApiResponse<Conversation> {}
export interface ConversationsResponse extends ApiResponse<Conversation[]> {}

