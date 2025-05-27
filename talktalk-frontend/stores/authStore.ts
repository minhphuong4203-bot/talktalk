import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type AuthStoreState = {
  accessToken: string
  setAccessToken: (token: string) => void
  clearAccessToken: () => void
  syncTokenFromCookies: () => void
}

export const useAuthStore = create<AuthStoreState>()(
  persist(
    (set, get) => ({
      accessToken: '',
      setAccessToken: (token: string) => set({ accessToken: token }),
      clearAccessToken: () => set({ accessToken: '' }),
      syncTokenFromCookies: () => {
        if (typeof window !== 'undefined') {
          // Get token from cookies if available
          const tokenFromCookie = document.cookie
            .split('; ')
            .find(row => row.startsWith('accessToken='))
            ?.split('=')[1]
          
          if (tokenFromCookie && tokenFromCookie !== get().accessToken) {
            set({ accessToken: tokenFromCookie })
          }
        }
      },
    }),
    {
      name: 'auth-storage',
    }
  )
) 