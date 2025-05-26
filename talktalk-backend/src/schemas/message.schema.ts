import { z } from 'zod'

const mediaAttachmentSchema = z.object({
  url: z.string().url('Media URL must be a valid URL'),
  fileName: z.string().optional(),
  fileType: z.string().optional(),
  fileSize: z.number().optional(),
  thumbnailUrl: z.string().url('Thumbnail URL must be a valid URL').optional(),
})

const sendMessageSchema = z.object({
  conversationId: z.number({
    required_error: 'Conversation ID is required',
    invalid_type_error: 'Conversation ID must be a number',
  }),
  content: z.string().min(1, 'Message content cannot be empty'),
  replyToId: z.number().optional(),
  mediaAttachments: z.array(mediaAttachmentSchema).optional(),
})

const forwardMessageSchema = z.object({
  messageId: z.number({
    required_error: 'Message ID is required',
    invalid_type_error: 'Message ID must be a number',
  }),
  conversationId: z.number({
    required_error: 'Conversation ID is required',
    invalid_type_error: 'Conversation ID must be a number',
  }),
})

const replyMessageSchema = z.object({
  conversationId: z.number({
    required_error: 'Conversation ID is required',
    invalid_type_error: 'Conversation ID must be a number',
  }),
  content: z.string().min(1, 'Message content cannot be empty'),
  replyToId: z.number({
    required_error: 'Reply To ID is required',
    invalid_type_error: 'Reply To ID must be a number',
  }),
  mediaAttachments: z.array(mediaAttachmentSchema).optional(),
})

const pinMessageSchema = z.object({
  messageId: z.number({
    required_error: 'Message ID is required',
    invalid_type_error: 'Message ID must be a number',
  }),
})

const searchMessageSchema = z.object({
  q: z.string().min(1, 'Search query is required').max(500, 'Search query too long'),
  conversationId: z.coerce.number().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
})

type MediaAttachment = z.infer<typeof mediaAttachmentSchema>
type SendMessage = z.infer<typeof sendMessageSchema>
type ForwardMessage = z.infer<typeof forwardMessageSchema>
type PinMessage = z.infer<typeof pinMessageSchema>
type SearchMessage = z.infer<typeof searchMessageSchema>

export {
  sendMessageSchema,
  mediaAttachmentSchema,
  forwardMessageSchema,
  replyMessageSchema,
  pinMessageSchema,
  searchMessageSchema,
  MediaAttachment,
  SendMessage,
  ForwardMessage,
  PinMessage,
  SearchMessage,
}
