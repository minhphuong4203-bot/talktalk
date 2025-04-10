import { getConversations } from '@/actions/conversation'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { getMyInfo } from '@/actions/user/user'

export async function ListConversations() {
  const { data: conversations } = await getConversations()
  const { data: currentUser } = await getMyInfo()

  return (
    <div className='divide-y'>
      {conversations?.map(conversation => {
        const otherParticipant =
          conversation.participants.find(participant => participant.id !== currentUser.id) ||
          conversation.participants[0]

        return (
          <div key={conversation.id} className='p-4 hover:bg-gray-100 cursor-pointer'>
            <div className='flex items-center gap-3'>
              <Avatar>
                <AvatarImage
                  src={otherParticipant?.avatar || './profile-default.svg'}
                  alt='User Avatar'
                />
              </Avatar>
              <div>
                <p className='font-medium'>{otherParticipant.name}</p>
                <p className='text-sm text-gray-500'>{conversation?.lastMessage}</p>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
