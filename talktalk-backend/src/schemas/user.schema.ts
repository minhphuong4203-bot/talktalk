import { z } from 'zod'

const phoneNumberSchema = z
  .string()
  .regex(/^\d{10}$/, { message: 'Phone number must be 10 digits.' })

const sendFriendRequestSchema = z.number().positive().int()

const friendRequestStatusSchema = z.object({
  requestId: z.number().positive().int(),
  status: z.enum(['PENDING', 'ACCEPTED', 'REJECTED']),
})

const customEmailRequestSchema = z.object({
  email: z.string().email({ message: 'Invalid email address.' }),
})

const customOTPRequestSchema = z.object({
  email: z.string().email({ message: 'Invalid email address.' }),
  otp: z.string().length(6, { message: 'OTP must be 6 digits.' }),
})
// Reset password request validation
const customResetPasswordRequestSchema = z.object({
  email: z.string().email({ message: 'Invalid email address.' }),
  newPassword: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
})
export {
  phoneNumberSchema,
  friendRequestStatusSchema,
  sendFriendRequestSchema,
  customEmailRequestSchema,
  customOTPRequestSchema,
  customResetPasswordRequestSchema,
}
