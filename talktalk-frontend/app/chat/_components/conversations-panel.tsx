import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { getMyInfo } from '@/actions/user'

export async function ConversationsPanel() {
  const { data: user } = await getMyInfo()

  return (
    <div className='flex w-full flex-col'>
      <div className='text-xl font-semibold p-4'>{user.name}</div>

      <Separator />

      <ScrollArea className='flex-1'></ScrollArea>
    </div>
  )
}
