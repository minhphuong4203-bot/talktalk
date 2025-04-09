import { z } from 'zod'

const phoneNumberSchema = z
  .string()
  .regex(/^\d{10}$/, { message: 'Phone number must be 10 digits.' })

const sendFriendRequestSchema = z.number().positive().int()

const friendRequestStatusSchema = z.object({
  requestId: z.number().positive().int(),
  status: z.enum(['PENDING', 'ACCEPTED', 'REJECTED']),
})

export { phoneNumberSchema, friendRequestStatusSchema, sendFriendRequestSchema }
