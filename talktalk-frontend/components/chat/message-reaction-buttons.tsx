'use client'

import { useState, useEffect } from 'react'
import { Message, MessageReactions } from '@/types/message'
import { useMessageReactions } from '@/hooks/use-message-reactions'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { ReactionType } from '@/types/message'
import {
  Heart,
  ThumbsUp,
  Laugh,
  Flame,
  Frown,
  Angry,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { getMyInfo } from '@/actions/user/user'
import { MessageReactionsDialog } from './message-reactions-dialog'

interface MessageReactionButtonsProps {
  message: Message
  size?: 'sm' | 'md' | 'lg'
  showCount?: boolean
}

const reactionIcons = {
  [ReactionType.LIKE]: ThumbsUp,
  [ReactionType.LOVE]: Heart,
  [ReactionType.HAHA]: Laugh,
  [ReactionType.WOW]: Flame,
  [ReactionType.SAD]: Frown,
  [ReactionType.ANGRY]: Angry,
}

const reactionColors = {
  [ReactionType.LIKE]: 'text-blue-500',
  [ReactionType.LOVE]: 'text-red-500',
  [ReactionType.HAHA]: 'text-yellow-500',
  [ReactionType.WOW]: 'text-orange-500',
  [ReactionType.SAD]: 'text-gray-500',
  [ReactionType.ANGRY]: 'text-red-600',
}

export function MessageReactionButtons({ message, size = 'md', showCount = true }: MessageReactionButtonsProps) {
  const { toggleReaction } = useMessageReactions()
  const [isPopoverOpen, setIsPopoverOpen] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [userId, setUserId] = useState<number | null>(null)
  
  // Fetch the current user ID when the component mounts
  useEffect(() => {
    const fetchUserId = async () => {
      try {
        const { data: user } = await getMyInfo()
        if (user?.id) {
          setUserId(user.id)
        }
      } catch (error) {
        console.error('Failed to fetch current user ID:', error)
      }
    }
    
    fetchUserId()
  }, [])
  
  // No reactions if message is deleted
  if (message.isDeleted) {
    return null
  }
  
  // Helper to determine if user has reacted with a specific type
  const hasUserReacted = (type: ReactionType) => {
    // Ensure userReactions is initialized and is an array
    const userReactions = Array.isArray(message.userReactions) ? message.userReactions : []
    return userReactions.includes(type)
  }
  // Ensure message.reactions is properly initialized with all reaction types
  const reactions = message.reactions || {}
  
  // Count total reactions
  const totalReactions = Object.values(reactions).reduce((sum, count) => sum + count, 0)

  // Get all reaction types present in the message
  const presentReactionTypes = Object.entries(reactions)
    .filter(([_, count]) => count > 0)
    .map(([type]) => type as ReactionType)

  const handleReaction = (type: ReactionType) => {
    if (!message.id || !userId) return

    toggleReaction(message.id, message.conversationId, type)
    // Don't close the popover anymore to allow adding multiple reactions
    // setIsPopoverOpen(false)
  }

  // Size classes for the reaction buttons
  const sizeClasses = {
    sm: 'h-6 w-6',
    md: 'h-8 w-8',
    lg: 'h-10 w-10',
  }
  
  return (
    <div className="flex items-center gap-1 mt-1">
      {/* Show reaction count button only when there are reactions */}
      {totalReactions > 0 && (
        <button 
          onClick={() => setIsDialogOpen(true)}
          className="flex items-center gap-1 text-xs text-gray-500 bg-gray-100 dark:bg-gray-800 rounded-full px-2 py-0.5 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
        >
          <div className="flex items-center -space-x-1">
            {presentReactionTypes.slice(0, 3).map((type) => {
              const Icon = reactionIcons[type as ReactionType]
              return (
                <span 
                  key={type} 
                  className={cn(
                    "inline-flex items-center justify-center rounded-full",
                    reactionColors[type as ReactionType]
                  )}
                >
                  <Icon size={12} />
                </span>
              )
            })}
          </div>
          <span className="ml-1">{totalReactions}</span>
        </button>
      )}
      
      {/* Reactions dialog - always render it to support proper tabs */}
      <MessageReactionsDialog 
        open={isDialogOpen} 
        onOpenChange={setIsDialogOpen}
        messageId={message.id || 0}
        conversationId={message.conversationId}
        existingReactions={message.reactions}
      />      {/* Quick reaction button - thumbs up - style to ensure visibility */}
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          "h-7 w-7 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 border border-gray-200 dark:border-gray-700",
          hasUserReacted(ReactionType.LIKE) && "text-blue-500 border-blue-300"
        )}
        onClick={() => handleReaction(ReactionType.LIKE)}
      >
        <ThumbsUp className="h-4 w-4" />
      </Button>
      
      {/* Reaction picker */}
      <Popover open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <span className="text-xs">+</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-2 flex gap-1" align="start">
          {Object.entries(reactionIcons).map(([type, Icon]) => (
            <Button
              key={type}
              variant="ghost"
              size="icon"
              className={cn(
                "rounded-full hover:bg-gray-100 dark:hover:bg-gray-800",
                hasUserReacted(type as ReactionType) && reactionColors[type as ReactionType]
              )}
              onClick={() => handleReaction(type as ReactionType)}
            >
              <Icon className={cn(sizeClasses[size])} />
            </Button>
          ))}
        </PopoverContent>
      </Popover>
    </div>
  )
}
