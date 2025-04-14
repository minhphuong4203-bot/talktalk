import Image from 'next/image'
import {
  FileText,
  FileAudio,
  FileVideo,
  File,
  Download,
  ExternalLink,
  Play,
  Pause,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useState, useRef } from 'react'
import type { MessageAttachment as MessageAttachmentType } from '@/types'

// Export MessageAttachmentType using the same structure as MessageAttachment
export type { MessageAttachmentType }

interface MessageAttachmentProps {
  attachment: MessageAttachmentType
}

export function MessageAttachment({ attachment }: MessageAttachmentProps) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [isImageError, setIsImageError] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)

  const { url, fileName, fileType, fileSize } = attachment
  const fileCategory = fileType.split('/')[0] || ''  // Removed optional chaining since fileType is now required
  const fileExtension = fileName.split('.').pop()?.toLowerCase() || ''  // Removed optional chaining from fileName

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    else if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    else return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // Handle play/pause for audio and video
  const togglePlay = () => {
    if (fileCategory === 'audio' && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause()
      } else {
        audioRef.current.play()
      }
      setIsPlaying(!isPlaying)
    } else if (fileCategory === 'video' && videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause()
      } else {
        videoRef.current.play()
      }
      setIsPlaying(!isPlaying)
    }
  }

  // Render image attachment
  if (fileCategory === 'image' && !isImageError) {
    return (
      <div className="relative group message-attachment">
        <div className="rounded-lg overflow-hidden border border-gray-200 max-w-sm">
          <Image
            src={url}
            alt={fileName}
            width={400}
            height={300}
            className="max-h-[300px] object-contain w-auto"
            onError={() => setIsImageError(true)}
          />
        </div>
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <a href={url} target="_blank" rel="noopener noreferrer" download={fileName}>
            <Button size="iconSmall" variant="secondary" className="rounded-full mr-1">
              <ExternalLink className="h-4 w-4" />
            </Button>
          </a>
          <a href={url} download={fileName}>
            <Button size="iconSmall" variant="secondary" className="rounded-full">
              <Download className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </div>
    )
  }

  // Render audio attachment
  if (fileCategory === 'audio') {
    return (
      <div className="flex items-center p-3 border rounded-lg max-w-sm bg-gray-50">
        <Button
          onClick={togglePlay}
          variant="ghost"
          size="icon"
          className="mr-3 text-primary h-10 w-10"
        >
          {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
        </Button>

        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{fileName}</p>
          <p className="text-xs text-gray-500">{formatFileSize(fileSize)}</p>
          <audio
            ref={audioRef}
            src={url}
            className="hidden"
            onEnded={() => setIsPlaying(false)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
          />
        </div>

        <a href={url} download={fileName} className="ml-2">
          <Button size="iconSmall" variant="ghost">
            <Download className="h-4 w-4" />
          </Button>
        </a>
      </div>
    )
  }

  // Render video attachment
  if (fileCategory === 'video') {
    return (
      <div className="relative group rounded-lg overflow-hidden border border-gray-200 max-w-sm">
        <video
          ref={videoRef}
          src={url}
          className="max-h-[300px] max-w-full"
          onEnded={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          controls={false}
        />
        
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition-colors">
          <Button
            onClick={togglePlay}
            variant="secondary"
            size="icon"
            className="rounded-full bg-white/80 backdrop-blur-sm"
          >
            {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
          </Button>
        </div>
        
        <div className="absolute bottom-2 left-2 text-white text-xs bg-black/60 px-2 py-1 rounded-md">
          {fileName}
        </div>
        
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <a href={url} download={fileName}>
            <Button size="iconSmall" variant="secondary" className="rounded-full">
              <Download className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </div>
    )
  }

  // Select icon based on file type
  const getFileIcon = () => {
    const documentExtensions = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt']
    
    if (documentExtensions.includes(fileExtension)) {
      return <FileText className="h-8 w-8 text-blue-500" />
    } else if (fileCategory === 'audio') {
      return <FileAudio className="h-8 w-8 text-purple-500" />
    } else if (fileCategory === 'video') {
      return <FileVideo className="h-8 w-8 text-indigo-500" />
    }
    
    return <File className="h-8 w-8 text-gray-500" />
  }

  // Default file attachment (documents, etc.)
  return (
    <div className="flex items-center p-3 border rounded-lg max-w-sm bg-gray-50">
      <div className="mr-3 flex items-center justify-center h-12 w-12 rounded-md bg-gray-100">
        {getFileIcon()}
      </div>
      
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{fileName}</p>
        <p className="text-xs text-gray-500">{formatFileSize(fileSize)}</p>
      </div>
      
      <a href={url} download={fileName} className="ml-2">
        <Button size="iconSmall" variant="ghost">
          <Download className="h-4 w-4" />
        </Button>
      </a>
    </div>
  )
}