export interface TokenResponse {
  success: boolean
  message?: string
  data: {
    accessToken: string
    refreshToken: string
  }
}

export interface MessageResponse {
  success: boolean
  message: string
}
