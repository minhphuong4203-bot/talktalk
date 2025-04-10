import { z } from 'zod'

const registerSchema = z
  .object({
    phoneNumber: z.string().regex(/^\d{10}$/, { message: 'Phone number must be 10 digits.' }),
    name: z.string().min(3, { message: 'Name must be at least 3 characters.' }),
    email: z.string().email({ message: 'Invalid email address.' }),
    password: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
    confirmPassword: z.string(),
  })
  .refine(data => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
  })

const loginSchema = z.object({
  phoneNumber: z.string().regex(/^\d{10}$/, { message: 'Phone number must be 10 digits.' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
})

const refreshTokenSchema = z.object({
  refreshToken: z.string({
    required_error: 'Refresh token is required',
  }),
})

export { registerSchema, loginSchema, refreshTokenSchema }
