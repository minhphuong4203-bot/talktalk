'use client'

import { updateMyInfo } from '@/actions/user/user'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { User } from '@/types'
import { zodResolver } from '@hookform/resolvers/zod'
import { redirect } from 'next/navigation'
import { useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { useSocket } from '@/hooks/use-socket'

// Define form schema using zod
const profileSchema = z.object({
  name: z.string().min(2, {
    message: 'Name must be at least 2 characters.',
  }),
  bio: z
    .string()
    .max(160, {
      message: 'Bio must not exceed 160 characters.',
    })
    .optional(),
})

export type ProfileSchemaType = z.infer<typeof profileSchema>

interface UserProfileFormProps {
  user: User
}

export function UserProfileForm({ user }: UserProfileFormProps) {
  const [isPending, startTransition] = useTransition()
  const { socket } = useSocket()

  // Initialize form with react-hook-form
  const form = useForm<ProfileSchemaType>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name || '',
      bio: user?.bio || '',
    },
  })

  // Form submission handler
  async function onSubmit(values: ProfileSchemaType) {
    startTransition(async () => {
      const { success } = await updateMyInfo(values)

      if (!success) {
        toast.error('Cập nhật thông tin thất bại. Vui lòng thử lại!')
        return
      }

      // Emit socket event for real-time updates
      if (socket) {
        socket.emit('user:info:update', {
          name: values.name,
          bio: values.bio,
        })
      }

      toast.success('Cập nhật thông tin thành công!')
    })
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-6'>
        <FormField
          control={form.control}
          name='name'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Họ tên</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name='bio'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Giới thiệu</FormLabel>
              <FormControl>
                <Textarea placeholder='Mô tả bản thân bạn' className='resize-none' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type='submit' disabled={isPending} className='w-full'>
          Lưu
        </Button>
      </form>
    </Form>
  )
}
