export interface TokenResponse {
  success: boolean
  message?: string
  data: {
    accessToken: string
    refreshToken: string
  }
}

export interface ApiMessageResponse {
  success: boolean
  message: string
}
