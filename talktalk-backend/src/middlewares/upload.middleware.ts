import path from 'path'
import { Request } from 'express'
import { v4 as uuidv4 } from 'uuid'
import multer, { FileFilterCallback } from 'multer'

const MAX_SIZE_FILE = 10 * 1024 * 1024 // 10MB
const ALLOWED_FILE_TYPES = [
  'image/jpg',
  'image/png',
  'image/webp',
  'image/jpeg',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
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
