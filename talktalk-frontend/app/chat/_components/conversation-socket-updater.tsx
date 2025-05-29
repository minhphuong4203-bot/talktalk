'use client'

import { useSocket } from '@/hooks/use-socket'
import { useFriendRequests } from '@/hooks/use-friend-requests'
import { Conversation } from '@/types'
import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'

interface ConversationSocketUpdaterProps {
  conversations: Conversation[]
}

export function ConversationSocketUpdater({ conversations }: ConversationSocketUpdaterProps) {
  const { socket, isConnected } = useSocket()
  const router = useRouter()
  const previousConversationsRef = useRef<number[]>([])
    // Set up friend request notifications - this will handle notifications 
  // when someone accepts your friend requests
  const { latestAcceptedRequest } = useFriendRequests({ 
    socket, 
    isConnected, 
    showNotifications: true 
  })
  
  // When someone accepts your friend request, a new conversation is created
  // This effect ensures we refresh the conversation list
  useEffect(() => {
    if (latestAcceptedRequest) {
      console.log('Friend request was accepted, refreshing conversations', latestAcceptedRequest)
      router.refresh()
    }
  }, [latestAcceptedRequest, router])

  // Join all conversation rooms on mount or when the list changes
  useEffect(() => {
    if (!socket || !isConnected || !conversations.length) return

    const currentIds = conversations.map(conv => conv.id)
    const previousIds = previousConversationsRef.current
    
    // Find conversations to join (new ones)
    const conversationsToJoin = conversations.filter(
      conv => !previousIds.includes(conv.id)
    )
    
    // Join new conversation rooms
    conversationsToJoin.forEach(conversation => {
      console.log(`Joining room for conversation: ${conversation.id}`)
      socket.emit('conversation:join', { conversationId: conversation.id })
    })
    
    // Update the ref for the next comparison
    previousConversationsRef.current = currentIds
    
    return () => {
      // Leave conversation rooms on unmount or when removed from the list
      conversations.forEach(conversation => {
        socket.emit('conversation:leave', { conversationId: conversation.id })
      })
    }
  }, [socket, isConnected, conversations])  // Listen for global events that affect the conversation list
  useEffect(() => {
    if (!socket || !isConnected) return
    
    // We're already handling these events in the useConversationListUpdate hook,
    // but we'll register some listeners here for additional system handling
    
    const handleSystemEvent = (data: any) => {
      // Log important events for debugging
      console.log('System event received in socket-updater:', data)
      
      // Force a refresh of the server components when a significant event happens
      // that affects the conversation list to ensure data consistency
      router.refresh()
    }
    
    // Handle specific leave events that require special attention
    const handleLeaveEvent = (data: any) => {
      console.log('Leave event received in socket-updater:', data)
      
      // If this is an actual leave (not just navigating away), refresh to update UI
      if (data.isActualLeave) {
        console.log('Actual leave detected, refreshing conversation list')
        
        // Using setTimeout to ensure this happens after other event processing
        setTimeout(() => {
          router.refresh()
        }, 500)
      }
    }
    
    // Register all relevant conversation events
    socket.on('conversation:user:added', handleSystemEvent)
    socket.on('conversation:user:removed', handleSystemEvent)
    socket.on('conversation:removed:from', handleSystemEvent)
    socket.on('conversation:leave', handleLeaveEvent)
    socket.on('conversation:update:info', handleSystemEvent)
    // Add new event listeners for group creation
    socket.on('conversation:added', handleSystemEvent)
    socket.on('conversation:group:created:success', handleSystemEvent)
    
    return () => {
      socket.off('conversation:user:added', handleSystemEvent)
      socket.off('conversation:user:removed', handleSystemEvent)
      socket.off('conversation:removed:from', handleSystemEvent)
      socket.off('conversation:leave', handleLeaveEvent)
      socket.off('conversation:update:info', handleSystemEvent)
      // Clean up new group creation event listeners
      socket.off('conversation:added', handleSystemEvent)
      socket.off('conversation:group:created:success', handleSystemEvent)
    }
  }, [socket, isConnected, router])

  // This component doesn't render anything, it just handles socket connections
  return null
}
