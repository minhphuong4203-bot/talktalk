'use client'

import { MessageForm } from '@/app/chat/_components/message-form'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useSendMessage } from '@/hooks/use-send-message'
import { useSocket } from '@/hooks/use-socket'
import { cn, formatMessageTime } from '@/lib/utils'
import type { Conversation, Message, MessageAttachmentType, MessagesResponse, User } from '@/types'
import { Video } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MessageAttachmentView } from './message-attachment-view'
import { MessageBubble } from './message-bubble'

interface ChatPanelProps {
  conversationId: number
  user: User
  conversation?: Conversation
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
  const [loading, setLoading] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const [typingUserId, setTypingUserId] = useState<number | null>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Get the other participant (for direct messages)
  const otherParticipant = conversation?.participants?.find(p => p.id !== user.id)

  // Initialize socket connection
  const { socket, isConnected } = useSocket({
    accessToken,
    enabled: !!accessToken,
  })

  // Initialize send message hook with socket
  const { sendMessage } = useSendMessage({
    socket,
    onMessageSent: message => {
      // Add the new message to the messages list
      setMessages(prev => [...prev, message])
    },
  })

  // Set up socket event listeners
  useEffect(() => {
    if (!socket || !isConnected) return

    // Mark messages as read when entering a conversation
    socket.emit('read_messages', { conversationId })

    // Listen for new messages
    const handleNewMessage = (message: Message) => {
      // Only add messages for the current conversation
      if (message.conversationId === conversationId) {
        setMessages(prev => [...prev, message])

        // Mark message as read immediately if we're in the conversation
        socket.emit('read_messages', { conversationId })
      }
    }

    // Listen for typing indicators
    const handleTyping = (data: { conversationId: number; userId: number; isTyping: boolean }) => {
      if (data.conversationId === conversationId && data.userId !== user.id) {
        setIsTyping(data.isTyping)
        setTypingUserId(data.isTyping ? data.userId : null)
      }
    }

    // Listen for read receipts
    const handleMessagesRead = (data: { conversationId: number; userId: number }) => {
      if (data.conversationId === conversationId && data.userId !== user.id) {
        // Update message read status
        setMessages(prev =>
          prev.map(message =>
            message.senderId === user.id && message.receiverId === data.userId
              ? { ...message, isRead: true }
              : message
          )
        )
      }
    }
    
    // Listen for message removal updates
    const handleMessageRemoved = (data: { messageId: number; conversationId: number }) => {
      if (data.conversationId === conversationId) {
        // Update removed message in the UI
        setMessages(prev =>
          prev.map(message =>
            message.id === data.messageId
              ? { ...message, isDeleted: true }
              : message
          )
        )
      }
    }

    socket.on('new_message', handleNewMessage)
    socket.on('user_typing', handleTyping)
    socket.on('messages_read', handleMessagesRead)
    socket.on('message_removed', handleMessageRemoved)

    return () => {
      socket.off('new_message', handleNewMessage)
      socket.off('user_typing', handleTyping)
      socket.off('messages_read', handleMessagesRead)
      socket.off('message_removed', handleMessageRemoved)
    }
  }, [socket, isConnected, conversationId, user.id])

  // Scroll to bottom when messages change
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
    }
  }, [messages, isTyping])

  // Handle typing indicator
  const handleTypingIndicator = (isCurrentlyTyping: boolean) => {
    if (!socket || !isConnected) return

    socket.emit('typing', {
      conversationId,
      isTyping: isCurrentlyTyping,
    })
  }

  // Handle input changes for typing indicator
  const handleInputChange = () => {
    // Clear any existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current)
    }

    // Send typing indicator
    handleTypingIndicator(true)

    // Set timeout to stop typing indicator after 2 seconds of inactivity
    typingTimeoutRef.current = setTimeout(() => {
      handleTypingIndicator(false)
    }, 2000)
  }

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
      // Return early if otherParticipant is undefined
      if (!otherParticipant) {
        console.error('Cannot send message: recipient information is missing')
        return
      }

      // Clear typing indicator when sending message
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
        handleTypingIndicator(false)
      }

      await sendMessage({
        content,
        receiverId: otherParticipant.id,
        mediaAttachments, // Use mediaAttachments instead of files
      })
    } catch (error) {
      console.error('Error sending message:', error)
    }
  }

  // Determine conversation name and avatar for display with null checks
  const displayName = conversation?.isGroup
    ? conversation.name
    : otherParticipant?.name || 'Conversation'

  const displayAvatar = conversation?.isGroup
    ? conversation.avatar || './profile-default.svg'
    : otherParticipant?.avatar || './profile-default.svg'

  return (
    <div className='flex flex-col h-screen'>
      <div className='flex items-center justify-between border-b border-gray-200 p-4 shrink-0'>
        <div className='flex items-center gap-3'>
          <Avatar>
            <AvatarImage src={displayAvatar} alt='Conversation Avatar' />
          </Avatar>
          <div>
            <p className='font-medium'>{displayName}</p>
          </div>
        </div>
        <div className='flex items-center gap-2'>
          <Button variant='ghost' size='icon' className='text-purple-600'>
            <Video size={20} />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className='flex-1 overflow-hidden'>
        <ScrollArea className='h-full p-4' ref={scrollAreaRef}>
          {loading ? (
            <div className='flex justify-center items-center h-full'>
              <div className='animate-spin h-6 w-6 border-4 border-primary border-t-transparent rounded-full'></div>
            </div>
          ) : messages.length === 0 ? (
            <div className='flex justify-center items-center h-full text-gray-500'>
              No messages yet. Send a message to start the conversation.
            </div>
          ) : (
            <div className='flex flex-col space-y-2'>
              {messages.map(message => (
                <MessageBubble
                  key={message.id}
                  id={message.id}
                  content={message.content}
                  isMe={message.senderId === user.id}
                  sender={{
                    name: message.sender?.name || 'Unknown',
                    avatar: message.sender?.avatar || './profile-default.svg'
                  }}
                  timestamp={message.createdAt}
                  isRead={message.isRead}
                  mediaAttachments={message.mediaAttachments}
                  isDeleted={message.isDeleted}
                />
              ))}

              {/* Typing indicator */}
              {isTyping && (
                <div className='self-start bg-gray-100 dark:bg-gray-700 rounded-lg p-3 max-w-[70%]'>
                  <div className='flex gap-1'>
                    <div
                      className='w-2 h-2 rounded-full bg-gray-400 animate-bounce'
                      style={{ animationDelay: '0ms' }}
                    ></div>
                    <div
                      className='w-2 h-2 rounded-full bg-gray-400 animate-bounce'
                      style={{ animationDelay: '150ms' }}
                    ></div>
                    <div
                      className='w-2 h-2 rounded-full bg-gray-400 animate-bounce'
                      style={{ animationDelay: '300ms' }}
                    ></div>
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Chat input with react-dropzone */}
      <div className='shrink-0'>
        <MessageForm
          conversationId={conversationId}
          onSendMessage={handleSendMessage}
          onInputChange={handleInputChange}
        />
      </div>
    </div>
  )
}
