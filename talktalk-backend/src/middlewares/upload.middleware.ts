import path from 'path'
import { Request } from 'express'
import { v4 as uuidv4 } from 'uuid'
import multer, { FileFilterCallback } from 'multer'

const MAX_SIZE_FILE = 20 * 1024 * 1024 // 20MB
const ALLOWED_FILE_TYPES = [
  // Image formats
  'image/jpg',
  'image/png',
  'image/webp',
  'image/jpeg',
  'image/gif',
  'image/svg+xml',

  // Document formats
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',

  // Video formats
  'video/mp4',
  'video/mpeg',
  'video/quicktime',
  'video/x-msvideo',
  'video/webm',
  'video/3gpp',
  'video/3gpp2',

  // Audio formats
  'audio/mpeg',
  'audio/ogg',
  'audio/wav',
  'audio/webm',
  'audio/aac',
  'audio/midi',
  'audio/x-midi',
]

// Configure storage in memory for processing before sending to S3
const storage = multer.memoryStorage()

// File filter to allow only images and common document types
const fileFilter = (req: Request, file: Express.Multer.File, cb: FileFilterCallback): void => {
  if (!ALLOWED_FILE_TYPES.includes(file.mimetype)) {
    cb(new Error('File type not allowed'))
  }

  if (file.size > MAX_SIZE_FILE) {
    cb(new Error('File size exceeds limit'))
  }

  cb(null, true)
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_SIZE_FILE },
})

const generateFileName = (originalname: string): string => {
  const uniqueId = uuidv4()
  const extension = path.extname(originalname)
  return `${uniqueId}${extension}`
}

export { upload, generateFileName }
