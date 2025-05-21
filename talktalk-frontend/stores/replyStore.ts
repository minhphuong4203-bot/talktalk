import { create } from 'zustand'
import type { Message } from '@/types'

type ReplyStoreState = {
  replyTo: Message | null
  setReplyTo: (message: Message | null) => void
  clearReplyTo: () => void
}

export const useReplyStore = create<ReplyStoreState>()((set) => ({
  replyTo: null,
  setReplyTo: (message: Message | null) => set({ replyTo: message }),
  clearReplyTo: () => set({ replyTo: null }),
})) 