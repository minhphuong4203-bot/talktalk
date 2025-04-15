'use client'

import { getConversations } from '@/actions/conversation'
import { MessageForm } from '@/app/chat/_components/message-form'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useSendMessage } from '@/hooks/use-send-message'
import { useSocket } from '@/hooks/use-socket'
import { cn, formatMessageTime } from '@/lib/utils'
import { Conversation, Message, MessageAttachmentType, MessagesResponse, User } from '@/types'
import { CornerUpRight, ForwardIcon, Video } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ForwardMessageDialog } from './forward-message-dialog'
import { MessageAttachmentView } from './message-attachment-view'
import { QuickEmojiBar } from './quick-emoji-bar'
import { MessageActionsMenu } from './message-actions-menu'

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
  const [conversations, setConversations] = useState<any[]>([])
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

  // Fetch conversations for the forward message functionality
  useEffect(() => {
    const fetchConversations = async () => {
      try {
        const response = await getConversations()
        if (response.success) {
          setConversations(
            response.data.map(conversation => ({
              id: conversation.id,
              participants: conversation.participants,
              currentUserId: user.id,
            }))
          )
        }
      } catch (error) {
        console.error('Error fetching conversations:', error)
      }
    }

    fetchConversations()
  }, [user.id])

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

    // Listen for message unsend updates (soft delete)
    const handleMessageUnsent = (data: { messageId: number; conversationId: number }) => {
      if (data.conversationId === conversationId) {
        // Update unsent message in the UI
        setMessages(prev =>
          prev.map(message =>
            message.id === data.messageId ? { ...message, isDeleted: true } : message
          )
        )
      }
    }

    // Listen for message deletion updates (permanent delete)
    const handleMessageDeleted = (data: { messageId: number; conversationId: number }) => {
      if (data.conversationId === conversationId) {
        // Remove the deleted message from the UI completely
        setMessages(prev => prev.filter(message => message.id !== data.messageId))
      }
    }

    // Listen for message deletion for sender only
    const handleMessageDeletedForSender = (data: { messageId: number; conversationId: number; userId: number }) => {
      if (data.conversationId === conversationId && data.userId === user.id) {
        // Remove the message that was deleted for the sender from the UI
        setMessages(prev => prev.filter(message => message.id !== data.messageId))
      }
    }

    // Listen for message deletion for receiver only
    const handleMessageDeletedForReceiver = (data: { messageId: number; conversationId: number; userId: number }) => {
      if (data.conversationId === conversationId && data.userId === user.id) {
        // Remove the message that was deleted for the receiver from the UI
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
              {messages.map(message => {
                // Determine if the message is sent by the current user
                const isCurrentUserMessage = message.senderId === user.id

                return (
                  <div
                    key={message.id}
                    className={cn(
                      'flex w-full',
                      isCurrentUserMessage ? 'justify-end' : 'justify-start'
                    )}
                  >
                    <div className='group relative flex items-end'>
                      {/* Quick emoji bar for hovering messages */}
                      {/* <div className='absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity z-10'>
                        <QuickEmojiBar
                          onEmojiSelect={emoji => {
                            handleSendMessage({
                              content: emoji,
                              conversationId,
                            })
                          }}
                        />
                      </div> */}

                      {/* Forward button on hover - show for all messages */}
                      <div
                        className={cn(
                          'opacity-0 group-hover:opacity-100 transition-opacity',
                          isCurrentUserMessage ? 'mr-1 order-first' : 'ml-1 order-last'
                        )}
                      >
                        <ForwardMessageDialog
                          messageId={message.id}
                          conversations={conversations}
                          trigger={
                            <Button
                              variant='ghost'
                              size='icon'
                              className='h-6 w-6 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700'
                            >
                              <CornerUpRight size={12} />
                            </Button>
                          }
                        />
                      </div>

                      {/* Message actions menu - only show for current user's messages */}
                      {isCurrentUserMessage && (
                        <div
                          className={cn(
                            'opacity-0 group-hover:opacity-100 transition-opacity mr-1 order-first'
                          )}
                        >
                          <MessageActionsMenu 
                            messageId={message.id}
                            isDeleted={message.isDeleted || false}
                            isSender={true}
                          />
                        </div>
                      )}

                      {/* Message actions menu for received messages */}
                      {!isCurrentUserMessage && (
                        <div
                          className={cn(
                            'opacity-0 group-hover:opacity-100 transition-opacity ml-1 order-last'
                          )}
                        >
                          <MessageActionsMenu 
                            messageId={message.id}
                            isDeleted={message.isDeleted || false}
                            isSender={false}
                          />
                        </div>
                      )}

                      <div
                        className={cn(
                          'rounded-lg p-3',
                          isCurrentUserMessage
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-gray-100 dark:bg-gray-700'
                        )}
                      >
                        <div className='w-full'>
                          {/* Forwarded message indicator */}
                          {message.isForwarded && (
                            <div className='flex items-center text-xs opacity-80 mb-1'>
                              <ForwardIcon size={12} className='mr-1' />
                              <span>Forwarded message</span>
                            </div>
                          )}

                          <div className={cn('flex items-start', !isCurrentUserMessage && 'gap-2')}>
                            {!isCurrentUserMessage && (
                              <Avatar className='h-6 w-6 shrink-0'>
                                <AvatarImage
                                  src={message.sender?.avatar || './profile-default.svg'}
                                  alt='Sender'
                                />
                              </Avatar>
                            )}

                            <div>
                              {message.isDeleted ? (
                                <p className="italic text-gray-300 text-sm">
                                  This message was unsent
                                </p>
                              ) : (
                                <>
                                  <p>{message.content}</p>

                                  {message.mediaAttachments && message.mediaAttachments.length > 0 && (
                                    <div className='mt-2 flex flex-wrap gap-2'>
                                      {message.mediaAttachments.map((attachment, index) => (
                                        <MessageAttachmentView
                                          key={index}
                                          url={attachment.url}
                                          fileName={attachment.fileName}
                                          fileType={attachment.fileType}
                                        />
                                      ))}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          <div className='flex justify-between items-center mt-1'>
                            <p className='text-xs opacity-70'>
                              {formatMessageTime(new Date(message.createdAt))}
                            </p>
                            {isCurrentUserMessage && (
                              <span className='text-xs px-1'>{message.isRead ? '✓✓' : '✓'}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}

              {/* Typing indicator */}
              {isTyping && (
                <div className='flex justify-start'>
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
