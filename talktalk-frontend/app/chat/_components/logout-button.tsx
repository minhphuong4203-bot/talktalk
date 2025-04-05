'use client'

import { useRouter } from 'next/navigation'
import { LogOutIcon } from 'lucide-react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { logout } from '@/actions/auth/logout'

export function LogoutButton() {
  const router = useRouter()

  const handleLogout = async () => {
    await logout()
    router.push('/login')
    router.refresh()
  }

  return (
    <DropdownMenuItem onClick={handleLogout} className='text-red-600 cursor-pointer'>
      <LogOutIcon className='mr-2 h-4 w-4' />
      <span>Đăng xuất</span>
    </DropdownMenuItem>
  )
}
