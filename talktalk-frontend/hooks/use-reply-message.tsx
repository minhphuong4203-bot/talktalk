'use client'

import { Message } from '@/types'
import { createContext, useContext, useState, ReactNode } from 'react'

type ReplyMessageContextType = {
  replyTo: Message | null
  setReplyTo: (message: Message | null) => void
}

const ReplyMessageContext = createContext<ReplyMessageContextType | undefined>(undefined)

export function ReplyMessageProvider({ children }: { children: ReactNode }) {
  const [replyTo, setReplyTo] = useState<Message | null>(null)

  return (
    <ReplyMessageContext.Provider value={{ replyTo, setReplyTo }}>
      {children}
    </ReplyMessageContext.Provider>
  )
}

export function useReplyMessage() {
  const context = useContext(ReplyMessageContext)
  if (context === undefined) {
    throw new Error('useReplyMessage must be used within a ReplyMessageProvider')
  }
  return context
}