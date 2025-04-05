export interface User {
  id: number
  phoneNumber: string
  email: string
  name: string
  avatar: string | null
  bio: string | null
  createdAt: Date
  updatedAt: Date
}

export interface UserResponse {
  success: boolean
  data: User
}