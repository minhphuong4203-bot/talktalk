import { User, Message } from '@/types'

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
  lastMessageId: number | null
  participants: User[]
  messages: Message[]
}

export interface ConversationResponse extends ApiResponse<Conversation> {}
export interface ConversationsResponse extends ApiResponse<Conversation[]> {}

