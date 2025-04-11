interface ApiResponse<T> {
  success: boolean
  message?: string
  data: T
}

export interface User {
  id: number
  phoneNumber: string
  email: string
  name: string
  avatar: string | null
  bio: string | null
  isVerified: boolean
  createdAt: string
  updatedAt: string
}

export interface UserResponse extends ApiResponse<User> {}

export interface Friend {
  id: number
  senderId: number
  receiverId: number
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED'
  createdAt: string
  updatedAt: string
  sender: User
}

export interface FriendResponse extends ApiResponse<Friend> {}
export interface FriendsResponse extends ApiResponse<Friend[]> {}
