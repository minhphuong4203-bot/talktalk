'use client'

import { z } from 'zod'
import { Plus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useDebounceCallback } from 'usehooks-ts'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState, useTransition } from 'react'

import { User } from '@/types'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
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
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { TypographyLarge, TypographySmall } from '@/components/typography'
import { getUserByPhone } from '@/actions/user/user'
import { addFriend } from '@/actions/user/friend'
import { toast } from 'sonner'

const phoneSearchSchema = z.object({
  phoneNumber: z
    .string()
    .min(10, 'Phone number must be at least 10 digits')
    .max(10, 'Phone number must not exceed 10 digits')
    .regex(/^\+?[0-9]+$/, 'Must be a valid phone number'),
})

type PhoneSearchFormValues = z.infer<typeof phoneSearchSchema>

export function FindFriendsDialog() {
  const [searchResult, setSearchResult] = useState<User>()
  const [isPending, startTransition] = useTransition()
  const [addFriendStatus, setAddFriendStatus] = useState<boolean>(false)

  const form = useForm<PhoneSearchFormValues>({
    resolver: zodResolver(phoneSearchSchema),
    defaultValues: {
      phoneNumber: '',
    },
    mode: 'onChange',
  })

  const searchFriends = async (phone: string) => {
    if (!phoneSearchSchema.shape.phoneNumber.safeParse(phone).success) {
      return
    }

    try {
      const { data } = await getUserByPhone(phone)
      setSearchResult(data)
    } catch (error) {
      console.error('Error searching for friends:', error)
    }
  }

  const handleAddFriends = async (userId: number) => {
    const { success, message } = await addFriend(userId)
    if (!success) {
      toast.error(message)
      setAddFriendStatus(true)
    }
  }

  const debouncedSearch = useDebounceCallback(
    (value: string) => {
      startTransition(async () => {
        await searchFriends(value)
      })
    },
    500,
    { trailing: true }
  )

  const phoneNumber = form.watch('phoneNumber')

  useEffect(() => {
    if (phoneNumber && phoneNumber.length === 10) {
      debouncedSearch(phoneNumber)
    }
  }, [phoneNumber, debouncedSearch])

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Plus />
        </Button>
      </DialogTrigger>
      <DialogContent className='sm:max-w-[600px]'>
        <DialogHeader>
          <DialogTitle>Kết bạn</DialogTitle>
          <DialogDescription>
            Tìm bạn bè bằng số điện thoại. Hãy mời bạn bè của bạn tham gia TalkTalk!
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <div className='space-y-6'>
            <FormField
              control={form.control}
              name='phoneNumber'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Số điện thoại</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </Form>

        {searchResult ? (
          <div className='mt-4'>
            <TypographyLarge>Kết quả tìm kiếm</TypographyLarge>
            <div className='mt-2 space-y-2'>
              <div
                key={searchResult.id}
                className='flex items-center justify-between rounded-md border p-3'
              >
                <div className='flex items-center gap-3'>
                  <Avatar>
                    <AvatarImage
                      src={searchResult?.avatar || './profile-default.svg'}
                      alt='User Avatar'
                    />
                  </Avatar>
                  <div>
                    <p className='font-medium'>{searchResult.name}</p>
                    <p className='text-sm text-gray-500'>{searchResult.phoneNumber}</p>
                  </div>
                </div>
                <Button
                  size='sm'
                  onClick={() => handleAddFriends(searchResult.id)}
                  disabled={addFriendStatus}
                >
                  Gửi yêu cầu kết bạn
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <TypographySmall>Không tìm thấy kết quả</TypographySmall>
        )}
      </DialogContent>
    </Dialog>
  )
}
