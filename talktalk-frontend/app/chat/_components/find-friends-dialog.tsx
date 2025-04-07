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
import { TypographyLarge } from '@/components/typography'

const phoneSearchSchema = z.object({
  phoneNumber: z
    .string()
    .min(10, 'Phone number must be at least 10 digits')
    .max(10, 'Phone number must not exceed 10 digits')
    .regex(/^\+?[0-9]+$/, 'Must be a valid phone number'),
})

type PhoneSearchFormValues = z.infer<typeof phoneSearchSchema>

export function FindFriendsDialog() {
  const [searchResults, setSearchResults] = useState<User[]>([])
  const [isPending, startTransition] = useTransition()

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

    console.log('Searching for:', phone)

    try {
      // Simulate API response
      await new Promise(resolve => setTimeout(resolve, 1000))

      // Example search results
      setSearchResults([
        {
          id: 1,
          name: 'Anh Tuan',
          phoneNumber: phone,
          avatar: '',
          bio: '',
          email: 'atuandev@gmail.com',
          createdAt: '',
          updatedAt: '',
        },
      ])
    } catch (error) {
      console.error('Error searching for friends:', error)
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

        {searchResults.length > 0 && (
          <div className='mt-4'>
            <TypographyLarge>Kết quả tìm kiếm</TypographyLarge>
            <div className='mt-2 space-y-2'>
              {searchResults.map(result => (
                <div
                  key={result.id}
                  className='flex items-center justify-between rounded-md border p-3'
                >
                  <div className='flex items-center gap-3'>
                    <Avatar>
                      <AvatarImage
                        src={result?.avatar || './profile-default.svg'}
                        alt='User Avatar'
                      />
                    </Avatar>
                    <div>
                      <p className='font-medium'>{result.name}</p>
                      <p className='text-sm text-gray-500'>{result.phoneNumber}</p>
                    </div>
                  </div>
                  <Button size='sm'>Gửi yêu cầu kết bạn</Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
