import { ChatPanel } from '@/app/chat/_components/chat-panel'

interface PageProps {
  params: Promise<{ conversationId: string }>
}

export default async function Page({ params }: PageProps) {
  const { conversationId } = await params

  return <ChatPanel conversationId={conversationId} />
}
