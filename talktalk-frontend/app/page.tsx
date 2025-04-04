import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { MessageCircle } from 'lucide-react'

export default function Home() {
  return (
    <div className='flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 px-4'>
      <div className='w-full max-w-md flex flex-col items-center text-center space-y-8'>
        {/* App Logo/Icon */}
        <div className='bg-primary p-4 rounded-full shadow-lg'>
          <MessageCircle size={48} className='text-white' />
        </div>

        <h1 className='text-4xl font-bold text-gray-900'>TalkTalk</h1>
        <p className='text-xl text-gray-600'>Connect. Chat. Share.</p>
        <p className='text-gray-600'>
          The modern way to stay connected with friends, family, and colleagues.
        </p>

        <Link href='/login' className='w-full'>
          <Button size='lg' variant='primary' className='w-full text-lg'>
            Getting Started!
          </Button>
        </Link>

        <p className='text-sm text-gray-500 mt-8'>
          Join millions of people already using TalkTalk
        </p>
      </div>
    </div>
  )
}
