import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type OtpStoreState = {
  email: string
  setEmail: (email: string) => void
  resetEmail: () => void
}

export const useOtpStore = create<OtpStoreState>()(
  persist(
    set => ({
      email: '',
      setEmail: (email: string) => set({ email }),
      resetEmail: () => set({ email: '' }),
    }),
    {
      name: 'otp-storage',
    }
  )
)
