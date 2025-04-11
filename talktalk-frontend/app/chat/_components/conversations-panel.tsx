import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { ConversationsHeader } from '@/app/chat/_components/conversations-header'
import { FindFriendsDialog } from '@/app/chat/_components/find-friends-dialog'
import { ListConversations } from '@/app/chat/_components/list-conversations'
import { getConversations } from '@/actions/conversation'
import { getMyInfo } from '@/actions/user/user'

export async function ConversationsPanel() {

  return (
    <div className='flex h-screen flex-col'>
      <ConversationsHeader />
      <Separator />
      <ScrollArea className='flex-1 relative'>
        <ListConversations />

        {/*Add friend button*/}
        <div className='absolute right-6 bottom-10 z-10'>
          <FindFriendsDialog />
        </div>
      </ScrollArea>
    </div>
  )
}
