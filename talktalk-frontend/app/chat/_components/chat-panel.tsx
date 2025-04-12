'use client'

import { getMessagesByConversationId } from '@/actions/message'
import { MessageForm } from '@/app/chat/_components/message-form'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useSendMessage } from '@/hooks/use-send-message'
import { cn } from '@/lib/utils'
import { Message, User } from '@/types'
import { format } from 'date-fns'
import { Video } from 'lucide-react'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

interface ChatPanelProps {
  conversationId: number
  user: User
}

export function ChatPanel({ conversationId, user }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [conversationName, setConversationName] = useState('Conversation')
  const [conversationAvatar, setConversationAvatar] = useState('./profile-default.svg')
  const [receiverId, setReceiverId] = useState<number>(0)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const { sendMessage, isLoading } = useSendMessage()

  // Fetch messages when component mounts
  useEffect(() => {
    const fetchMessages = async () => {
      try {
        setLoading(true)

        // Get current user info
        const response = await getMessagesByConversationId(conversationId)

        if (response.success && response.data) {
          setMessages(response.data.messages)

          // Set conversation name and avatar from the first message's receiver
          if (response.data.messages.length > 0) {
            const firstMessage = response.data.messages[0]

            // Determine who the other person in conversation is
            let otherUserId: number
            if (firstMessage.senderId === user.id) {
              otherUserId = firstMessage.receiverId
            } else {
              otherUserId = firstMessage.senderId
            }

            // Set the receiver ID to the other person, not yourself
            setReceiverId(otherUserId)

            // Find the other user info for display
            const otherUser = firstMessage.senderId !== user.id ? firstMessage.sender : user

            setConversationName(otherUser.name || 'User')
            setConversationAvatar(otherUser.avatar || './profile-default.svg')
          }
        }
      } catch (error) {
        console.error('Failed to fetch messages:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchMessages()
  }, [conversationId])

  // Scroll to bottom when messages change
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
    }
  }, [messages])

  const handleSendMessage = async ({
    content,
    conversationId,
    files,
  }: {
    content: string
    conversationId: number
    files?: File[]
  }) => {
    try {
      if (!receiverId) return

      await sendMessage({
        content,
        receiverId,
        files,
      })

      const response = await getMessagesByConversationId(conversationId)

      if (response.success && response.data) {
        setMessages(response.data.messages)
      }
    } catch (error) {
      console.error('Error sending message:', error)
    }
  }

  return (
    <div className='flex flex-col h-screen'>
      <div className='flex items-center justify-between border-b border-gray-200 p-4 shrink-0'>
        <div className='flex items-center gap-3'>
          <Avatar>
            <AvatarImage src={conversationAvatar} alt='User Avatar' />
          </Avatar>
          <div>
            <p className='font-medium'>{conversationName}</p>
          </div>
        </div>
        <div className='flex items-center gap-2'>
          <Button variant='ghost' size='icon' className='text-purple-600'>
            <Video size={20} />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className='flex-1 overflow-hidden'>
        <ScrollArea className='h-full p-4' ref={scrollAreaRef}>
          {loading ? (
            <div className='flex justify-center items-center h-full'>
              <div className='animate-spin h-6 w-6 border-4 border-primary border-t-transparent rounded-full'></div>
            </div>
          ) : messages.length === 0 ? (
            <div className='flex justify-center items-center h-full text-gray-500'>
              No messages yet. Send a message to start the conversation.
            </div>
          ) : (
            <div className='flex flex-col space-y-2'>
              {messages.map(message => (
                <div
                  key={message.id}
                  className={cn(
                    'flex max-w-[70%] rounded-lg p-3',
                    message.senderId === receiverId
                      ? 'self-start bg-gray-100 dark:bg-gray-700'
                      : 'self-end bg-primary text-primary-foreground'
                  )}
                >
                  <div className='space-y-1'>
                    <div className='flex items-start gap-2'>
                      {message.senderId === receiverId && (
                        <Avatar className='h-6 w-6'>
                          <AvatarImage
                            src={message.sender.avatar || './profile-default.svg'}
                            alt='Sender'
                          />
                        </Avatar>
                      )}
                      <div>
                        <p>{message.content}</p>
                        {message.mediaAttachments && message.mediaAttachments.length > 0 && (
                          <div className='mt-2 flex flex-wrap gap-2'>
                            {message.mediaAttachments.map((attachment, index) => (
                              <a
                                href={attachment.url}
                                target='_blank'
                                rel='noopener noreferrer'
                                key={index}
                                className='block max-w-[200px] overflow-hidden rounded-md border'
                              >
                                {attachment.fileType?.startsWith('image/') ? (
                                  <Image
                                    src={attachment.url}
                                    alt={attachment.fileName || 'Attachment'}
                                    className='size-[200px]'
                                    width={200}
                                    height={200}
                                  />
                                ) : (
                                  <div className='bg-gray-100 p-2 text-xs truncate'>
                                    {attachment.fileName || 'Attachment'}
                                  </div>
                                )}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <p className='text-xs text-right opacity-70'>
                      {format(
                        new Date(message.createdAt),
                        new Date(message.createdAt).toDateString() === new Date().toDateString()
                          ? 'HH:mm'
                          : 'HH:mm dd/MM/yyyy'
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Chat input with react-dropzone */}
      <div className='shrink-0'>
        <MessageForm conversationId={conversationId} onSendMessage={handleSendMessage} />
      </div>
    </div>
  )
}
