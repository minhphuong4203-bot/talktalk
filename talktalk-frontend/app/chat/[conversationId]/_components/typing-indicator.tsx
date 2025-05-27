interface TypingIndicatorProps {
  isTyping: boolean
}

export const TypingIndicator = ({ isTyping }: TypingIndicatorProps) => {
  if (!isTyping) return null

  return (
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
  )
} 