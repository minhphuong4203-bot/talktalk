import { getConversations } from '@/actions/conversation'
import { getMyInfo } from '@/actions/user/user'
import { ConversationItem } from '@/app/chat/_components/conversation-item'

export async function ListConversations() {
  const { data: conversations } = await getConversations()
  const { data: currentUser } = await getMyInfo()

  if (!conversations) {
    return <div className='p-4'>No conversations found</div>
  }

  return (
    <div className='divide-y'>
      {conversations.map(conversation => (
        <ConversationItem
          key={conversation.id}
          conversation={conversation}
          currentUser={currentUser}
        />
      ))}
    </div>
  )
}
