import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Camera, UserIcon } from 'lucide-react'
import { User } from '@/types'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { TypographySmall } from '@/components/typography'
import { UserProfileForm } from '@/app/chat/_components/user-profile-form'
import { UserAvatarForm } from '@/app/chat/_components/user-avatar-form'

interface UserInfoDialogProps {
  user: User
}

export function UserInfoDialog({ user }: UserInfoDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <div className='flex items-center cursor-pointer p-2'>
          <UserIcon className='mr-2 h-4 w-4' />
          <span>Thông tin cá nhân</span>
        </div>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Thông tin cá nhân</DialogTitle>
        </DialogHeader>

        <div className='flex items-center flex-col gap-4'>
          <UserAvatarForm user={user} />
          <div>
            <TypographySmall className='text-gray-500'>{user?.phoneNumber}</TypographySmall>
          </div>
        </div>

        <div className='mt-4'>
          <UserProfileForm user={user} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
