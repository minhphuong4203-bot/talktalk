import path from 'path'
import { Request } from 'express'
import { v4 as uuidv4 } from 'uuid'
import multer, { FileFilterCallback } from 'multer'

// Configure storage in memory for processing before sending to S3
const storage = multer.memoryStorage()

// File filter to allow only images and common document types
const fileFilter = (req: Request, file: Express.Multer.File, cb: FileFilterCallback): void => {
  const allowedTypes = ['image/jpg', 'image/png', 'image/webp']

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true)
  } else {
    cb(null, false)
  }
}

// Set up multer with storage configuration
export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
})

// Generate unique filename
export const generateFileName = (originalname: string): string => {
  const uniqueId = uuidv4()
  const extension = path.extname(originalname)
  return `${uniqueId}${extension}`
}
