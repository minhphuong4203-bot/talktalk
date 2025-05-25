import { getConversations } from '@/actions/conversation'
import { getMyInfo } from '@/actions/user/user'
import { ClientListConversations } from '@/app/chat/_components/client-list-conversations'

export async function ListConversations() {
  const { data: conversations } = await getConversations()
  const { data: currentUser } = await getMyInfo()

  if (!conversations) {
    return <div className='p-4'>No conversations found</div>
  }

  return (
    <ClientListConversations 
      conversations={conversations} 
      currentUser={currentUser} 
    />
  )
}
