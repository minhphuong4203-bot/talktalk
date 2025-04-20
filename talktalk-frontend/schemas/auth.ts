import { z } from 'zod'

export const RegisterSchema = z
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

export const LoginSchema = z.object({
  phoneNumber: z.string().regex(/^\d{10}$/, { message: 'Phone number must be 10 digits.' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
})

export const VerifyEmailSchema = z.object({
  email: z.string().email({ message: 'Invalid email address.' }),
  otp: z.string(),
})

export const ForgetPasswordSchema = z.object({
  email: z.string().email({ message: 'Invalid email address.' }),
})

export const ChangePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(6, { message: 'Current password must be at least 6 characters.' }),
    newPassword: z.string().min(6, { message: 'New password must be at least 6 characters.' }),
  })
  .refine(data => data.currentPassword !== data.newPassword, {
    message: "Passwords don't match",
  })

export const ResetPasswordSchema = z.object({
  email: z.string().email({ message: 'Invalid email address.' }),
  newPassword: z.string().min(6, { message: 'New password must be at least 6 characters.' }),
})

export const CreateGroupSchema = z.object({
  name: z.string().min(3, { message: 'Group name must be at least 3 characters.' }),
  participantIds: z.array(z.number()).min(2, { message: 'Please select at least 2 participants.' }),
})

export type RegisterSchemaType = z.infer<typeof RegisterSchema>
export type LoginSchemaType = z.infer<typeof LoginSchema>
export type VerifyEmailSchemaType = z.infer<typeof VerifyEmailSchema>
export type ForgetPasswordSchemaType = z.infer<typeof ForgetPasswordSchema>
export type ChangePasswordSchemaType = z.infer<typeof ChangePasswordSchema>
export type ResetPasswordSchemaType = z.infer<typeof ResetPasswordSchema>
export type CreateGroupSchemaType = z.infer<typeof CreateGroupSchema>