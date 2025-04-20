import { Message, User } from '@/types'

interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
}

// Define ConversationParticipant to match your Prisma schema
export interface ConversationParticipant {
  userId: number
  conversationId: number
  role: 'OWNER' | 'ADMIN' | 'MEMBER'
  joinedAt: Date
  user: User
}

export interface Conversation {
  id: number
  name: string | null
  avatar: string | null
  isGroup: boolean
  createdAt: Date
  updatedAt: Date
  participants: ConversationParticipant[]
  lastMessageId: number | null
  lastMessage: Message | null
  messages: Message[] // Added this property to match the data being used
  ownerId: number
}

export interface ConversationResponse extends ApiResponse<Conversation> {}
export interface ConversationsResponse extends ApiResponse<Conversation[]> {}
