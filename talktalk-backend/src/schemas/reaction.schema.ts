import { z } from 'zod'
import { ReactionType } from '@/types/prisma.types'

export const addReactionSchema = z.object({
  messageId: z.number(),
  type: z.nativeEnum(ReactionType),
})

export const deleteReactionSchema = z.object({
  messageId: z.number(),
  type: z.nativeEnum(ReactionType),
})

export type AddReactionInput = z.infer<typeof addReactionSchema>
export type DeleteReactionInput = z.infer<typeof deleteReactionSchema>