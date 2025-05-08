import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type AuthStoreState = {
  accessToken: string
  setAccessToken: (token: string) => void
  clearAccessToken: () => void
}

export const useAuthStore = create<AuthStoreState>()(
  persist(
    (set) => ({
      accessToken: '',
      setAccessToken: (token: string) => set({ accessToken: token }),
      clearAccessToken: () => set({ accessToken: '' }),
    }),
    {
      name: 'auth-storage',
    }
  )
) 