import { ChatPanel } from '@/app/chat/_components/chat-panel'
import { getMyInfo } from '@/actions/user/user'

interface PageProps {
  params: Promise<{ conversationId: string }>
}

export default async function Page({ params }: PageProps) {
  const { conversationId } = await params
  const { data: user } = await getMyInfo()

  return <ChatPanel conversationId={Number(conversationId)} user={user} />
}
