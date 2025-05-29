'use client'

import { useEffect, useState } from 'react'
import { Message, MessageType } from '@/types'
import { ReactionType } from '@/types/message'
import { Socket } from 'socket.io-client'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

interface UseChatEventsProps {
  socket?: Socket | null
  isConnected: boolean
  conversationId: number
  userId: number
  onMessageReceive?: (message: Message) => void
  onMessageUnsend?: (data: { messageId: number; conversationId: number; deletedAt: Date }) => void
  onMessageDelete?: (data: { messageId: number; conversationId: number; deletedBy: number }) => void
  onTypingUpdate?: (data: { conversationId: number; userId: number; isTyping: boolean }) => void
}

/**
 * Custom hook to handle all socket events for a chat conversation
 */
export function useChatEvents({
  socket,
  isConnected,
  conversationId,
  userId,
  onMessageReceive,
  onMessageUnsend,
  onMessageDelete,
  onTypingUpdate,
}: UseChatEventsProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [isTyping, setIsTyping] = useState(false)
  const [typingUserId, setTypingUserId] = useState<number | null>(null)
  const router = useRouter()

  // Initialize messages with initial data
  const initializeMessages = (initialMessages: Message[]) => {
    // Ensure all messages have their reactions properly initialized
    const messagesWithReactions = initialMessages.map(message => ({
      ...message,
      reactions: message.reactions || {},
      userReactions: message.userReactions || [],
    }))
    setMessages(messagesWithReactions)
  } // Add a new message to the conversation
  const addMessage = (message: Message) => {
    // Ensure the message has reactions initialized
    const messageWithReactions = {
      ...message,
      reactions: message.reactions || {},
      userReactions: message.userReactions || [],
    }

    setMessages(prev => {
      // Check if message already exists in the array to prevent duplicates
      const exists = prev.some(m => m.id === message.id)
      if (exists) {
        return prev
      }
      return [...prev, messageWithReactions]
    })
  }

  // Join conversation room when entering a conversation
  useEffect(() => {
    if (!socket || !isConnected || !conversationId) return

    // Join the conversation room
    socket.emit('conversation:join', { conversationId })

    // Auto-mark messages as read when entering conversation
    socket.emit('message:read', { conversationId })

    // Leave the conversation room when unmounting
    // Don't create system message when just navigating away
    return () => {
      socket.emit('conversation:leave', { conversationId, isActualLeave: false })
    }
  }, [socket, isConnected, conversationId])  // Set up all socket event listeners for the conversation
  useEffect(() => {
    if (!socket || !isConnected || !conversationId) return

    const handlers = {      // Handle new incoming messages including system messages      
    newMessage: (data: any) => {
        console.log('Received message or system message:', data) // Debug logging
        
        // Handle any message format that might come from the socket.io server
        let message: Message | undefined;
        
        if (data.message) {
          message = data.message;
        } else if (data.systemMessage) {
          message = data.systemMessage;
        } else if (data.id && (data.content !== undefined || data.type === MessageType.SYSTEM)) {
          // If we got a direct message object
          message = data;
        }

        if (message && message.conversationId === conversationId) {
          // For debugging system messages specifically
          if (message.type === MessageType.SYSTEM) {
            console.log('System message received:', message)
          }
          
          // Use our addMessage function to ensure consistent message processing
          addMessage(message)
          
          // Call the callback if provided
          if (onMessageReceive) {
            onMessageReceive(message)
          }
          // Mark as read immediately upon receipt 
          // Don't mark system messages as read - they are already considered read
          if (message.type !== MessageType.SYSTEM) {
            socket.emit('message:read', { conversationId })
          }
        }
      },
        // Handle system message specifically from user added or removed events
      systemMessage: (data: {
        conversationId: number;
        systemMessage: Message;
      }) => {
        if (data.conversationId === conversationId && data.systemMessage) {
          console.log('Received system message:', data.systemMessage) // Debug logging
          addMessage(data.systemMessage);
        }
      },

      // Handle message reactions
      reactionUpdate: (data: {
        messageId: number
        conversationId: number
        reactions: Record<string, number>
        userId: number
        userReactions?: string[] // Array of reaction types the user has added
      }) => {
        if (data.conversationId === conversationId) {
          setMessages(prev => {
            return prev.map(msg => {
              if (msg.id === data.messageId) {
                // If this update is for the current user, update their reactions
                const userReactionsUpdate =
                  data.userId === userId && data.userReactions
                    ? (data.userReactions as unknown as ReactionType[])
                    : msg.userReactions

                return {
                  ...msg,
                  reactions: data.reactions,
                  // Update likeCount for backward compatibility
                  likeCount: data.reactions['LIKE'] || 0,
                  // Update userReactions if this is the current user
                  userReactions: userReactionsUpdate,
                }
              }
              return msg
            })
          })
        }
      },

      // Handle typing indicators
      userTyping: (data: { conversationId: number; userId: number; isTyping: boolean }) => {
        if (data.conversationId === conversationId && data.userId !== userId) {
          setIsTyping(data.isTyping)
          setTypingUserId(data.isTyping ? data.userId : null)
        }
      },

      // Handle read message status updates
      messagesRead: (data: { conversationId: number; userId: number }) => {
        if (data.conversationId === conversationId && data.userId !== userId) {
          setMessages(prev =>
            prev.map(message =>
              message.senderId === userId && message.receiverId === data.userId
                ? { ...message, isRead: true }
                : message
            )
          )
        }
      }, // Handle message soft-delete (unsend)
      messageUnsent: (data: { messageId: number; conversationId: number; deletedAt: string }) => {
        if (data.conversationId === conversationId) {
          setMessages(prev =>
            prev.map(message =>
              message.id === data.messageId
                ? {
                    ...message,
                    isDeleted: true,
                    deletedAt: data.deletedAt,
                    content: 'This message has been unsent',
                  }
                : message
            )
          )
        }
      },

      // Handle permanent message deletion
      
      messageDeleted: (data: { messageId: number; conversationId: number; deletedBy: number }) => {
        if (data.conversationId === conversationId) {
          setMessages(prev => prev.filter(message => message.id !== data.messageId))
        }
      },

      // Handle message deletion for specific user
      messageDeletedForUser: (data: {
        messageId: number
        conversationId: number
        userId: number
        deletedBy: number
      }) => {
        if (data.conversationId === conversationId && data.userId === userId) {
          setMessages(prev => prev.filter(message => message.id !== data.messageId))
        }
      },

       // Handle message pinning
      messagePinned: (data: { 
        messageId: number; 
        conversationId: number; 
        pinnedBy: number;
        pinnedAt: string;
        pinnedByUser?: { id: number; username: string; avatar?: string; }
      }) => {
        if (data.conversationId === conversationId) {
          setMessages(prev =>
            prev.map(message =>
              message.id === data.messageId 
                ? { 
                    ...message, 
                    isPinned: true,
                    pinnedAt: data.pinnedAt,
                    pinnedBy: data.pinnedBy,
                    pinnedByUser: data.pinnedByUser ? {
                      id: data.pinnedByUser.id,
                      name: data.pinnedByUser.username,
                      avatar: data.pinnedByUser.avatar || ''
                    } : undefined
                  }
                : message
            )
          )
        }
      },      // Handle message unpinning
      messageUnpinned: (data: { messageId: number; conversationId: number }) => {
        if (data.conversationId === conversationId) {
          setMessages(prev =>
            prev.map(message =>
              message.id === data.messageId 
                ? { 
                    ...message, 
                    isPinned: false,
                    pinnedAt: undefined,
                    pinnedBy: undefined,
                    pinnedByUser: undefined
                  }
                : message
            )
          )
        }
      }
    }    // Register all event handlers
    socket.on('message:receive', handlers.newMessage)
    socket.on('typing:update', handlers.userTyping)
    socket.on('message:read:update', handlers.messagesRead)
    socket.on('message:reaction:update', handlers.reactionUpdate)
    socket.on('message:unsend', handlers.messageUnsent)
    socket.on('message:delete', handlers.messageDeleted)
    socket.on('message:delete:for:sender', handlers.messageDeletedForUser)
    socket.on('message:delete:for:receiver', handlers.messageDeletedForUser)
    socket.on('message:pin', handlers.messagePinned);
    socket.on('message:unpin', handlers.messageUnpinned);
    
    // Handle message forward success event
    socket.on('message:forward:success', (data: { messageId: number; conversationId: number }) => {
      console.log('Message forwarded successfully:', data)
      // Let Next.js router refresh to show the latest data
      router.refresh()
    })
    
    // System message handlers - these events now include systemMessage in their payload
    socket.on('conversation:user:added', (data: any) => {
      console.log('User added to conversation, handling system message:', data)
      if (data.systemMessage) {
        handlers.newMessage({ systemMessage: data.systemMessage })
      }
    })
    
    socket.on('conversation:user:removed', (data: any) => {
      console.log('User removed from conversation, handling system message:', data)
      if (data.systemMessage) {
        handlers.newMessage({ systemMessage: data.systemMessage })
      }
    })      // We don't need this special handler for system messages anymore, as they're now
      // properly handled by the newMessage handler above.
      // Left here for documentation purposes but commented out to avoid duplicate processing
      /*
      socket.on('message:receive', (data: any) => {
        console.log('Message receive event for potential system message:', data)
        if (data.type === MessageType.SYSTEM && data.content?.includes('left the conversation')) {
          console.log('Processing leave group system message:', data)
          // This is a leave group system message, make sure it's added to the chat
          // handlers.newMessage({ systemMessage: data })
          
          // If the message contains the user's own name, they left the group
          // Router refresh will likely happen automatically from other hooks, but ensure it here too
          if (data.conversationId === conversationId) {
            console.log('Leave group system message received, ensuring UI is updated');
            setTimeout(() => router.refresh(), 200);
          }
        }
      })
      */
    
    // Dedicated handler for group leave events
    socket.on('conversation:leave', (data: any) => {
      console.log('Leave event received in chat-events:', data)
      
      if (data.conversationId === conversationId && data.isActualLeave) {
        console.log('Processing actual leave event for current conversation')
        // No UI update needed here - the server should send a system message
        // which will be handled by the message:receive handler above
      }
    })
    socket.on('message:forward:success', (data: { messageId: number; conversationId: number }) => {
      console.log('Message forwarded successfully:', data)
      router.refresh() // Refresh the page to show updated conversations
    })

    // Handle user removed from the conversation
    socket.on(
      'conversation:user:removed',
      (data: {
        conversationId: number
        removedUserId: number
        removedBy: number
        systemMessage: any
        conversation: any
      }) => {
        if (data.conversationId === conversationId) {
          console.log('User removed from conversation:', data)
          // Add the system message to the chat
          if (data.systemMessage) {
            addMessage(data.systemMessage)
          }
          // The conversation update hook will handle updating the UI
          // No need to call router.refresh() here
        }
      }
    )
    
    // Handle when current user is removed from the conversation they're viewing
    const handleRemovedFromConversation = (data: { conversationId: number; removedBy: number }) => {
      if (data.conversationId === conversationId) {
        console.log('You were removed from this conversation:', data)
        // Show a toast notification
        toast.error('You were removed from this conversation')
        // Redirect to the main chat page
        router.push('/chat')
        router.refresh()
      }
    }
    
    socket.on('conversation:removed:from', handleRemovedFromConversation)

    // Handle user added to the conversation
    socket.on(
      'conversation:user:added',
      (data: {
        conversationId: number
        addedUserId: number
        addedBy: number
        systemMessage: any
        conversation: any
      }) => {
        if (data.conversationId === conversationId) {
          console.log('User added to conversation:', data)
          // Add the system message to the chat
          if (data.systemMessage) {
            console.log('Adding system message to chat:', data.systemMessage)
            addMessage(data.systemMessage)
          }
          // The conversation update hook will handle updating the participants UI
        }
      }    )    
      // Cleanup function
    return () => {
      // Clean up message handling events
      socket.off('message:receive', handlers.newMessage)
      socket.off('typing:update', handlers.userTyping)
      socket.off('message:read:update', handlers.messagesRead)
      socket.off('message:reaction:update', handlers.reactionUpdate)
      socket.off('message:unsend', handlers.messageUnsent)
      socket.off('message:delete', handlers.messageDeleted)
      socket.off('message:delete:for:sender', handlers.messageDeletedForUser)
      socket.off('message:delete:for:receiver', handlers.messageDeletedForUser)
      socket.off('message:forward:success')
      socket.off('message:pin', handlers.messagePinned);
      socket.off('message:unpin', handlers.messageUnpinned);
      // Clean up conversation and system message events
      socket.off('conversation:user:added', handlers.systemMessage)
      socket.off('conversation:user:removed', handlers.systemMessage)
      socket.off('conversation:user:added')
      socket.off('conversation:user:removed')
      socket.off('conversation:removed:from', handleRemovedFromConversation)
      socket.off('conversation:leave')
    }
  }, [socket, isConnected, conversationId, userId, router])

  return {
    messages,
    isTyping,
    typingUserId,
    initializeMessages,
    addMessage,
  }
}
