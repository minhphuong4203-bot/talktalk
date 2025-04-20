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
import { Dialog, DialogTrigger } from '@/components/ui/dialog'
import { Settings, UserIcon, Users, UsersIcon } from 'lucide-react'
import { getFriendRequests, getMyFriends } from '@/actions/user/friend'
import { FriendRequestDialog } from '@/app/chat/_components/friend-request-dialog'
import { Button } from '@/components/ui/button'
import { SettingsDialog } from './settings-dialog'
import { CreateGroupDialog } from './create-group-dialog'

export async function ConversationsHeader() {
  const { data: user } = await getMyInfo()
  const { data: friendRequests } = await getFriendRequests()
  const { data: friends } = await getMyFriends()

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
              <Dialog>
                <DialogTrigger asChild>
                  <div className='flex items-center cursor-pointer p-2'>
                    <UserIcon className='mr-2 h-4 w-4' />
                    <span>Thông tin cá nhân</span>
                  </div>
                </DialogTrigger>
                <UserInfoDialog user={user} />
              </Dialog>
            </DropdownMenuItem>

            <DropdownMenuItem asChild>
              <Dialog>
                <DialogTrigger asChild>
                  <div className='flex items-center cursor-pointer p-2'>
                    <UsersIcon className='mr-2 h-4 w-4' />
                    <span>Yêu cầu kết bạn</span>
                  </div>
                </DialogTrigger>
                <FriendRequestDialog friendRequests={friendRequests} />
              </Dialog>
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <LogoutButton />
          </DropdownMenuContent>
        </DropdownMenu>
        <TypographyLarge>{user.name}</TypographyLarge>
      </div>

      <div className='flex items-center gap-2'>
        <CreateGroupDialog friends={friends} />

        <Dialog>
          <DialogTrigger asChild>
            <Button variant='ghost' size='icon'>
              <Settings size={20} />
            </Button>
          </DialogTrigger>
          <SettingsDialog />
        </Dialog>
      </div>
    </div>
  )
}
