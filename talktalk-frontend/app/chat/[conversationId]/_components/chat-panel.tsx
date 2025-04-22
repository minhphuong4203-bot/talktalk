'use client'

import { ChatPanelContent } from '@/app/chat/[conversationId]/_components/chat-panel-content'
import { ChatPanelHeader } from '@/app/chat/[conversationId]/_components/chat-panel-header'
import { MessageForm } from '@/app/chat/[conversationId]/_components/message-form'
import { useChatEvents } from '@/hooks/use-chat-events'
import { useSendMessage } from '@/hooks/use-send-message'
import { useSocket } from '@/hooks/use-socket'
import { useTypingIndicator } from '@/hooks/use-typing-indicator'
import { Conversation, MessageAttachmentType, MessagesResponse, User } from '@/types'
import { useEffect, useCallback } from 'react'
import { ReplyMessageProvider } from '@/hooks/use-reply-message'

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
  const { socket, isConnected } = useSocket({ accessToken })

  // Initialize chat events (messages, typing indicators, etc.)
  const { messages, isTyping, initializeMessages, addMessage } = useChatEvents({
    socket,
    isConnected,
    conversationId,
    userId: user.id,
  })

  // Initialize typing indicator handler
  const { handleInputChange, cleanupTypingIndicator } = useTypingIndicator({
    socket,
    isConnected,
    conversationId,
  })

  // Initialize message sending functionality
  const { sendMessage } = useSendMessage({
    socket,
    onSendMessage: addMessage,
  })

  // Load initial messages
  useEffect(() => {
    if (listMessages?.data?.messages) {
      initializeMessages(listMessages.data.messages)
    }
  }, [listMessages?.data?.messages, initializeMessages])

  // Cleanup typing indicator when unmounting
  useEffect(() => {
    return () => {
      cleanupTypingIndicator()
    }
  }, [cleanupTypingIndicator])

  // Handle sending a new message with optimized flow
  const handleSendMessage = useCallback(
    async ({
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
      try {
        // Clean up any active typing indicator
        cleanupTypingIndicator()

        // Send the message through socket
        await sendMessage({
          content,
          conversationId,
          replyToId,
          mediaAttachments,
        })

        // Message state update is handled by the onSendMessage callback in useSendMessage
      } catch (error) {
        console.error('Error sending message:', error)
      }
    },
    [cleanupTypingIndicator, sendMessage]
  )

  return (
    <ReplyMessageProvider>
      <div className='flex flex-col h-screen'>
        <ChatPanelHeader
          conversation={conversation}
          otherParticipant={conversation?.participants?.find(p => p.userId !== user.id)}
        />

        <div className='flex-1 overflow-hidden'>
          <ChatPanelContent messages={messages} isTyping={isTyping} user={user} />
        </div>

        <div className='shrink-0'>
          <MessageForm
            onInputChange={handleInputChange}
            handleSendMessage={handleSendMessage}
            conversationId={Number(conversationId)}
          />
        </div>
      </div>
    </ReplyMessageProvider>
  )
}
