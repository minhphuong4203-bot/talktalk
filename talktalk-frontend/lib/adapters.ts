import type { MessageAttachmentType } from '@/types'

/**
 * Adapts a MessageAttachment from the API into a MessageAttachmentType for UI components
 * This handles the different field requirements between the two types
 */
export function adaptApiAttachment(attachment: MessageAttachmentType): MessageAttachmentType {
  return {
    id: attachment.id,
    url: attachment.url,
    fileName: attachment.fileName || 'Untitled', // Provide default values for required fields
    fileType: attachment.fileType || 'application/octet-stream',
    fileSize: attachment.fileSize || 0,
    thumbnailUrl: attachment.thumbnailUrl
  };
}