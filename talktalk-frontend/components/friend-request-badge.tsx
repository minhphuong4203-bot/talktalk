'use client'

import React, { useEffect, useState } from 'react'
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export function FriendRequestBadge({ count }: { count: number }) {
  const [animate, setAnimate] = useState(false);
  const [prevCount, setPrevCount] = useState(count);
  
  // Trigger animation when count changes
  useEffect(() => {
    if (count > 0 && count !== prevCount) {
      // Play animation twice for better visibility
      setAnimate(true);
      
      // First animation cycle
      const timeout1 = setTimeout(() => {
        setAnimate(false);
        
        // Small pause between animations
        const pauseTimeout = setTimeout(() => {
          setAnimate(true);
          
          // Second animation cycle
          const timeout2 = setTimeout(() => setAnimate(false), 800);
          return () => clearTimeout(timeout2);
        }, 300);
        
        return () => clearTimeout(pauseTimeout);
      }, 800);
      
      return () => clearTimeout(timeout1);
    }
    setPrevCount(count);
  }, [count, prevCount]);
  
  if (count === 0) return null;
  
  return (
    <Badge 
      className={cn(
        "absolute -top-1 -right-1 px-1.5 py-0.5 min-w-5 h-5 flex items-center justify-center",
        "text-[10px] font-bold bg-red-500 transition-all duration-300 shadow-md",
        animate ? "scale-[1.35] animate-pulse ring-2 ring-red-300" : "scale-100"
      )}
      variant="destructive"
    >
      {count > 9 ? '9+' : count}
    </Badge>
  )
}
