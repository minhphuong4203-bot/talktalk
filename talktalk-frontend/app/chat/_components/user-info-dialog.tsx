import { DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { User } from '@/types'
import { TypographySmall } from '@/components/typography'
import { UserProfileForm } from '@/app/chat/_components/user-profile-form'
import { UserAvatarForm } from '@/app/chat/_components/user-avatar-form'

interface UserInfoDialogProps {
  user: User
}

export function UserInfoDialog({ user }: UserInfoDialogProps) {
  return (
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
  )
}
