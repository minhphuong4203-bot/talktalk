'use server'

import http from '@/lib/http'

export const getConversations = async () => {
  const { payload } = await http.get('/conversations')
  return payload
}