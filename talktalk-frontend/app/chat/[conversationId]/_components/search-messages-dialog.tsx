'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Search } from 'lucide-react'
import { SearchMessages } from './search-messages'

interface SearchMessagesDialogProps {
  conversationId: number
  onMessageClick?: (messageId: number, conversationId: number) => void
}

export function SearchMessagesDialog({ conversationId, onMessageClick }: SearchMessagesDialogProps) {
  const [open, setOpen] = useState(false)

  const handleMessageClick = (messageId: number, msgConversationId: number) => {
    // Close the dialog when a message is clicked
    setOpen(false)
    
    // Call the parent's message click handler
    if (onMessageClick) {
      onMessageClick(messageId, msgConversationId)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className="text-purple-600 hover:text-purple-700 hover:bg-purple-50"
          title="Search messages"
        >
          <Search size={20} />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Search Messages</DialogTitle>
        </DialogHeader>
        <div className="flex-1 overflow-hidden">
          <SearchMessages
            conversationId={conversationId}
            onMessageClick={handleMessageClick}
            className="h-full"
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}