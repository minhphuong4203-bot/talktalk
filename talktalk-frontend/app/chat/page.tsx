import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { ConversationsPanel } from '@/app/chat/_components/conversations-panel'
import { ChatPanel } from '@/app/chat/_components/chat-panel'

export default function ChatPage() {
  return (
    <div className='flex h-dvh bg-background'>
      <ResizablePanelGroup direction='horizontal'>
        <ResizablePanel defaultSize={30} maxSize={70}>
          <ConversationsPanel />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel>
          <ChatPanel />
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
