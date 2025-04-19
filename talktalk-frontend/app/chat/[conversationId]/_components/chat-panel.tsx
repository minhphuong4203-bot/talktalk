'use client'

import { MessageForm } from '@/app/chat/[conversationId]/_components/message-form'
import { useSendMessage } from '@/hooks/use-send-message'
import { useSocket } from '@/hooks/use-socket'
import { Conversation, Message, MessageAttachmentType, MessagesResponse, User } from '@/types'
import { useEffect, useRef, useState } from 'react'
import { ChatPanelHeader } from '@/app/chat/[conversationId]/_components/chat-panel-header'
import { ChatPanelContent } from '@/app/chat/[conversationId]/_components/chat-panel-content'

interface ChatPanelProps {
  conversationId: number
  user: User
  conversation: Conversation
  listMessages: MessagesResponse
  accessToken: string
}

export function ChatPanel({
  conversationId,
  user,
  conversation,
  listMessages,
  accessToken,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>(listMessages?.data?.messages || [])
  const [isTyping, setIsTyping] = useState(false)
  const [typingUserId, setTypingUserId] = useState<number | null>(null)
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const { socket, isConnected } = useSocket({
    accessToken,
    enabled: !!accessToken,
  })

  const { sendMessage } = useSendMessage({
    socket,
    onMessageSent: message => {
      setMessages(prev => [...prev, message])
    },
  })

  useEffect(() => {
    if (!socket || !isConnected) return

    socket.emit('read_messages', { conversationId })

    const handleNewMessage = (message: Message) => {
      if (message.conversationId === conversationId) {
        setMessages(prev => [...prev, message])

        socket.emit('read_messages', { conversationId })
      }
    }

    const handleTyping = (data: { conversationId: number; userId: number; isTyping: boolean }) => {
      if (data.conversationId === conversationId && data.userId !== user.id) {
        setIsTyping(data.isTyping)
        setTypingUserId(data.isTyping ? data.userId : null)
      }
    }

    const handleMessagesRead = (data: { conversationId: number; userId: number }) => {
      if (data.conversationId === conversationId && data.userId !== user.id) {
        setMessages(prev =>
          prev.map(message =>
            message.senderId === user.id && message.receiverId === data.userId
              ? { ...message, isRead: true }
              : message
          )
        )
      }
    }

    const handleMessageUnsent = (data: { messageId: number; conversationId: number }) => {
      if (data.conversationId === conversationId) {
        setMessages(prev =>
          prev.map(message =>
            message.id === data.messageId ? { ...message, isDeleted: true } : message
          )
        )
      }
    }

    const handleMessageDeleted = (data: { messageId: number; conversationId: number }) => {
      if (data.conversationId === conversationId) {
        setMessages(prev => prev.filter(message => message.id !== data.messageId))
      }
    }

    const handleMessageDeletedForSender = (data: {
      messageId: number
      conversationId: number
      userId: number
    }) => {
      if (data.conversationId === conversationId && data.userId === user.id) {
        setMessages(prev => prev.filter(message => message.id !== data.messageId))
      }
    }

    const handleMessageDeletedForReceiver = (data: {
      messageId: number
      conversationId: number
      userId: number
    }) => {
      if (data.conversationId === conversationId && data.userId === user.id) {
        setMessages(prev => prev.filter(message => message.id !== data.messageId))
      }
    }

    socket.on('new_message', handleNewMessage)
    socket.on('user_typing', handleTyping)
    socket.on('messages_read', handleMessagesRead)
    socket.on('message_unsent', handleMessageUnsent)
    socket.on('message_deleted', handleMessageDeleted)
    socket.on('message_deleted_for_sender', handleMessageDeletedForSender)
    socket.on('message_deleted_for_receiver', handleMessageDeletedForReceiver)

    return () => {
      socket.off('new_message', handleNewMessage)
      socket.off('user_typing', handleTyping)
      socket.off('messages_read', handleMessagesRead)
      socket.off('message_unsent', handleMessageUnsent)
      socket.off('message_deleted', handleMessageDeleted)
      socket.off('message_deleted_for_sender', handleMessageDeletedForSender)
      socket.off('message_deleted_for_receiver', handleMessageDeletedForReceiver)
    }
  }, [socket, isConnected, conversationId, user.id])

  // Handle typing indicator
  const handleTypingIndicator = (isCurrentlyTyping: boolean) => {
    if (!socket || !isConnected) return

    socket.emit('typing', {
      conversationId,
      isTyping: isCurrentlyTyping,
    })
  }

  const handleInputChange = () => {
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    handleTypingIndicator(true)

    typingTimeoutRef.current = setTimeout(() => {
      handleTypingIndicator(false)
    }, 2000)
  }

  // Updated: Extract other participant - participants are of type ConversationParticipant, not User
  // We need to find the participant whose userId is not the current user's id
  const otherParticipant = conversation?.participants?.find(
    p => p.userId !== user.id
  )

  const handleSendMessage = async ({
    content,
    conversationId,
    mediaAttachments,
  }: {
    content: string
    conversationId: number
    mediaAttachments?: MessageAttachmentType[]
  }) => {
    try {
      if (!otherParticipant) {
        console.error('Cannot send message: recipient information is missing')
        return
      }

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
        handleTypingIndicator(false)
      }

      await sendMessage({
        content,
        conversationId,
        receiverId: otherParticipant.userId, // Use userId instead of id
        mediaAttachments,
      })
    } catch (error) {
      console.error('Error sending message:', error)
    }
  }

  return (
    <div className='flex flex-col h-screen'>
      <ChatPanelHeader conversation={conversation} otherParticipant={otherParticipant} />

      <div className='flex-1 overflow-hidden'>
        <ChatPanelContent messages={messages} isTyping={isTyping} user={user} />
      </div>

      <div className='shrink-0'>
        <MessageForm 
          onInputChange={handleInputChange} 
          handleSendMessage={handleSendMessage}
          conversationId={Number(conversationId)} // Pass the conversationId as a number
        />
      </div>
    </div>
  )
}
