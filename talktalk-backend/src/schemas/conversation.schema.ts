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

const updateGroupInfoSchema = z.object({
  conversationId: z.coerce
    .number({
      invalid_type_error: 'conversationId must be a number.',
      required_error: 'conversationId is required.',
    })
    .refine(val => !isNaN(val), {
      message: 'conversationId must be a valid number.',
    }),
  name: z.string().optional(),
  avatar: z.string().optional(),
})

type UpdateGroupInfoSchema = z.infer<typeof updateGroupInfoSchema>

export { customConversationRequestSchema, updateGroupInfoSchema, UpdateGroupInfoSchema }
