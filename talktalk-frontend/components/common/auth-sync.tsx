'use client'

import { useEffect } from 'react'
import { useAuthStore } from '@/stores/authStore'

export function AuthSync() {
  const syncTokenFromCookies = useAuthStore(state => state.syncTokenFromCookies)
  
  useEffect(() => {
    // Sync on mount
    syncTokenFromCookies()
    
    // Set up periodic sync to catch middleware token updates
    const interval = setInterval(() => {
      syncTokenFromCookies()
    }, 5000) // Check every 5 seconds
    
    return () => clearInterval(interval)
  }, [syncTokenFromCookies])
  
  return null // This component doesn't render anything
} 