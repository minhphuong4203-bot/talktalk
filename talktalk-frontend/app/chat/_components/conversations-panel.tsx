import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { ConversationsHeader } from '@/app/chat/_components/conversations-header'

export async function ConversationsPanel() {
  return (
    <div className='flex w-full flex-col'>
      <ConversationsHeader />
      <Separator />
      <ScrollArea className='flex-1'></ScrollArea>
    </div>
  )
}
