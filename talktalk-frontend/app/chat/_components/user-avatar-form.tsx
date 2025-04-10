'use client'

import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Camera } from 'lucide-react'
import { User } from '@/types'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { updateAvatar } from '@/actions/user'

interface UserProfileFormProps {
  user: User
}

export function UserAvatarForm({ user }: UserProfileFormProps) {
  const [avatarUrl, setAvatarUrl] = useState<string>(user?.avatar || './profile-default.svg')
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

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
    setIsUploading(true)

    try {
      const response = await updateAvatar(file)

      if (response && response.data) {
        toast.success('Cập nhật ảnh đại diện thành công!')
        setAvatarUrl(response.data.avatar || './profile-default.svg')
      } else {
        throw new Error("Failed to update avatar")
      }
    } catch (error) {
      toast.error('Cập nhật ảnh đại diện thất bại. Vui lòng thử lại!')
      setAvatarUrl(user?.avatar || './profile-default.svg') // Revert on error
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className='relative'>
      <Avatar className='size-[140px] ring-2 ring-gray-200'>
        <AvatarImage
          src={avatarUrl}
          alt='User Avatar'
          width={500}
          height={500}
          className={isUploading ? 'opacity-50' : ''}
        />
        {isUploading && (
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
