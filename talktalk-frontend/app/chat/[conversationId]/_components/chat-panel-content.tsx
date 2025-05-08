'use client'

import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn, formatMessageTime } from '@/lib/utils'
import { Message, User } from '@/types'
import { ForwardIcon } from 'lucide-react'
import { ForwardMessageDialog } from './forward-message-dialog'
import { MessageAttachmentView } from './message-attachment-view'
import { MessageActionsMenu } from './message-actions-menu'

interface ChatPanelContentProps {
  messages: Message[]
  isTyping: boolean
  user: User
  conversationId: number
}

export function ChatPanelContent({ messages, isTyping, user, conversationId }: ChatPanelContentProps) {
  return (
    <ScrollArea className='h-full p-4'>
      {messages.length === 0 ? (
        <div className='flex justify-center items-center h-full text-gray-500'>
          No messages yet. Send a message to start the conversation.
        </div>
      ) : (
        <div className='flex flex-col space-y-2'>
          {messages.map((message, index) => {
            const uniqueKey = `${message.id}-${index}`
            const isCurrentUserMessage = message.senderId === user.id

            return (
              <div
                key={uniqueKey}
                className={cn(
                  'flex w-full',
                  isCurrentUserMessage ? 'justify-end' : 'justify-start'
                )}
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

                  {/* Message actions menu - only show for current user's messages */}
                  {isCurrentUserMessage && (
                    <div
                      className={cn(
                        'opacity-0 group-hover:opacity-100 transition-opacity mr-1 order-first'
                      )}
                    >
                      <MessageActionsMenu
                        messageId={message.id}
                        isDeleted={message.isDeleted || false}
                        isSender={true}
                        conversationId={conversationId}
                      />
                    </div>
                  )}

                  {/* Message actions menu for received messages */}
                  {!isCurrentUserMessage && (
                    <div
                      className={cn(
                        'opacity-0 group-hover:opacity-100 transition-opacity ml-1 order-last'
                      )}
                    >
                      <MessageActionsMenu
                        messageId={message.id}
                        isDeleted={message.isDeleted || false}
                        isSender={false}
                        conversationId={conversationId}
                      />
                    </div>
                  )}

                  <div
                    className={cn(
                      'rounded-lg p-3',
                      isCurrentUserMessage
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-gray-100 dark:bg-gray-700'
                    )}
                  >
                    <div className='w-full'>
                      {/* Forwarded message indicator */}
                      {message.isForwarded && (
                        <div className='flex items-center text-xs opacity-80 mb-1'>
                          <ForwardIcon size={12} className='mr-1' />
                          <span>Forwarded message</span>
                        </div>
                      )}

                      <div className={cn('flex items-start', !isCurrentUserMessage && 'gap-2')}>
                        {!isCurrentUserMessage && (
                          <div className="flex flex-col items-start">
                            <div className="flex items-center gap-2">
                              <Avatar className='h-6 w-6 shrink-0'>
                                <AvatarImage
                                  src={message.sender?.avatar || '/profile-default.svg'}
                                  alt='Sender'
                                />
                              </Avatar>
                              <span className="text-xs font-medium text-blue-500">
                                {message.sender?.name || 'Unknown'}
                              </span>
                            </div>
                            <div className="mt-1 pl-8"> {/* Add left padding to align content under the avatar */}
                              {message.isDeleted ? (
                                <p className='italic text-gray-300 text-sm'>This message was unsent</p>
                              ) : (
                                <>
                                  <p>{message.content}</p>
                                  {message.mediaAttachments && message.mediaAttachments.length > 0 && (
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
                                </>
                              )}
                            </div>
                          </div>
                        )}

                        {isCurrentUserMessage && (
                          <div>
                            {message.isDeleted ? (
                              <p className='italic text-gray-300 text-sm'>This message was unsent</p>
                            ) : (
                              <>
                                <p>{message.content}</p>

                                {message.mediaAttachments && message.mediaAttachments.length > 0 && (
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
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      <div className='flex justify-between items-center mt-1'>
                        <p className='text-xs opacity-70'>
                          {formatMessageTime(new Date(message.createdAt))}
                        </p>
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

          {/* Typing indicator */}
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
