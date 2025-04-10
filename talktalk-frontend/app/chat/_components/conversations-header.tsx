import { getMyInfo } from '@/actions/user/user'
import { TypographyLarge } from '@/components/typography'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LogoutButton } from '@/app/chat/_components/logout-button'
import { UserInfoDialog } from '@/app/chat/_components/user-info-dialog'

export async function ConversationsHeader() {
  const { data: user } = await getMyInfo()

  return (
    <div className='p-4 flex items-center justify-between'>
      <div className='flex items-center justify-center gap-2'>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Avatar className='cursor-pointer'>
              <AvatarImage src={user?.avatar || './profile-default.svg'} alt='User Avatar' />
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align='start'>
            <DropdownMenuItem asChild>
              <UserInfoDialog user={user} />
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <LogoutButton />
          </DropdownMenuContent>
        </DropdownMenu>
        <TypographyLarge>{user.name}</TypographyLarge>
      </div>
    </div>
  )
}
