'use client'

import { useSocket } from '@/hooks/use-socket'
import { useFriendRequests } from '@/hooks/use-friend-requests'
import { useState, useEffect, ReactNode } from 'react'
import { FriendRequestBadge } from '@/components/friend-request-badge'

interface FriendRequestBadgeWrapperProps {
  children: ReactNode;
}

export function FriendRequestBadgeWrapper({ children }: FriendRequestBadgeWrapperProps) {
  const { socket, isConnected } = useSocket();
  const { pendingCount } = useFriendRequests({ socket, isConnected });
  
  return (
    <div className="relative">
      {children}
      <FriendRequestBadge count={pendingCount} />
    </div>
  );
}
