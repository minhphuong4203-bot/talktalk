import { z } from 'zod'

const customConversationRequestSchema = z.object({
  conversationId: z.coerce
    .number({
      invalid_type_error: 'conversationId must be a number.',
      required_error: 'conversationId is required.',
    })
    .refine(val => !isNaN(val), {
      message: 'conversationId must be a valid number.',
    }),
})

const sendMessageSchema = z.object({
  content: z.string().min(1, 'Message content cannot be empty'),
})

export { customConversationRequestSchema, sendMessageSchema }
