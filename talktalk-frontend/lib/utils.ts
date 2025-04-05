import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, isToday, isYesterday } from 'date-fns'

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

export const countUnreadMessages = (conversation: any, currentUserId: number) => {
  return conversation.messages.filter(
    (message: any) => message.receiverId === currentUserId && !message.isRead
  ).length
}
