import Image from 'next/image'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { File, FileAudio, FileText, FileVideo } from 'lucide-react'
import { useState } from 'react'

interface MediaPreviewProps {
  file: File
  onRemove: () => void
}

export function MediaPreview({ file, onRemove }: MediaPreviewProps) {
  const [isError, setIsError] = useState(false)
  const fileType = file.type.split('/')[0]
  const fileExtension = file.name.split('.').pop()?.toLowerCase() || ''

  // Format file size
  const formatFileSize = (size: number): string => {
    if (size < 1024) return `${size} B`
    else if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
    else return `${(size / (1024 * 1024)).toFixed(1)} MB`
  }

  const renderPreview = () => {
    // Image preview
    if (fileType === 'image' && !isError) {
      return (
        <div className="relative w-[80px] h-[80px]">
          <Image
            src={URL.createObjectURL(file)}
            alt={file.name}
            layout="fill"
            className="rounded-lg object-cover"
            onError={() => setIsError(true)}
          />
        </div>
      )
    }
    
    // Video preview
    else if (fileType === 'video') {
      return (
        <div className="relative w-[80px] h-[80px] flex items-center justify-center bg-gray-100 rounded-lg">
          <FileVideo className="h-6 w-6 text-indigo-500" />
          <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-[10px] truncate rounded-b-lg px-1 py-0.5">
            {file.name.length > 15 ? file.name.substring(0, 12) + '...' : file.name}
          </div>
        </div>
      )
    }
    
    // Audio preview
    else if (fileType === 'audio') {
      return (
        <div className="relative w-[80px] h-[80px] flex items-center justify-center bg-gray-100 rounded-lg">
          <FileAudio className="h-6 w-6 text-purple-500" />
          <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-[10px] truncate rounded-b-lg px-1 py-0.5">
            {file.name.length > 15 ? file.name.substring(0, 12) + '...' : file.name}
          </div>
        </div>
      )
    }
    
    // Default file preview
    else {
      return (
        <div className="relative w-[80px] h-[80px] flex items-center justify-center bg-gray-100 rounded-lg">
          {getFileIcon()}
          <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-white text-[10px] truncate rounded-b-lg px-1 py-0.5">
            {file.name.length > 15 ? file.name.substring(0, 12) + '...' : file.name}
          </div>
        </div>
      )
    }
  }

  // Select appropriate icon based on file extension
  const getFileIcon = () => {
    const documentExtensions = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt']
    
    if (documentExtensions.includes(fileExtension)) {
      return <FileText className="h-6 w-6 text-blue-500" />
    }
    
    return <File className="h-6 w-6 text-gray-500" />
  }

  return (
    <div className="group relative">
      {renderPreview()}
      
      <div className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <Button
          variant="destructive"
          size="iconSmall"
          className="h-5 w-5 rounded-full"
          onClick={onRemove}
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
      
      <div className="absolute -bottom-6 left-0 right-0 text-[10px] text-gray-500 text-center">
        {formatFileSize(file.size)}
      </div>
    </div>
  )
}