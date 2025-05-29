'use client'

import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Camera } from 'lucide-react'
import { User } from '@/types'
import { useRef, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { updateAvatar } from '@/actions/user/user'
import { useSocket } from '@/hooks/use-socket'

interface UserProfileFormProps {
  user: User
}

export function UserAvatarForm({ user }: UserProfileFormProps) {
  const [avatarUrl, setAvatarUrl] = useState<string>(user?.avatar || './profile-default.svg')
  const [isPending, startTransition] = useTransition()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { socket } = useSocket()

  const handleCameraClick = () => {
    // Trigger the hidden file input click when camera is clicked
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Show preview immediately
    const localUrl = URL.createObjectURL(file)
    setAvatarUrl(localUrl)

    startTransition(async () => {
      const formData = new FormData()
      formData.append('file', file)

      const { data, success } = await updateAvatar(formData)

      if (!success) {
        toast.error('Cập nhật ảnh đại diện thất bại!')
        setAvatarUrl(user?.avatar || './profile-default.svg')
        return
      }

      toast.success('Cập nhật ảnh đại diện thành công!')
      setAvatarUrl(data.avatar || './profile-default.svg')

      // Emit socket event for real-time avatar updates
      if (socket && data.avatar) {
        socket.emit('user:avatar:update', {
          avatar: data.avatar,
        })
      }
    })
  }

  return (
    <div className='relative'>
      <Avatar className='size-[140px] ring-2 ring-gray-200'>
        <AvatarImage
          src={avatarUrl}
          alt='User Avatar'
          width={500}
          height={500}
          className={isPending ? 'opacity-50' : ''}
        />
        {isPending && (
          <div className='absolute inset-0 flex items-center justify-center'>
            <div className='animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full'></div>
          </div>
        )}
      </Avatar>
      <div
        className='absolute bottom-0 right-0 bg-gray-200 border rounded-full p-2 z-50 cursor-pointer hover:bg-gray-300'
        onClick={handleCameraClick}
      >
        <Camera />
      </div>
      <input
        type='file'
        ref={fileInputRef}
        onChange={handleFileChange}
        accept='image/*'
        className='hidden'
      />
    </div>
  )
}
