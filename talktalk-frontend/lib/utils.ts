import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, isToday, isYesterday } from 'date-fns'
import { Conversation } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const formatMessageTime = (time: Date) => {
  if (isToday(time)) {
    // Use either HH:mm (24-hour format) or h:mm a (12-hour format with AM/PM)
    return format(time, 'h:mm a')
  } else if (isYesterday(time)) {
    return 'Yesterday'
  } else {
    return format(time, 'dd/MM/yyyy')
  }
}

export const countUnreadMessages = (conversation: Conversation, currentUserId: number) => {
  return conversation.messages.filter(
    message => message.receiverId === currentUserId && !message.isRead
  ).length
}
