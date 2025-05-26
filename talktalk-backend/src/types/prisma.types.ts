export enum ParticipantRole {
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
}

export enum FriendRequestStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
}

export interface User {
  id: number
  phoneNumber: string
  email: string
  name: string
  password: string
  avatar?: string | null
  bio?: string | null
  createdAt: Date
  updatedAt: Date
  isVerified: boolean
  participations?: ConversationParticipant[]
  sentMessages?: Message[]
  sentFriendRequests?: FriendRequest[]
  receivedFriendRequests?: FriendRequest[]
  messageUserStates?: MessageUserState[]
  conversations?: Conversation[]
}

export interface Conversation {
  id: number
  name?: string | null
  avatar?: string | null
  isGroup: boolean
  createdAt: Date
  updatedAt: Date
  lastMessageId?: number | null
  ownerId: number
  messages?: Message[]
  participants?: ConversationParticipant[]
  lastMessage?: Message | null
  owner?: User
}

export interface ConversationParticipant {
  userId: number
  conversationId: number
  role: ParticipantRole
  joinedAt: Date
  user?: User
  conversation?: Conversation
}

export interface Message {
  id: number
  content: string
  senderId: number
  conversationId: number
  type: MessageType
  likeCount: number
  isRead: boolean
  mediaAttachments?: MessageAttachment[]
  isDeleted: boolean
  isEdited: boolean
  isForwarded: boolean
  originalMessageId?: number | null
  deletedAt?: Date | null
  editedAt?: Date | null
  createdAt: Date
  updatedAt: Date
  replyToId?: number | null
  conversation?: Conversation
  sender?: User
  replies?: Message[]
  replyTo?: Message | null
  lastMessage?: Conversation[]
  userStates?: MessageUserState[]
}

export interface MessageUserState {
  messageId: number
  userId: number
  isDeletedForUser: boolean
  createdAt: Date
  updatedAt: Date
  message?: Message
  user?: User
}

export interface MessageAttachment {
  id: number
  messageId: number
  url: string
  thumbnailUrl?: string | null
  fileName?: string | null
  fileType?: string | null
  fileSize?: number | null
  message?: Message
}

export interface FriendRequest {
  id: number
  senderId: number
  receiverId: number
  status: FriendRequestStatus
  createdAt: Date
  sender?: User
  receiver?: User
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
  THUMBSUP = 'THUMBSUP',
  THUMBSDOWN = 'THUMBSDOWN',
}

export interface MessageReaction {
  messageId: number
  userId: number
  type: ReactionType
  createdAt: Date
  message?: Message
  user?: User
}
