import { z } from 'zod'

const mediaAttachmentSchema = z.object({
  url: z.string().url('Media URL must be a valid URL'),
  fileName: z.string().optional(),
  fileType: z.string().optional(),
  fileSize: z.number().optional(),
  thumbnailUrl: z.string().url('Thumbnail URL must be a valid URL').optional(),
})

const sendMessageSchema = z.object({
  receiverId: z.number({
    required_error: 'Receiver ID is required',
    invalid_type_error: 'Receiver ID must be a number',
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
  receiverId: z.number({
    required_error: 'Receiver ID is required',
    invalid_type_error: 'Receiver ID must be a number',
  }),
})

type MediaAttachment = z.infer<typeof mediaAttachmentSchema>

export { sendMessageSchema, mediaAttachmentSchema, MediaAttachment, forwardMessageSchema }
