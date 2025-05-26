'use client'

import { useState, useEffect } from 'react'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ReactionType } from '@/types/message'
import {
  Heart,
  ThumbsUp,
  Laugh,
  Flame,
  Frown,
  Angry
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getMessageReactions } from '@/actions/reaction'

// Reaction icon mapping
const reactionIcons = {
  [ReactionType.LIKE]: ThumbsUp,
  [ReactionType.LOVE]: Heart,
  [ReactionType.HAHA]: Laugh,
  [ReactionType.WOW]: Flame,
  [ReactionType.SAD]: Frown,
  [ReactionType.ANGRY]: Angry,
}

// Reaction color mapping
const reactionColors = {
  [ReactionType.LIKE]: 'text-blue-500',
  [ReactionType.LOVE]: 'text-red-500',
  [ReactionType.HAHA]: 'text-yellow-500',
  [ReactionType.WOW]: 'text-orange-500',
  [ReactionType.SAD]: 'text-gray-500',
  [ReactionType.ANGRY]: 'text-red-600',
}

interface MessageReactionsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  messageId: number
  conversationId: number
  existingReactions?: Record<string, number>
}

interface ReactionUser {
  id: number
  name: string
  avatar: string | null
  type: ReactionType
}

export function MessageReactionsDialog({ 
  open, 
  onOpenChange, 
  messageId,
  conversationId,
  existingReactions
}: MessageReactionsDialogProps) {
  const [reactions, setReactions] = useState<Record<ReactionType, ReactionUser[]>>({
    LIKE: [],
    LOVE: [],
    HAHA: [],
    WOW: [],
    SAD: [],
    ANGRY: []
  })
  const [activeTab, setActiveTab] = useState<ReactionType>(ReactionType.LIKE)
  const [loading, setLoading] = useState(false)

  // Calculate total reactions and determine active tab
  const reactionCounts: Record<ReactionType, number> = Object.entries(reactions)
    .reduce((acc, [type, users]) => {
      acc[type as ReactionType] = users.length
      return acc
    }, {} as Record<ReactionType, number>)
    const totalReactions = Object.values(reactionCounts).reduce((sum, count) => sum + count, 0)
    
  // Fetch reactions when dialog opens
  useEffect(() => {
    if (open && messageId) {
      // Reset reactions before fetching to avoid stale data
      setReactions({
        LIKE: [],
        LOVE: [],
        HAHA: [],
        WOW: [],
        SAD: [],
        ANGRY: []
      })
      // Immediate fetch when dialog opens
      fetchReactions()
    }
  }, [open, messageId, conversationId])

  // Set active tab to the first reaction type with users
  useEffect(() => {
    if (open) {
      const firstNonEmptyTab = Object.entries(reactions)
        .find(([_, users]) => users.length > 0)?.[0] as ReactionType
      
      if (firstNonEmptyTab) {
        setActiveTab(firstNonEmptyTab)
      } else {
        // Default to LIKE tab if no reactions
        setActiveTab(ReactionType.LIKE)
      }
    }
  }, [reactions, open])
  
  // Use existingReactions for immediate display
  useEffect(() => {
    if (open && existingReactions && Object.keys(existingReactions).length > 0) {
      // Show existing reactions immediately while fetching details
      console.log('Using existing reactions for initial display:', existingReactions);
    }
  }, [open, existingReactions]);
  
  const fetchReactions = async () => {
    if (!messageId || !conversationId) return
    
    setLoading(true)
    try {
      console.log(`Fetching reactions for message ${messageId} in conversation ${conversationId}`)
      const response = await getMessageReactions(messageId, conversationId)
      
      if (response?.data?.reactionDetails) {
        // Convert the data to match our ReactionUser interface
        const formattedReactions: Record<ReactionType, ReactionUser[]> = {
          [ReactionType.LIKE]: [],
          [ReactionType.LOVE]: [],
          [ReactionType.HAHA]: [],
          [ReactionType.WOW]: [],
          [ReactionType.SAD]: [],
          [ReactionType.ANGRY]: []
        }
        
        // Process each reaction type
        Object.entries(response.data.reactionDetails).forEach(([type, users]) => {
          // Only process reaction types we support in our UI
          if (type in ReactionType) {
            // Map each user to our ReactionUser interface
            formattedReactions[type as ReactionType] = (users as any[]).map(user => ({
              id: user.id,
              name: user.name,
              avatar: user.avatar || null,
              type: type as ReactionType
            }))
          }
        })
        
        console.log('Loaded reactions:', formattedReactions)
        setReactions(formattedReactions)
      } else {
        console.warn('No reaction details in response:', response)
      }
    } catch (error) {
      console.error('Failed to fetch message reactions:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reactions</DialogTitle>
        </DialogHeader>        {loading && !existingReactions ? (
          <div className="py-8 flex justify-center">
            <div className="animate-spin h-6 w-6 border-2 border-primary rounded-full border-t-transparent"></div>
          </div>
        ) : totalReactions === 0 && (!existingReactions || Object.values(existingReactions).every(count => count === 0)) ? (
          <div className="py-8 text-center text-gray-500">
            No reactions yet
          </div>
        ) : (
          <Tabs defaultValue={activeTab} value={activeTab} onValueChange={(value) => setActiveTab(value as ReactionType)}>
            <TabsList className="grid grid-cols-6">
              {/* Always show all possible reaction tabs, so tabs are displayed immediately when a reaction is added */}              {Object.entries(reactionIcons).map(([type, Icon]) => {
                // Use existing reaction count if available, otherwise use the fetched user count
                const userCount = reactionCounts[type as ReactionType] || 0;
                const existingCount = existingReactions?.[type] || 0;
                // During loading, use existing counts; after loading, use fetched data
                const count = loading ? existingCount : userCount;
                
                return (
                  <TabsTrigger 
                    key={type} 
                    value={type}
                    disabled={count === 0}
                    className={cn(
                      "flex flex-col gap-1 py-2",
                      count === 0 && "opacity-40"
                    )}
                  >
                    <Icon className={cn('h-5 w-5', reactionColors[type as ReactionType])} />
                    <span className="text-xs">{count}</span>
                  </TabsTrigger>
                )
              })}
            </TabsList>

            {/* Render content for all reaction types, empty or not */}
            {Object.entries(reactions).map(([type, users]) => (
              <TabsContent key={type} value={type} className="max-h-60 overflow-y-auto">
                <div className="space-y-2 py-2">
                  {users.length > 0 ? (
                    users.map(user => (
                      <div key={user.id} className="flex items-center space-x-3 px-1 py-2">
                        <Avatar>
                          <AvatarImage src={user.avatar || '/profile-default.svg'} alt={user.name} />
                        </Avatar>
                        <div>
                          <p className="text-sm font-medium">{user.name}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-gray-500 py-4">No users with this reaction</p>
                  )}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}
