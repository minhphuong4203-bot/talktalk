'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'

import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { CreateGroupSchema, CreateGroupSchemaType } from '@/schemas/auth'
import { User } from '@/types'
import { createGroupConversation } from '@/actions/conversation'
import { toast } from 'sonner'
import { Users } from 'lucide-react'
import { useGroupConversation } from '@/hooks/use-group-conversation'
import { useSocket } from '@/hooks/use-socket'

interface CreateGroupDialogProps {
  friends: User[]
}

export function CreateGroupDialog({ friends }: CreateGroupDialogProps) {
  const [selectedFriends, setSelectedFriends] = useState<number[]>([])
  const [isPending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)
  const { notifyGroupCreation } = useGroupConversation()
  const { socket, isConnected } = useSocket()

  const form = useForm<CreateGroupSchemaType>({
    resolver: zodResolver(CreateGroupSchema),
    defaultValues: {
      name: '',
      participantIds: [],
    },
  })

  const toggleFriendSelection = (friendId: number) => {
    setSelectedFriends(current => {
      const isSelected = current.includes(friendId)
      const newSelection = isSelected
        ? current.filter(id => id !== friendId)
        : [...current, friendId]

      form.setValue('participantIds', newSelection)
      return newSelection
    })
  }
  const onSubmit = async (values: CreateGroupSchemaType) => {
    startTransition(async () => {
      const response = await createGroupConversation(values)
      if (response.success) {
        // Get the newly created conversation ID from the response
        const conversationId = response.data?.id
        
        if (conversationId && socket && isConnected) {
          // Notify all participants about the new group using socket
          await notifyGroupCreation(conversationId, values.participantIds)
        }
        
        toast.success('Tạo nhóm thành công')
        setOpen(false)
        // Reset form state
        form.reset()
        setSelectedFriends([])
      } else {
        toast.error(response.message || 'Failed to create group')
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant='ghost' size='icon'>
          <Users size={20} />
        </Button>
      </DialogTrigger>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle>Tạo nhóm</DialogTitle>
          <DialogDescription>Tạo một nhóm mới và thêm bạn bè vào nhóm.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className='space-y-6'>
            <FormField
              control={form.control}
              name='name'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tên nhóm</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className='space-y-2'>
              <FormLabel>Chọn bạn bè</FormLabel>
              <div className='max-h-60 overflow-y-auto space-y-2 border rounded-md p-2'>
                {friends.length > 0 ? (
                  friends.map(friend => (
                    <div
                      key={friend.id}
                      className='flex items-center space-x-3 p-2 hover:bg-muted rounded-md cursor-pointer'
                    >
                      <Checkbox
                        checked={selectedFriends.includes(friend.id)}
                        onCheckedChange={() => toggleFriendSelection(friend.id)}
                      />
                      <Avatar className='h-8 w-8'>
                        <AvatarImage src={friend.avatar || '/profile-default.svg'} />
                      </Avatar>
                      <span>{friend.name}</span>
                    </div>
                  ))
                ) : (
                  <div className='py-3 text-center text-muted-foreground'>No friends found</div>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button
                type='submit'
                loading={isPending}
                className='w-full'
                disabled={isPending || selectedFriends.length < 2}
              >
                Tạo nhóm
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
