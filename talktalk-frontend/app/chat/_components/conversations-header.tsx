import Link from 'next/link'
import { UserIcon } from 'lucide-react'

import { getMyInfo } from '@/actions/user'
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
              <Link href='/chat' className='flex items-center'>
                <UserIcon className='mr-2 h-4 w-4' />
                <span>Thông tin cá nhân</span>
              </Link>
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
