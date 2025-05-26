'use client'

import React, { useState, useEffect } from 'react'
import { Pin, X, Calendar, User } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { getPinnedMessages, unpinMessage } from '@/actions/message'
import { Message } from '@/types'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'

interface PinnedMessagesDialogProps {
  conversationId: number
  trigger?: React.ReactNode
}

export function PinnedMessagesDialog({ conversationId, trigger }: PinnedMessagesDialogProps) {
  const [pinnedMessages, setPinnedMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [unpinningMessageId, setUnpinningMessageId] = useState<number | null>(null)

  const fetchPinnedMessages = async () => {
    try {
      setIsLoading(true)
      const response = await getPinnedMessages(conversationId)
      if (response.success) {
        setPinnedMessages(response.data)
      }
    } catch (error) {
      console.error('Failed to fetch pinned messages:', error)
      toast.error('Failed to load pinned messages')
    } finally {
      setIsLoading(false)
    }
  }

  const handleUnpinMessage = async (messageId: number) => {
    try {
      setUnpinningMessageId(messageId)
      await unpinMessage(messageId)
      setPinnedMessages(prev => prev.filter(msg => msg.id !== messageId))
      toast.success('Message unpinned')
    } catch (error) {
      console.error('Failed to unpin message:', error)
      toast.error('Failed to unpin message')
    } finally {
      setUnpinningMessageId(null)
    }
  }

  useEffect(() => {
    if (isOpen) {
      fetchPinnedMessages()
    }
  }, [isOpen, conversationId])

  const defaultTrigger = (
    <Button variant="outline" size="sm" className="gap-2">
      <Pin size={16} />
      Pinned Messages
    </Button>
  )

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || defaultTrigger}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pin size={20} />
            Pinned Messages
            {pinnedMessages.length > 0 && (
              <Badge variant="secondary">{pinnedMessages.length}</Badge>
            )}
          </DialogTitle>
        </DialogHeader>
        
        <ScrollArea className="flex-1 max-h-[60vh]">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : pinnedMessages.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Pin size={48} className="mx-auto mb-4 opacity-50" />
              <p>No pinned messages in this conversation</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pinnedMessages.map((message) => (
                <div
                  key={message.id}
                  className="border rounded-lg p-4 space-y-3 hover:bg-gray-50 transition-colors"
                >
                  {/* Message Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Avatar className="w-8 h-8">
                        <AvatarImage src={message.sender.avatar} />
                        <AvatarFallback>
                          {message.sender.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="text-sm">
                        <span className="font-medium">{message.sender.name}</span>
                        <span className="text-gray-500 ml-2">
                          {formatDistanceToNow(new Date(message.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleUnpinMessage(message.id)}
                      disabled={unpinningMessageId === message.id}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      {unpinningMessageId === message.id ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600"></div>
                      ) : (
                        <X size={16} />
                      )}
                    </Button>
                  </div>

                  {/* Message Content */}
                  <div className="pl-10">
                    <p className="text-gray-900 whitespace-pre-wrap break-words">
                      {message.content}
                    </p>
                    
                    {/* Media Attachments */}
                    {message.mediaAttachments && message.mediaAttachments.length > 0 && (
                      <div className="mt-2 space-y-2">
                        {message.mediaAttachments.map((attachment, index) => (
                          <div
                            key={index}
                            className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700"
                          >
                            <span>📎</span>
                            <span>{attachment.fileName || 'Attachment'}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Pin Info */}
                  {message.pinnedByUser && message.pinnedAt && (
                    <div className="pl-10 text-xs text-gray-500 flex items-center gap-1">
                      <User size={12} />
                      <span>
                        Pinned by {message.pinnedByUser.name} • {' '}
                        {formatDistanceToNow(new Date(message.pinnedAt), { addSuffix: true })}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}