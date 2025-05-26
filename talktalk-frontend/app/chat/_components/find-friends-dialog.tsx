'use client'

import { z } from 'zod'
import { Plus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useDebounceCallback } from 'usehooks-ts'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState, useTransition } from 'react'
import { useSocket } from '@/hooks/use-socket'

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
  const { socket, isConnected } = useSocket()
  const [requestedUserId, setRequestedUserId] = useState<number | null>(null)
  const [isOpen, setIsOpen] = useState(false)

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
      
      // Reset request status for new search
      setAddFriendStatus(false)
      setRequestedUserId(null)
      
      console.log('Found user:', data?.id)
    } catch (error) {
      console.error('Error searching for friends:', error)
      setSearchResult(undefined)
    }
  }
    const handleAddFriends = async (userId: number) => {
    try {
      const { success, message } = await addFriend(userId)
      if (success) {
        toast.success('Yêu cầu kết bạn đã được gửi')
        setAddFriendStatus(true)
        setRequestedUserId(userId) // Store the ID of the user we've sent a request to
        console.log('Setting requestedUserId to:', userId)
        
        // Emit socket event to notify the receiver
        if (socket && isConnected) {
          socket.emit('friend:request:send', { receiverId: userId })
          console.log('Socket friend request sent:', { receiverId: userId })
        } else {
          console.warn('Socket not connected, friend request notification skipped')
        }
      } else {
        toast.error(message)
        setAddFriendStatus(true)
      }
    } catch (error) {
      console.error('Error sending friend request:', error)
      toast.error('Có lỗi xảy ra khi gửi yêu cầu kết bạn')
      setAddFriendStatus(false)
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
  // Listen for friend request rejections and acceptances to reset button state
  useEffect(() => {
    if (!socket || !isConnected) return
      const handleRequestRejected = (data: { requestId: number, senderId: number, receiverId: number }) => {
      console.log('Friend request rejected:', data)
      
      // If our requestedUserId matches the senderId in the notification data
      // OR if we're the sender (data.senderId === our stored requestedUserId)
      if (requestedUserId !== null) {
        console.log('Resetting friend request button state, requestedUserId:', requestedUserId)
        console.log('Sender ID from event:', data.senderId)
        setAddFriendStatus(false)
        setRequestedUserId(null)
      }
    }
      const handleRequestAccepted = (data: { requestId: number, senderId: number, receiverId: number }) => {
      console.log('Friend request accepted:', data)
      
      // If our requestedUserId matches the senderId or receiverId in the notification
      if (requestedUserId !== null) {
        console.log('Friend request accepted for our request, keeping button disabled')
        // We keep addFriendStatus true since they're now friends
        setRequestedUserId(null)
      }
    }
      socket.on('friend:request:rejected', (data) => {
      console.log('RECEIVED friend:request:rejected event in FindFriendsDialog:', data)
      console.log('Current requestedUserId:', requestedUserId)
      console.log('Current searchResult:', searchResult?.id)
      handleRequestRejected(data)
    })
    socket.on('friend:request:accepted', (data) => {
      console.log('RECEIVED friend:request:accepted event in FindFriendsDialog:', data) 
      console.log('Current requestedUserId:', requestedUserId)
      console.log('Current searchResult:', searchResult?.id)
      handleRequestAccepted(data)
    })
      return () => {
      socket.off('friend:request:rejected')
      socket.off('friend:request:accepted')
    }
  }, [socket, isConnected, requestedUserId])  // Reset all state when dialog closes
  const handleDialogOpenChange = (open: boolean) => {
    setIsOpen(open)
    
    // Reset state when dialog is closed
    if (!open) {
      console.log('Closing dialog, resetting all state')
      setSearchResult(undefined)
      setAddFriendStatus(false)
      setRequestedUserId(null)
      
      // Reset form to default values
      form.reset({
        phoneNumber: '',
      })
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleDialogOpenChange}>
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
                </div>                <Button
                  size='sm'
                  onClick={() => handleAddFriends(searchResult.id)}
                  disabled={addFriendStatus}
                >
                  {addFriendStatus ? 'Đã gửi yêu cầu' : 'Gửi yêu cầu kết bạn'}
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
