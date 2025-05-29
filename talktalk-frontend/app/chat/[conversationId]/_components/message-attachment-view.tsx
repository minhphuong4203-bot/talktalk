'use client'

import Image from 'next/image'
import { PhotoView } from 'react-photo-view'

interface MessageAttachmentViewProps {
  url: string
  fileName?: string
  fileType?: string
}

export function MessageAttachmentView({ url, fileName, fileType }: MessageAttachmentViewProps) {
  if (fileType?.startsWith('image/')) {
    return (
      <PhotoView src={url}>
        <div className='block max-w-[200px] overflow-hidden rounded-md cursor-pointer'>
          <div className='relative size-[200px]'>
            <Image
              src={url}
              alt={fileName || 'Attachment'}
              fill
              className='object-cover'
              sizes='200px'
            />
          </div>
        </div>
      </PhotoView>
    )
  }

  if (fileType?.startsWith('video/')) {
    return (
      <video
        className='w-full max-h-[300px] min-w-[200px]'
        controls
        src={url}
        suppressHydrationWarning={true}
      />
    )
  }

  if (fileType?.startsWith('audio/')) {
    return <audio className='w-full h-auto' controls src={url} suppressHydrationWarning={true} />
  }

  return (
    <a
      href={url}
      target='_blank'
      rel='noopener noreferrer'
      className='block w-full overflow-hidden rounded-md bg-gray-200 text-black p-2 text-xs truncate'
    >
      {fileName || 'Attachment'}
    </a>
  )
}
