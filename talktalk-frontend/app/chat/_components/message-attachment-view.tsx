'use client'

import Image from 'next/image'

interface MessageAttachmentViewProps {
  url: string
  fileName?: string
  fileType?: string
}

export function MessageAttachmentView({ url, fileName, fileType }: MessageAttachmentViewProps) {
  if (fileType?.startsWith('image/')) {
    return (
      <a
        href={url}
        target='_blank'
        rel='noopener noreferrer'
        className='block max-w-[200px] overflow-hidden rounded-md'
      >
        <div className='relative size-[200px]'>
          <Image
            src={url}
            alt={fileName || 'Attachment'}
            fill
            className='object-cover'
            sizes="200px"
          />
        </div>
      </a>
    )
  }

  if (fileType?.startsWith('video/')) {
    return <video className='w-full h-auto min-w-[200px]' controls src={url} />
  }

  if (fileType?.startsWith('audio/')) {
    return <audio className='w-full h-auto' controls src={url} />
  }

  return (
    <a
      href={url}
      target='_blank'
      rel='noopener noreferrer'
      className='block max-w-[200px] overflow-hidden rounded-md bg-gray-200 text-black p-2 text-xs truncate'
    >
      {fileName || 'Attachment'}
    </a>
  )
}
