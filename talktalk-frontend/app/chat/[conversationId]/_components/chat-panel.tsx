'use client'

import { ChatPanelContent, ChatPanelContentRef } from '@/app/chat/[conversationId]/_components/chat-panel-content'
import { ChatPanelHeader } from '@/app/chat/[conversationId]/_components/chat-panel-header'
import { MessageForm } from '@/app/chat/[conversationId]/_components/message-form'
import { SearchMessages } from '@/app/chat/[conversationId]/_components/search-messages'
import { AuthSync } from '@/components/common/auth-sync'
import { useChatEvents } from '@/hooks/use-chat-events'
import { useSendMessage } from '@/hooks/use-send-message'
import { useSocket } from '@/hooks/use-socket'
import { useTypingIndicator } from '@/hooks/use-typing-indicator'
import { useAuthStore } from '@/stores/authStore'
import { useReplyStore } from '@/stores/replyStore'
import { Conversation, Message, MessageAttachmentType, MessagesResponse, User } from '@/types'
import { useEffect, useState, useRef } from 'react'
import { toast } from 'sonner'
import { PhotoProvider } from 'react-photo-view'

interface ChatPanelProps {
  conversationId: number
  user: User
  conversation: Conversation
  listMessages: MessagesResponse
  accessToken: string
}

// Simple debounce utility
const debounce = (func: Function, wait: number) => {
  let timeout: NodeJS.Timeout
  return (...args: any[]) => {
    clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

export function ChatPanel({
  conversationId,
  user,
  conversation,
  listMessages,
  accessToken,
}: ChatPanelProps) {
  // Initialize auth store with accessToken
  const setAccessToken = useAuthStore(state => state.setAccessToken)
  
  // Get reply store functions
  const { replyTo, clearReplyTo } = useReplyStore()
    // Handle case where conversation is undefined or removed
  useEffect(() => {
    if (!conversation) {
      console.log('Conversation not found or removed, redirecting to chat home');
      // Using client-side navigation (window.location) to ensure immediate redirect
      setTimeout(() => {
        window.location.href = '/chat';
      }, 100); // Small delay to ensure proper cleanup
    }
  }, [conversation])

  // Set the access token in the store when component mounts or token changes
  useEffect(() => {
    setAccessToken(accessToken)
  }, [accessToken, setAccessToken])  // Get socket connection that will now use the token from the auth store
  const { socket, isConnected } = useSocket()
  const messageInProgress = useRef(false)
  const [hasInitialized, setHasInitialized] = useState(false)
  const [isSearchVisible, setIsSearchVisible] = useState(false)
  const chatContentRef = useRef<ChatPanelContentRef>(null)

  // Initialize chat events (messages, typing indicators, etc.)
  const { messages, isTyping, initializeMessages, addMessage } = useChatEvents({
    socket,
    isConnected,
    conversationId,
    userId: user.id,
  })

  // // Handle system messages separately to ensure they're displayed
  // useEffect(() => {
  //   if (!socket || !isConnected || !conversationId) return

  //   console.log('Setting up system message handlers')

  //   const handleSystemMessage = (data: {
  //     conversationId: number
  //     systemMessage: Message
  //   }) => {
  //     console.log('Handling system message in chat panel:', data)
  //     if (data.conversationId === conversationId && data.systemMessage) {
  //       console.log('Adding system message to messages:', data.systemMessage)
  //       addMessage(data.systemMessage)
  //     }
  //   }

  //   socket.on('conversation:user:added', handleSystemMessage)
  //   socket.on('conversation:user:removed', handleSystemMessage)

  //   return () => {
  //     socket.off('conversation:user:added', handleSystemMessage)
  //     socket.off('conversation:user:removed', handleSystemMessage)
  //   }
  // }, [socket, isConnected, conversationId, addMessage])

  // Initialize typing indicator handler
  const { handleInputChange, cleanupTypingIndicator } = useTypingIndicator({
    socket,
    isConnected,
    conversationId,
  })

  // Initialize message sending functionality
  const { sendMessage, isLoading } = useSendMessage({
    socket,
    onSendMessage: addMessage,
  })
  // Load initial messages only once and ensure reactions are properly initialized
  useEffect(() => {
    if (listMessages?.data?.messages && !hasInitialized) {
      // Ensure all messages have their reactions initialized properly
      const messagesWithReactions = listMessages.data.messages.map(message => ({
        ...message,
        reactions: message.reactions || {},
        userReactions: message.userReactions || []
      }));
      
      initializeMessages(messagesWithReactions)
      setHasInitialized(true)
    }
  }, [listMessages?.data?.messages, initializeMessages, hasInitialized])

  // Cleanup typing indicator when unmounting
  useEffect(() => {
    return () => {
      cleanupTypingIndicator()
    }
  }, [cleanupTypingIndicator])

  // Handle sending a new message with debouncing to prevent rapid firing
  const handleSendMessageImpl = async ({
    content,
    conversationId,
    mediaAttachments,
    replyToId,
  }: {
    content: string
    conversationId: number
    replyToId?: number
    mediaAttachments?: MessageAttachmentType[]
  }) => {
    // Prevent concurrent message sending
    if (messageInProgress.current || isLoading) {
      return
    }

    try {
      messageInProgress.current = true

      // Clean up any active typing indicator
      cleanupTypingIndicator()

      // Send the message through socket
      const result = await sendMessage({
        content,
        conversationId,
        replyToId,
        mediaAttachments,
      })

      // Clear reply after sending
      if (replyToId) {
        clearReplyTo()
      }

      if (!result) {
        toast.error('Failed to send message. Please try again.')
      }
    } catch (error) {
      console.error('Error sending message:', error)
      toast.error('Error sending message. Please try again.')
    } finally {
      messageInProgress.current = false
    }
  }
  // Wrap the implementation with debounce
  const handleSendMessage = debounce(handleSendMessageImpl, 300)

  // Handle search toggle
  const handleToggleSearch = () => {
    setIsSearchVisible(!isSearchVisible)
  }

  // Handle message click from search results
  const handleSearchMessageClick = (messageId: number, conversationId: number) => {
    // Scroll to the message
    chatContentRef.current?.scrollToMessage(messageId)
    // Optionally close the search
    setIsSearchVisible(false)
  }

  return (
    <div className='flex flex-col h-screen'>
      <AuthSync />
      <PhotoProvider>
        <ChatPanelHeader
          conversation={conversation}
          otherParticipant={conversation?.participants?.find(p => p.userId !== user.id)}
          onScrollToMessage={(messageId) => chatContentRef.current?.scrollToMessage(messageId)}
          isSearchVisible={isSearchVisible}
          onToggleSearch={handleToggleSearch}
        />

        {/* Inline Search Component */}
        {isSearchVisible && (
          <div className='border-b border-gray-200 p-4 bg-gray-50'>
            <SearchMessages
              conversationId={conversationId}
              onMessageClick={handleSearchMessageClick}
              className="max-h-96"
            />
          </div>
        )}

        <div className='flex-1 overflow-hidden'>
          <ChatPanelContent
            ref={chatContentRef}
            messages={messages}
            isTyping={isTyping}
            user={user}
            conversationId={conversationId}
          />
        </div>

        <div className='shrink-0'>
          <MessageForm
            onInputChange={handleInputChange}
            handleSendMessage={handleSendMessage}
            conversationId={Number(conversationId)}
          />
        </div>
      </PhotoProvider>
    </div>
  )
}
