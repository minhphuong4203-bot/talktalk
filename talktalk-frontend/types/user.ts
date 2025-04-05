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