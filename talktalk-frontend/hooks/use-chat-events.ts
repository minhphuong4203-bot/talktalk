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
export function useChatEvents({ socket, isConnected, conversationId, userId }: UseChatEventsProps) {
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

  // Join conversation room when entering a conversation
  useEffect(() => {
    if (!socket || !isConnected || !conversationId) return;
    
    // Join the conversation room
    socket.emit('conversation:join', { conversationId });
    
    // Auto-mark messages as read when entering conversation
    socket.emit('message:read', { conversationId });
    
    // Leave the conversation room when unmounting
    return () => {
      socket.emit('conversation:leave', { conversationId });
    };
  }, [socket, isConnected, conversationId]);

  // Set up all socket event listeners for the conversation
  useEffect(() => {
    if (!socket || !isConnected || !conversationId) return;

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
          socket.emit('message:read', { conversationId });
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
      },

      // Handle message soft-delete (unsend)
      messageUnsent: (data: { messageId: number; conversationId: number; deletedAt: string }) => {
        if (data.conversationId === conversationId) {
          setMessages(prev =>
            prev.map(message =>
              message.id === data.messageId 
                ? { 
                    ...message, 
                    isDeleted: true, 
                    deletedAt: data.deletedAt,
                    content: "This message has been unsent" 
                  }
                : message
            )
          )        }
      },

      // Handle permanent message deletion
      messageDeleted: (data: { messageId: number; conversationId: number; deletedBy: number }) => {
        if (data.conversationId === conversationId) {
          setMessages(prev => prev.filter(message => message.id !== data.messageId))
        }
      },

      // Handle message deletion for specific user
      messageDeletedForUser: (data: {
        messageId: number;
        conversationId: number;
        userId: number;
        deletedBy: number;
      }) => {
        if (data.conversationId === conversationId && data.userId === userId) {
          setMessages(prev => prev.filter(message => message.id !== data.messageId))
        }
      },      // Handle message pinning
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
      },
    }

    // Register all event handlers
    socket.on('message:receive', handlers.newMessage);
    socket.on('typing:update', handlers.userTyping);
    socket.on('message:read:update', handlers.messagesRead);
    socket.on('message:unsend', handlers.messageUnsent);
    socket.on('message:delete', handlers.messageDeleted);
    socket.on('message:delete:for:sender', handlers.messageDeletedForUser);    socket.on('message:delete:for:receiver', handlers.messageDeletedForUser);
    socket.on('message:pin', handlers.messagePinned);
    socket.on('message:unpin', handlers.messageUnpinned);

    // Cleanup function
    return () => {
      socket.off('message:receive', handlers.newMessage);
      socket.off('typing:update', handlers.userTyping);
      socket.off('message:read:update', handlers.messagesRead);
      socket.off('message:unsend', handlers.messageUnsent);
      socket.off('message:delete', handlers.messageDeleted);
      socket.off('message:delete:for:sender', handlers.messageDeletedForUser);
      socket.off('message:delete:for:receiver', handlers.messageDeletedForUser);
      socket.off('message:pin', handlers.messagePinned);
      socket.off('message:unpin', handlers.messageUnpinned);
    };
  }, [socket, isConnected, conversationId, userId]);

  return {
    messages,
    isTyping,
    typingUserId,
    initializeMessages,
    addMessage,
  }
}
