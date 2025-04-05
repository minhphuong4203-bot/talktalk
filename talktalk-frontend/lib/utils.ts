import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, isToday, isYesterday } from 'date-fns'
import { Conversation } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const formatMessageTime = (time: Date) => {
  if (isToday(time)) {
    return format(time, 'HH:mm a')
  } else if (isYesterday(time)) {
    return format(time, 'Yesterday')
  } else {
    return format(time, 'dd/MM/yyyy')
  }
}

export const countUnreadMessages = (conversation: Conversation, currentUserId: number) => {
  return conversation.messages.filter(
    message => message.receiverId === currentUserId && !message.isRead
  ).length
}
