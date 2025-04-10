import { z } from 'zod'

export const customConversationRequestSchema = z.object({
  conversationId: z.coerce.number({
    invalid_type_error: 'conversationId must be a number.',
    required_error: 'conversationId is required.',
  }),
})
