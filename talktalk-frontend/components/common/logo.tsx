import { MessageCircle } from 'lucide-react'
import Link from 'next/link'

interface LogoProps {
  className?: string
  size?: number
}

export function Logo({ className, size = 48 }: LogoProps) {
  return (
    <Link href='/'>
      <div className={`bg-primary p-4 rounded-full shadow-lg ${className}`}>
        <MessageCircle size={size} className='text-white' />
      </div>
    </Link>
  )
}
