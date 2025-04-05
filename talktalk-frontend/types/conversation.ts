import { User, Message } from '@/types'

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
