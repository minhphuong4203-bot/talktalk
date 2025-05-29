'use client'

import { useState, useEffect, useCallback } from 'react'
import { useSocket } from './use-socket'
import { Conversation } from '@/types'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

export function useConversationListUpdate(initialConversations: Conversation[]) {
  const [conversations, setConversations] = useState<Conversation[]>(initialConversations)
  const { socket, isConnected } = useSocket()
  const router = useRouter()

  // Memoize the join conversation function
  const joinConversation = useCallback((conversationId: number) => {
    if (!socket || !isConnected) return
    console.log(`Joining conversation room: ${conversationId}`)
    socket.emit('conversation:join', { conversationId })
  }, [socket, isConnected])

  // Update conversations and preserve real-time updates
  useEffect(() => {
    setConversations(prev => {
      const merged = [...initialConversations]
      prev.forEach(realtimeConv => {
        if (!merged.some(conv => conv.id === realtimeConv.id)) {
          merged.unshift(realtimeConv)
        }
      })
      return merged
    })
  }, [initialConversations])

  // Join conversation rooms after connection
  useEffect(() => {
    if (!socket || !isConnected) return
    
    conversations.forEach(conversation => {
      joinConversation(conversation.id)
    })
  }, [isConnected, joinConversation, conversations])

  // Handle socket events
  useEffect(() => {
    if (!socket || !isConnected) return

    const handlers = {
      addedToConversation: (data: { conversationId: number; conversation: Conversation }) => {
        console.log('Added to new conversation:', data)
        joinConversation(data.conversationId)
        
        setConversations(prev => {
          if (prev.some(conv => conv.id === data.conversation.id)) {
            return prev.map(conv => 
              conv.id === data.conversation.id ? data.conversation : conv
            )
          }
          return [data.conversation, ...prev]
        })
        
        toast.success('Added to new conversation')
        router.refresh()
      },
      // New handler for conversation:added event from group creation
      conversationAdded: (data: { conversation: Conversation; addedBy: number }) => {
        console.log('New conversation added via socket:', data)
        joinConversation(data.conversation.id)
        
        setConversations(prev => {
          if (prev.some(conv => conv.id === data.conversation.id)) {
            return prev.map(conv => 
              conv.id === data.conversation.id ? data.conversation : conv
            )
          }
          return [data.conversation, ...prev]
        })
        
        toast.success('Bạn đã được thêm vào nhóm mới')
        router.refresh()
      },
      // New handler for group creation success notification to the creator
      groupCreationSuccess: (data: { conversation: Conversation }) => {
        console.log('Group creation success:', data)
        joinConversation(data.conversation.id)
        
        setConversations(prev => {
          if (prev.some(conv => conv.id === data.conversation.id)) {
            return prev.map(conv => 
              conv.id === data.conversation.id ? data.conversation : conv
            )
          }
          return [data.conversation, ...prev]
        })
        
        toast.success('Group created successfully')
        router.refresh()
      },
      removedFromConversation: (data: { conversationId: number; removedBy?: number }) => {
        console.log('Removed from conversation event received:', data);
        
        // Immediately filter out the conversation from our state
        setConversations(prev => {
          // Log before filtering
          console.log('Conversations before filtering:', prev.map(c => c.id));
          
          const updatedList = prev.filter(conv => conv.id !== data.conversationId);
          
          // Log after filtering
          console.log('Filtered out conversation:', data.conversationId);
          console.log('Conversations after filtering:', updatedList.map(c => c.id));
          
          return updatedList;
        });
        
        // Force global state refresh
        router.refresh();
        
        // Check if the user is currently viewing this conversation
        const pathname = window.location.pathname;
        if (pathname.includes(`/chat/${data.conversationId}`)) {
          // Only show toast if we didn't leave voluntarily (someone removed us)
          if (data.removedBy !== undefined) {
            toast.error('You were removed from this group');
          }
          
          // Redirect to chat home
          console.log('Redirecting away from removed conversation');
          router.push('/chat');
        }
      },

      userAddedToConversation: (data: { 
        conversationId: number
        addedUserId: number
        conversation: Conversation
      }) => {
        console.log('User added to conversation:', data)
        setConversations(prev => {
          const exists = prev.some(conv => conv.id === data.conversationId)
          if (exists) {
            return prev.map(conv => conv.id === data.conversationId ? data.conversation : conv)
          }
          // If not exists, add to top (like addedToConversation)
          return [data.conversation, ...prev]
        })
        router.refresh()
      },      userRemovedFromConversation: (data: { 
        conversationId: number
        removedUserId: number
        conversation: Conversation
      }) => {
        console.log('User removed from conversation:', data)
        // Check if conversation data is available
        if (data.conversation) {
          setConversations(prev => 
            prev.map(conv => conv.id === data.conversationId ? data.conversation : conv)
          )
        } else {
          // If conversation data is not available (edge case), refresh to get latest state
          console.log('No conversation data in user removal event, forcing refresh')
        }
        
        // Always refresh to ensure data consistency
        router.refresh()
      },
        // Handle friend request acceptances - they create new conversations
      friendRequestAccepted: (data: {
        requestId: number,
        senderId: number,
        receiverId: number
      }) => {
        console.log('Friend request accepted, refreshing conversations:', data)
        // We'll do a full refresh to get the new conversation from the server
        router.refresh()
      }
    }
    
    socket.on('conversation:removed:from', handlers.removedFromConversation)
    socket.on('conversation:user:removed', handlers.userRemovedFromConversation)
    socket.on('conversation:added:to', handlers.addedToConversation)
    socket.on('conversation:user:added', handlers.userAddedToConversation)
    socket.on('friend:request:accepted', handlers.friendRequestAccepted)
    // New socket event listeners
    socket.on('conversation:added', handlers.conversationAdded)
    socket.on('conversation:group:created:success', handlers.groupCreationSuccess)
    
    return () => {
      socket.off('conversation:removed:from', handlers.removedFromConversation)
      socket.off('conversation:user:removed', handlers.userRemovedFromConversation)
      socket.off('conversation:added:to', handlers.addedToConversation)
      socket.off('conversation:user:added', handlers.userAddedToConversation)
      socket.off('friend:request:accepted', handlers.friendRequestAccepted)
      // Cleanup for new socket events
      socket.off('conversation:added', handlers.conversationAdded)
      socket.off('conversation:group:created:success', handlers.groupCreationSuccess)
    }
  }, [socket, isConnected, router, joinConversation])

  return { conversations }
}
