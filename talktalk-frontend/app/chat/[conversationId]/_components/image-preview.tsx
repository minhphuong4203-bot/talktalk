import Image from 'next/image'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ImagePreviewProps {
  file: File
  onRemove: () => void
}

export function ImagePreview({ file, onRemove }: ImagePreviewProps) {
  return (
    <div className='group relative'>
      <Image
        src={URL.createObjectURL(file)}
        alt='Preview'
        className='max-h-[80px] w-[80px] rounded-lg object-contain'
        width={200}
        height={200}
      />
      <Button
        variant='gray'
        size='iconSmall'
        className='absolute top-2 right-2 transition-opacity group-hover:opacity-100 xl:opacity-0'
        onClick={onRemove}
      >
        <X className='h-4 w-4' />
      </Button>
    </div>
  )
}
