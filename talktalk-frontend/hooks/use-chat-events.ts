'use client'

import { useEffect, useState } from 'react'
import { Message } from '@/types'
import { Socket } from 'socket.io-client'

interface UseChatEventsProps {
  socket?: Socket | null
  isConnected: boolean
  conversationId: number
  userId: number
}

/**
 * Custom hook to handle all socket events for a chat conversation
 */
export function useChatEvents({
  socket,
  isConnected,
  conversationId,
  userId,
}: UseChatEventsProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [isTyping, setIsTyping] = useState(false)
  const [typingUserId, setTypingUserId] = useState<number | null>(null)
  
  // Initialize messages with initial data
  const initializeMessages = (initialMessages: Message[]) => {
    setMessages(initialMessages);
  };

  // Add a new message to the conversation
  const addMessage = (message: Message) => {
    setMessages(prev => {
      // Check if message already exists in the array to prevent duplicates
      const exists = prev.some(m => m.id === message.id);
      if (exists) {
        return prev;
      }
      return [...prev, message];
    });
  };

  // Set up all socket event listeners for the conversation
  useEffect(() => {
    if (!socket || !isConnected || !conversationId) return;

    // Auto-mark messages as read when entering conversation
    socket.emit('read_messages', { conversationId });

    const handlers = {
      // Handle new incoming messages
      newMessage: (message: Message) => {
        if (message.conversationId === conversationId) {
          setMessages(prev => {
            // Check if message already exists to prevent duplicates
            const exists = prev.some(m => m.id === message.id);
            if (exists) {
              return prev;
            }
            return [...prev, message];
          });
          // Mark as read immediately upon receipt
          socket.emit('read_messages', { conversationId });
        }
      },

      // Handle typing indicators
      userTyping: (data: { conversationId: number; userId: number; isTyping: boolean }) => {
        if (data.conversationId === conversationId && data.userId !== userId) {
          setIsTyping(data.isTyping);
          setTypingUserId(data.isTyping ? data.userId : null);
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
          );
        }
      },

      // Handle message soft-delete (unsend)
      messageUnsent: (data: { messageId: number; conversationId: number }) => {
        if (data.conversationId === conversationId) {
          setMessages(prev =>
            prev.map(message =>
              message.id === data.messageId ? { ...message, isDeleted: true } : message
            )
          );
        }
      },

      // Handle permanent message deletion
      messageDeleted: (data: { messageId: number; conversationId: number }) => {
        if (data.conversationId === conversationId) {
          setMessages(prev => prev.filter(message => message.id !== data.messageId));
        }
      },

      // Handle message deletion for specific user
      messageDeletedForUser: (data: {
        messageId: number;
        conversationId: number;
        userId: number;
      }) => {
        if (data.conversationId === conversationId && data.userId === userId) {
          setMessages(prev => prev.filter(message => message.id !== data.messageId));
        }
      }
    };

    // Register all event handlers
    socket.on('new_message', handlers.newMessage);
    socket.on('user_typing', handlers.userTyping);
    socket.on('messages_read', handlers.messagesRead);
    socket.on('message_unsent', handlers.messageUnsent);
    socket.on('message_deleted', handlers.messageDeleted);
    socket.on('message_deleted_for_sender', handlers.messageDeletedForUser);
    socket.on('message_deleted_for_receiver', handlers.messageDeletedForUser);

    // Cleanup function
    return () => {
      socket.off('new_message', handlers.newMessage);
      socket.off('user_typing', handlers.userTyping);
      socket.off('messages_read', handlers.messagesRead);
      socket.off('message_unsent', handlers.messageUnsent);
      socket.off('message_deleted', handlers.messageDeleted);
      socket.off('message_deleted_for_sender', handlers.messageDeletedForUser);
      socket.off('message_deleted_for_receiver', handlers.messageDeletedForUser);
    };
  }, [socket, isConnected, conversationId, userId]);

  return {
    messages,
    isTyping,
    typingUserId,
    initializeMessages,
    addMessage
  };
}