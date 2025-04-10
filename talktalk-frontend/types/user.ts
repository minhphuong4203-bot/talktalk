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

export interface UserResponse {
  success: boolean
  message?: string
  data: User
}
