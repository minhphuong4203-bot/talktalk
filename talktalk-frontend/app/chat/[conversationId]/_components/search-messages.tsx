'use client'

import { useState, useEffect } from 'react'
import { useSearchMessages } from '@/hooks/use-search-messages'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Search, X, Loader2, MessageCircle } from 'lucide-react'
import { Avatar, AvatarImage } from '@/components/ui/avatar'
import { cn } from '@/lib/utils'

interface SearchMessagesProps {
  conversationId?: number
  onMessageClick?: (messageId: number, conversationId: number) => void
  className?: string
}

export function SearchMessages({ conversationId, onMessageClick, className }: SearchMessagesProps) {
  const [query, setQuery] = useState('')
  const { searchResults, isLoading, error, search, clearSearch, loadMore, hasMore } = useSearchMessages({
    conversationId
  })

  // Debounce search query
  const [debouncedQuery, setDebouncedQuery] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query)
    }, 500)

    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    if (debouncedQuery) {
      search(debouncedQuery)
    } else {
      clearSearch()
    }
  }, [debouncedQuery, search, clearSearch])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value)
  }

  const handleClear = () => {
    setQuery('')
    clearSearch()
  }

  const handleMessageClick = (messageId: number, msgConversationId: number) => {
    if (onMessageClick) {
      onMessageClick(messageId, msgConversationId)
    }
  }

  return (
    <div className={cn('space-y-4', className)}>
      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder={conversationId ? "Search messages in this conversation..." : "Search messages across all conversations..."}
          value={query}
          onChange={handleInputChange}
          className="pl-10 pr-10"
        />
        {query && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClear}
            className="absolute right-1 top-1/2 transform -translate-y-1/2 h-8 w-8 p-0"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Loading State */}
      {isLoading && query && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span className="text-muted-foreground">Searching messages...</span>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="text-center py-8">
          <p className="text-destructive text-sm">{error}</p>
        </div>
      )}

      {/* No Results */}
      {searchResults && searchResults.messages.length === 0 && !isLoading && (
        <div className="text-center py-8">
          <MessageCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">
            No messages found for &ldquo;{searchResults.searchQuery}&rdquo;
          </p>
        </div>
      )}

      {/* Search Results */}
      {searchResults && searchResults.messages.length > 0 && (        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              {searchResults.pagination.totalCount} messages found
            </p>
            {searchResults.pagination.totalPages > 1 && (
              <p className="text-xs text-muted-foreground">
                Page {searchResults.pagination.page} of {searchResults.pagination.totalPages}
              </p>
            )}
          </div><ScrollArea className="h-[300px]">
            <div className="space-y-2">
              {searchResults.messages.map((message) => (
                <Card
                  key={message.id}
                  className="cursor-pointer hover:bg-accent/50 transition-colors"
                  onClick={() => handleMessageClick(message.id, message.conversationId)}
                >
                  <CardContent className="p-3">
                    <div className="flex items-start space-x-3">
                      <Avatar className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center">
                        <AvatarImage
                          src={message.sender.avatar || '/profile-default.svg'}
                          alt={message.sender.name}
                        />
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs font-medium text-foreground">
                            {message.sender.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(message.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <p className="text-sm text-foreground line-clamp-2">
                          {message.content}
                        </p>

                        {/* Reply Context */}
                        {message.replyTo && (
                          <div className="mt-1 pl-2 border-l-2 border-muted">
                            <p className="text-xs text-muted-foreground">
                              Replying to: {message.replyTo.content.slice(0, 30)}
                              {message.replyTo.content.length > 30 ? '...' : ''}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </ScrollArea>

          {/* Load More Button */}
          {hasMore && (
            <div className="text-center">
              <Button
                variant="outline"
                onClick={loadMore}
                disabled={isLoading}
                className="w-full"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Loading more...
                  </>
                ) : (
                  'Load More Messages'
                )}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
