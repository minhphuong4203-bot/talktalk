import { MessageSquare } from 'lucide-react'

export default function ChatPage() {
  return (
    <div className='flex flex-col items-center justify-center h-full w-full p-8 text-center space-y-6'>
      <div className='mb-6'>
        <MessageSquare className='h-16 w-16 mx-auto text-primary' />
      </div>

      <h1 className='text-3xl font-bold text-gray-900'>Chào mừng đến với TalkTalk</h1>
      <p className='text-lg text-gray-600'>
        Chọn một cuộc trò chuyện từ thanh bên hoặc bắt đầu cuộc trò chuyện mới.
      </p>
    </div>
  )
}
