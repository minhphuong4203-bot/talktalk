'use client'

import { MessageForm } from '@/app/chat/_components/message-form'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useSendMessage } from '@/hooks/use-send-message'
import { useSocket } from '@/hooks/use-socket'
import { cn, formatMessageTime } from '@/lib/utils'
import { Message, MessagesResponse, User } from '@/types'
import { Video } from 'lucide-react'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

interface ChatPanelProps {
  conversationId: number
  user: User
  listMessages: MessagesResponse
  accessToken: string
}

export function ChatPanel({ conversationId, user, listMessages, accessToken }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>(listMessages?.data?.messages || [])
  const [loading, setLoading] = useState(false) // Set to false since we already have messages
  const [conversationName, setConversationName] = useState('Conversation')
  const [conversationAvatar, setConversationAvatar] = useState('./profile-default.svg')
  const [receiverId, setReceiverId] = useState<number>(0)
  const [isTyping, setIsTyping] = useState(false)
  const [typingUserId, setTypingUserId] = useState<number | null>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  // Initialize socket connection
  const { socket, isConnected } = useSocket({ 
    accessToken,
    enabled: !!accessToken
  })
  
  // Initialize send message hook with socket
  const { sendMessage, isLoading } = useSendMessage({ 
    socket,
    onMessageSent: (message) => {
      // Add the new message to the messages list
      setMessages(prev => [...prev, message])
    }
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
    const handleTyping = (data: { conversationId: number, userId: number, isTyping: boolean }) => {
      if (data.conversationId === conversationId && data.userId !== user.id) {
        setIsTyping(data.isTyping)
        setTypingUserId(data.isTyping ? data.userId : null)
      }
    }
    
    // Listen for read receipts
    const handleMessagesRead = (data: { conversationId: number, userId: number }) => {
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
    
    socket.on('new_message', handleNewMessage)
    socket.on('user_typing', handleTyping)
    socket.on('messages_read', handleMessagesRead)
    
    return () => {
      socket.off('new_message', handleNewMessage)
      socket.off('user_typing', handleTyping)
      socket.off('messages_read', handleMessagesRead)
    }
  }, [socket, isConnected, conversationId, user.id])

  // Set up conversation details based on the messages
  useEffect(() => {
    if (!messages || messages.length === 0) return;
    
    // Set conversation name and avatar from the first message's sender/receiver
    const firstMessage = messages[0];
            
    // Determine who the other person in conversation is
    let otherUserId: number;
    
    // If sender is current user, other user is receiver
    if (firstMessage.senderId === user.id) {
      otherUserId = firstMessage.receiverId;
      
      // Find receiver info in messages data
      const otherUserMessage = messages.find(msg => 
        msg.senderId !== user.id && msg.sender
      );
      
      if (otherUserMessage && otherUserMessage.sender) {
        setConversationName(otherUserMessage.sender.name || 'User');
        setConversationAvatar(otherUserMessage.sender.avatar || './profile-default.svg');
      }
    } 
    // If receiver is current user, other user is sender
    else {
      otherUserId = firstMessage.senderId;
      
      if (firstMessage.sender) {
        setConversationName(firstMessage.sender.name || 'User');
        setConversationAvatar(firstMessage.sender.avatar || './profile-default.svg');
      }
    }
    
    // Set the receiver ID to the other person
    setReceiverId(otherUserId);
  }, [messages, user.id]);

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
      isTyping: isCurrentlyTyping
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
    files,
  }: {
    content: string
    conversationId: number
    files?: File[]
  }) => {
    try {
      if (!receiverId) return
      
      // Clear typing indicator when sending message
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current)
        handleTypingIndicator(false)
      }

      await sendMessage({
        content,
        receiverId,
        files,
      })
      
    } catch (error) {
      console.error('Error sending message:', error)
    }
  }

  return (
    <div className='flex flex-col h-screen'>
      <div className='flex items-center justify-between border-b border-gray-200 p-4 shrink-0'>
        <div className='flex items-center gap-3'>
          <Avatar>
            <AvatarImage src={conversationAvatar} alt='User Avatar' />
          </Avatar>
          <div>
            <p className='font-medium'>{conversationName}</p>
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
                <div
                  key={message.id}
                  className={cn(
                    'flex max-w-[70%] rounded-lg p-3',
                    message.senderId === receiverId
                      ? 'self-start bg-gray-100 dark:bg-gray-700'
                      : 'self-end bg-primary text-primary-foreground'
                  )}
                >
                  <div className='space-y-1 w-full'>
                    <div className='flex items-start gap-2'>
                      {message.senderId === receiverId && (
                        <Avatar className='h-6 w-6'>
                          <AvatarImage
                            src={message.sender?.avatar || './profile-default.svg'}
                            alt='Sender'
                          />
                        </Avatar>
                      )}
                      <div className="w-full">
                        <p>{message.content}</p>
                        {message.mediaAttachments && message.mediaAttachments.length > 0 && (
                          <div className='mt-2 flex flex-wrap gap-2'>
                            {message.mediaAttachments.map((attachment, index) => (
                              <a
                                href={attachment.url}
                                target='_blank'
                                rel='noopener noreferrer'
                                key={index}
                                className='block max-w-[200px] overflow-hidden rounded-md border'
                              >
                                {attachment.fileType?.startsWith('image/') ? (
                                  <Image
                                    src={attachment.url}
                                    alt={attachment.fileName || 'Attachment'}
                                    className='size-[200px]'
                                    width={200}
                                    height={200}
                                  />
                                ) : (
                                  <div className='bg-gray-100 text-black p-2 text-xs truncate'>
                                    {attachment.fileName || 'Attachment'}
                                  </div>
                                )}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <p className='text-xs opacity-70'>
                        {formatMessageTime(new Date(message.createdAt))}
                      </p>
                      {message.senderId === user.id && (
                        <span className="text-xs px-1">
                          {message.isRead ? '✓✓' : '✓'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              
              {/* Typing indicator */}
              {isTyping && (
                <div className="self-start bg-gray-100 dark:bg-gray-700 rounded-lg p-3 max-w-[70%]">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: '300ms' }}></div>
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
