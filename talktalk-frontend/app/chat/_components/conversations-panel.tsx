import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { ConversationsHeader } from '@/app/chat/_components/conversations-header'
import { FindFriendsDialog } from '@/app/chat/_components/find-friends-dialog'
import { getConversations } from '@/actions/conversation'

export async function ConversationsPanel() {
  const { data: conversations } = await getConversations()

  return (
    <div className="flex h-screen flex-col">
      <ConversationsHeader />
      <Separator />
      <ScrollArea className="flex-1 relative">
        {/*List Conversations*/}
        {conversations?.map(conversation => (
          <div key={conversation.id} className="p-4 hover:bg-gray-100 cursor-pointer">
            <div className="flex items-center gap-3">
              <img
                src={conversation.participants[0].avatar || './profile-default.svg'}
                alt="User Avatar"
                className="w-10 h-10 rounded-full"
              />
              <div>
                <p className="font-medium">{conversation.participants[0].name}</p>
              </div>
            </div>
          </div>
        ))}

        {/*Add friend button*/}
        <div className="absolute right-6 bottom-10 z-10">
          <FindFriendsDialog />
        </div>
      </ScrollArea>
    </div>
  )
}
