import React from 'react'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { ConversationsPanel } from '@/app/chat/_components/conversations-panel'

export default function ChatLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className='flex h-dvh bg-background'>
      <ResizablePanelGroup direction='horizontal'>
        <ResizablePanel defaultSize={30} maxSize={70}>
          <ConversationsPanel />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel>{children}</ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}
