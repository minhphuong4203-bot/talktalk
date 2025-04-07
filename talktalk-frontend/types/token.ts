export interface TokenResponse {
  success: boolean
  data: {
    accessToken: string
    refreshToken: string
  }
}
