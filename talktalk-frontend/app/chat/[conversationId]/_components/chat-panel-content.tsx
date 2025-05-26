'use client'

import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn, formatMessageTime } from '@/lib/utils'
import { useReplyStore } from '@/stores/replyStore'
import { Message, MessageType, User } from '@/types'
import { ForwardIcon, LogOut, Pin } from 'lucide-react'
import { ForwardMessageDialog } from './forward-message-dialog'
import { MessageAttachmentView } from './message-attachment-view'
import { MessageActionsMenu } from './message-actions-menu'
import { ReplyButton } from './reply-button'
import { useRef, forwardRef, useImperativeHandle } from 'react'
import { MessageReactionButtons } from '@/components/chat/message-reaction-buttons'

interface ChatPanelContentProps {
  messages: Message[]
  isTyping: boolean
  user: User
  conversationId: number
}

export interface ChatPanelContentRef {
  scrollToMessage: (messageId: number) => void
}

export const ChatPanelContent = forwardRef<ChatPanelContentRef, ChatPanelContentProps>(
  function ChatPanelContent({ messages, isTyping, user, conversationId }, ref) {
    const { replyTo } = useReplyStore()
    const messageRefs = useRef<Map<number, HTMLDivElement>>(new Map())
    const scrollAreaRef = useRef<HTMLDivElement>(null)

    const scrollToMessage = (messageId: number) => {
      const messageElement = messageRefs.current.get(messageId)
      if (messageElement && scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]')
        if (viewport) {
          messageElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
          messageElement.classList.add('animate-pulse')
          setTimeout(() => {
            messageElement.classList.remove('animate-pulse')
          }, 2000)
        }
      }
    }

    // Expose the scrollToMessage function to parent component
    useImperativeHandle(ref, () => ({
      scrollToMessage,
    }))

    return (
      <ScrollArea className='h-full p-4' ref={scrollAreaRef}>
        {messages.length === 0 ? (
          <div className='flex justify-center items-center h-full text-gray-500'>
            No messages yet. Send a message to start the conversation.
          </div>
        ) : (
          <div className='flex flex-col space-y-2'>
            {messages.map((message, index) => {
              const uniqueKey = `${message.id}-${index}`
              const isCurrentUserMessage = message.senderId === user.id

              // If it's a system message, render it differently
              if (message.type === MessageType.SYSTEM) {
                return (
                  <div
                    key={uniqueKey}
                    className='flex justify-center my-2'
                    ref={el => {
                      if (el) {
                        messageRefs.current.set(message.id, el)
                      }
                    }}
                  >
                    <div className='bg-gray-100 dark:bg-gray-800 rounded-full px-4 py-1 text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1'>
                      <LogOut size={12} />
                      <span>{message.content}</span>
                    </div>
                  </div>
                )
              }

              return (
                <div
                  key={uniqueKey}
                  className={cn(
                    'flex w-full',
                    isCurrentUserMessage ? 'justify-end' : 'justify-start'
                  )}
                  ref={el => {
                    if (el) {
                      messageRefs.current.set(message.id, el)
                    }
                  }}
                >
                  <div className='group relative flex items-end'>
                    <div
                      className={cn(
                        'opacity-0 group-hover:opacity-100 transition-opacity',
                        isCurrentUserMessage ? 'mr-1 order-first' : 'ml-1 order-last'
                      )}
                    >
                      <ForwardMessageDialog messageId={message.id} userId={user.id} />
                    </div>

                    <div
                      className={cn(
                        'opacity-0 group-hover:opacity-100 transition-opacity',
                        isCurrentUserMessage ? 'mr-1 order-first' : 'ml-1 order-last'
                      )}
                    >
                      <ReplyButton message={message} />
                    </div>

                    {isCurrentUserMessage && (
                      <div
                        className={cn(
                          'opacity-0 group-hover:opacity-100 transition-opacity mr-1 order-first'
                        )}
                      >
                        {' '}
                        <MessageActionsMenu
                          messageId={message.id}
                          isDeleted={message.isDeleted || false}
                          isSender={true}
                          conversationId={conversationId}
                          isPinned={message.isPinned || false}
                        />
                      </div>
                    )}

                    {!isCurrentUserMessage && (
                      <div
                        className={cn(
                          'opacity-0 group-hover:opacity-100 transition-opacity ml-1 order-last'
                        )}
                      >
                        {' '}
                        <MessageActionsMenu
                          messageId={message.id}
                          isDeleted={message.isDeleted || false}
                          isSender={false}
                          conversationId={conversationId}
                          isPinned={message.isPinned || false}
                        />
                      </div>
                    )}

                    <div
                      className={cn(
                        'rounded-lg p-3 max-w-[80%]', // Added max-width for better fit with reactions
                        isCurrentUserMessage
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-gray-100 dark:bg-gray-700'
                      )}
                    >
                      <div className='w-full'>
                        {message.isForwarded && (
                          <div className='flex items-center text-xs opacity-80 mb-1'>
                            <ForwardIcon size={12} className='mr-1' />
                            <span>Forwarded message</span>
                          </div>
                        )}
                        {message.replyTo && (
                          <div
                            className={cn(
                              'relative mb-2 p-2 rounded-md border-l-2 cursor-pointer hover:bg-opacity-80 transition-colors',
                              isCurrentUserMessage
                                ? 'border-white/40 bg-primary-foreground/10 before:absolute before:left-[-10px] before:top-0 before:w-2.5 before:h-full before:rounded-l-md before:bg-gradient-to-r before:from-white/10 before:to-transparent'
                                : 'border-primary/60 bg-primary/5 before:absolute before:left-[-10px] before:top-0 before:w-2.5 before:h-full before:rounded-l-md before:bg-gradient-to-r before:from-primary/10 before:to-transparent'
                            )}
                            onClick={() => scrollToMessage(message.replyTo?.id || 0)}
                            title='Click to view original message'
                          >
                            <div className='flex items-center gap-1'>
                              {message.replyTo.senderId === user.id ? (
                                <span
                                  className={cn(
                                    'text-xs font-medium',
                                    isCurrentUserMessage
                                      ? 'text-primary-foreground/80'
                                      : 'text-primary/80'
                                  )}
                                >
                                  Reply to your message
                                </span>
                              ) : (
                                <span
                                  className={cn(
                                    'text-xs font-medium',
                                    isCurrentUserMessage
                                      ? 'text-primary-foreground/80'
                                      : 'text-primary/80'
                                  )}
                                >
                                  Reply to message
                                </span>
                              )}
                            </div>
                            <div className='text-xs truncate opacity-80 mt-1 italic'>
                              "{message.replyTo.content?.substring(0, 80)}
                              {message.replyTo.content?.length > 80 ? '...' : ''}"
                            </div>
                          </div>
                        )}
                        <div className={cn('flex items-start', !isCurrentUserMessage && 'gap-2')}>
                          {!isCurrentUserMessage && (
                            <div className='flex flex-col items-start'>
                              <div className='flex items-center gap-2'>
                                <Avatar className='h-6 w-6 shrink-0'>
                                  <AvatarImage
                                    src={message.sender?.avatar || '/profile-default.svg'}
                                    alt='Sender'
                                  />
                                </Avatar>
                                <span className='text-xs font-medium text-blue-500'>
                                  {message.sender?.name || 'Unknown'}
                                </span>
                              </div>
                              <div className='mt-1 pl-8'>
                                {message.isDeleted ? (
                                  <p className='italic text-gray-300 text-sm'>
                                    This message was unsent
                                  </p>
                                ) : (
                                  <>
                                    <p>{message.content}</p>
                                    {message.mediaAttachments &&
                                      message.mediaAttachments.length > 0 && (
                                        <div className='mt-2 flex flex-wrap gap-2'>
                                          {message.mediaAttachments.map((attachment, index) => (
                                            <MessageAttachmentView
                                              key={index}
                                              url={attachment.url}
                                              fileName={attachment.fileName}
                                              fileType={attachment.fileType}
                                            />
                                          ))}
                                        </div>
                                      )}

                                    {/* Message reactions for other users' messages */}
                                    <MessageReactionButtons message={message} size='sm' />
                                  </>
                                )}
                              </div>
                            </div>
                          )}

                          {isCurrentUserMessage && (
                            <div>
                              {message.isDeleted ? (
                                <p className='italic text-gray-300 text-sm'>
                                  This message was unsent
                                </p>
                              ) : (
                                <>
                                  <p>{message.content}</p>

                                  {message.mediaAttachments &&
                                    message.mediaAttachments.length > 0 && (
                                      <div className='mt-2 flex flex-wrap gap-2'>
                                        {message.mediaAttachments.map((attachment, index) => (
                                          <MessageAttachmentView
                                            key={index}
                                            url={attachment.url}
                                            fileName={attachment.fileName}
                                            fileType={attachment.fileType}
                                          />
                                        ))}
                                      </div>
                                    )}

                                  {/* Message reactions for current user's messages */}
                                  <MessageReactionButtons message={message} size='sm' />
                                </>
                              )}
                            </div>
                          )}
                        </div>{' '}
                        <div className='flex justify-between items-center mt-1'>
                          <div className='flex items-center gap-2'>
                            <p className='text-xs opacity-70'>
                              {formatMessageTime(new Date(message.createdAt))}
                            </p>
                            {message.isPinned && (
                              <div className='flex items-center gap-1 text-xs opacity-70'>
                                <Pin size={10} className='text-blue-500' />
                                <span className='text-blue-500'>Pinned</span>
                              </div>
                            )}
                          </div>
                          {isCurrentUserMessage && (
                            <span className='text-xs px-1'>{message.isRead ? '✓✓' : '✓'}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}

            {isTyping && (
              <div className='flex justify-start'>
                <div className='self-start bg-gray-100 dark:bg-gray-700 rounded-lg p-3 max-w-[70%]'>
                  <div className='flex gap-1'>
                    <div
                      className='w-2 h-2 rounded-full bg-gray-400 animate-bounce'
                      style={{ animationDelay: '0ms' }}
                    ></div>
                    <div
                      className='w-2 h-2 rounded-full bg-gray-400 animate-bounce'
                      style={{ animationDelay: '150ms' }}
                    ></div>
                    <div
                      className='w-2 h-2 rounded-full bg-gray-400 animate-bounce'
                      style={{ animationDelay: '300ms' }}
                    ></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </ScrollArea>
    )
  }
)
