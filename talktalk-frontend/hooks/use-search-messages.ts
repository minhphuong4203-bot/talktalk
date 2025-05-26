'use client'

import { useState, useCallback } from 'react'
import { searchMessages } from '@/actions/message'
import { SearchMessagesResponse } from '@/types/message'

interface UseSearchMessagesProps {
  conversationId?: number
  limit?: number
}

export function useSearchMessages({ conversationId, limit = 20 }: UseSearchMessagesProps = {}) {
  const [searchResults, setSearchResults] = useState<SearchMessagesResponse['data'] | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  const search = useCallback(
    async (query: string, page: number = 1) => {
      if (!query.trim()) {
        setSearchResults(null)
        setSearchQuery('')
        return
      }

      setIsLoading(true)
      setError(null)

      try {
        const response = await searchMessages(query.trim(), conversationId, page, limit)
        
        if (response.success) {
          if (page === 1) {
            // New search - replace results
            setSearchResults(response.data)
          } else {
            // Load more - append results
            setSearchResults((prev) => {
              if (!prev) return response.data
              return {
                ...response.data,
                messages: [...prev.messages, ...response.data.messages]
              }
            })
          }
          setSearchQuery(query.trim())
          setCurrentPage(page)
        } else {
          setError('Failed to search messages')
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred while searching')
        console.error('Search messages error:', err)
      } finally {
        setIsLoading(false)
      }
    },
    [conversationId, limit]
  )

  const loadMore = useCallback(async () => {
    if (!searchQuery || !searchResults?.pagination.hasMore || isLoading) return
    await search(searchQuery, currentPage + 1)
  }, [search, searchQuery, searchResults?.pagination.hasMore, isLoading, currentPage])

  const clearSearch = useCallback(() => {
    setSearchResults(null)
    setSearchQuery('')
    setCurrentPage(1)
    setError(null)
  }, [])

  return {
    searchResults,
    isLoading,
    error,
    searchQuery,
    search,
    clearSearch,
    loadMore,
    hasMore: searchResults?.pagination.hasMore ?? false
  }
}
