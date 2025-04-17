import { ChatPanel } from '@/app/chat/[conversationId]/_components/chat-panel'
import { getMyInfo } from '@/actions/user/user'
import { cookies } from 'next/headers'
import { getMessagesByConversationId } from '@/actions/message'
import { getConversationById } from '@/actions/conversation'

interface PageProps {
  params: Promise<{ conversationId: string }>
}

export default async function Page({ params }: PageProps) {
  const { conversationId } = await params

  const listMessages = await getMessagesByConversationId(Number(conversationId))
  const { data: user } = await getMyInfo()
  const { data: conversation } = await getConversationById(Number(conversationId))

  // Get access token for socket authentication
  const cookieStore = await cookies()
  const accessToken = cookieStore.get('accessToken')?.value || ''

  return (
    <ChatPanel
      conversationId={Number(conversationId)}
      user={user}
      conversation={conversation}
      listMessages={listMessages}
      accessToken={accessToken}
    />
  )
}
