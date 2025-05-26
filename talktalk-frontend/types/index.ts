export * from './user'
export * from './message'
export * from './auth'
export * from './conversation'

import { MessageReactions, ReactionType } from './message'

export type ReactionResponse = {
  success: boolean
  data: {
    messageId: number
    type?: ReactionType
    count?: number
    reactions?: MessageReactions
    added?: boolean
    deleted?: boolean
    userReactions?: ReactionType[]
    reactionDetails?: {
      [key in ReactionType]: Array<{
        id: number
        name: string
        avatar: string | null
        type: ReactionType
      }>
    }
  }
}
