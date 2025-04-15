// widgets/chat/message_bubble.dart
import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:intl/intl.dart';
import 'package:cached_network_image/cached_network_image.dart';

class MessageBubble extends StatelessWidget {
  final MessageModel message;
  final bool isSequential;

  const MessageBubble({
    Key? key,
    required this.message,
    required this.isSequential,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    final isMine = message.isMine;
    
    if (message.isDeleted) {
      return _buildDeletedMessage(context, isMine);
    }

    return Padding(
      padding: EdgeInsets.only(
        top: isSequential ? 2 : 10,
        bottom: 2,
        left: isMine ? 60 : 0,
        right: isMine ? 0 : 60,
      ),
      child: Row(
        mainAxisAlignment: isMine ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (!isMine && !isSequential) _buildAvatar(message),
          if (!isMine && isSequential) const SizedBox(width: 36),
          
          Flexible(
            child: Column(
              crossAxisAlignment: isMine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
              children: [
                if (message.replyTo != null) _buildReplyPreview(context, message.replyTo!, isMine),
                
                Container(
                  constraints: BoxConstraints(
                    maxWidth: MediaQuery.of(context).size.width * 0.75,
                  ),
                  decoration: BoxDecoration(
                    color: isMine 
                      ? Theme.of(context).colorScheme.primary
                      : Theme.of(context).colorScheme.surfaceVariant,
                    borderRadius: _getBubbleRadius(isMine),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.05),
                        offset: const Offset(0, 1),
                        blurRadius: 2,
                      ),
                    ],
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      if (message.mediaAttachments.isNotEmpty)
                        _buildMediaAttachments(context, message.mediaAttachments),
                      if (message.content.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.all(12),
                          child: Text(
                            message.content,
                            style: TextStyle(
                              color: isMine
                                ? Theme.of(context).colorScheme.onPrimary
                                : Theme.of(context).colorScheme.onSurfaceVariant,
                              fontSize: 16,
                            ),
                          ),
                        ),
                      _buildMessageFooter(context, isMine),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDeletedMessage(BuildContext context, bool isMine) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        mainAxisAlignment: isMine ? MainAxisAlignment.end : MainAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              color: Colors.grey.withOpacity(0.2),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.do_not_disturb,
                  size: 16,
                  color: Colors.grey.shade600,
                ),
                const SizedBox(width: 8),
                Text(
                  'Tin nhắn đã bị xóa',
                  style: TextStyle(
                    color: Colors.grey.shade600,
                    fontStyle: FontStyle.italic,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildReplyPreview(BuildContext context, MessageModel replyMessage, bool isMine) {
    return Container(
      margin: const EdgeInsets.only(bottom: 4),
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: isMine
            ? Theme.of(context).colorScheme.primaryContainer
            : Theme.of(context).colorScheme.surfaceVariant.withOpacity(0.7),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: isMine
              ? Theme.of(context).colorScheme.primary.withOpacity(0.3)
              : Colors.grey.withOpacity(0.3),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            replyMessage.sender?.name ?? 'Unknown',
            style: TextStyle(
              fontWeight: FontWeight.bold,
              fontSize: 12,
              color: isMine
                  ? Theme.of(context).colorScheme.primary
                  : Theme.of(context).colorScheme.primary,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            replyMessage.isDeleted
                ? 'Tin nhắn đã bị xóa'
                : (replyMessage.content.isNotEmpty
                    ? replyMessage.content
                    : (replyMessage.mediaAttachments.isNotEmpty
                        ? '[Tệp đính kèm]'
                        : '')),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 12,
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMediaAttachments(BuildContext context, List<MessageAttachmentModel> attachments) {
    if (attachments.length == 1) {
      return _buildSingleAttachment(context, attachments.first);
    } else {
      return _buildMultipleAttachments(context, attachments);
    }
  }

  Widget _buildSingleAttachment(BuildContext context, MessageAttachmentModel attachment) {
    if (attachment.isImage) {
      return _buildImageAttachment(context, attachment);
    } else if (attachment.isVideo) {
      return _buildVideoAttachment(context, attachment);
    } else if (attachment.isAudio) {
      return _buildAudioAttachment(context, attachment);
    } else {
      return _buildFileAttachment(context, attachment);
    }
  }

  Widget _buildMultipleAttachments(BuildContext context, List<MessageAttachmentModel> attachments) {
    return Container(
      padding: const EdgeInsets.all(4),
      child: GridView.builder(
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: attachments.length > 2 ? 2 : attachments.length,
          crossAxisSpacing: 4,
          mainAxisSpacing: 4,
        ),
        itemCount: attachments.length,
        itemBuilder: (context, index) {
          final attachment = attachments[index];
          if (attachment.isImage) {
            return ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: CachedNetworkImage(
                imageUrl: attachment.url,
                fit: BoxFit.cover,
                placeholder: (context, url) => Container(
                  color: Colors.grey.shade300,
                  child: const Center(child: CircularProgressIndicator()),
                ),
                errorWidget: (context, url, error) => Container(
                  color: Colors.grey.shade300,
                  child: const Center(child: Icon(Icons.error)),
                ),
              ),
            );
          } else {
            return Container(
              decoration: BoxDecoration(
                color: Colors.grey.shade200,
                borderRadius: BorderRadius.circular(8),
              ),
              child: Center(
                child: Icon(
                  attachment.isVideo ? Icons.video_file :
                  attachment.isAudio ? Icons.audio_file :
                  Icons.insert_drive_file,
                  size: 32,
                ),
              ),
            );
          }
        },
      ),
    );
  }

  Widget _buildImageAttachment(BuildContext context, MessageAttachmentModel attachment) {
    return GestureDetector(
      onTap: () {
        // Mở ảnh đầy đủ
      },
      child: ClipRRect(
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(16),
          topRight: Radius.circular(16),
          bottomLeft: Radius.circular(4),
          bottomRight: Radius.circular(4),
        ),
        child: CachedNetworkImage(
          imageUrl: attachment.url,
          fit: BoxFit.cover,
          width: double.infinity,
          height: 200,
          placeholder: (context, url) => Container(
            color: Colors.grey.shade300,
            height: 200,
            child: const Center(child: CircularProgressIndicator()),
          ),
          errorWidget: (context, url, error) => Container(
            color: Colors.grey.shade300,
            height: 200,
            child: const Center(child: Icon(Icons.error)),
          ),
        ),
      ),
    );
  }

  Widget _buildVideoAttachment(BuildContext context, MessageAttachmentModel attachment) {
    return GestureDetector(
      onTap: () {
        // Mở video
      },
      child: Container(
        height: 200,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(8),
        ),
        child: Stack(
          alignment: Alignment.center,
          children: [
            ClipRRect(
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(16),
                topRight: Radius.circular(16),
              ),
              child: attachment.thumbnailUrl != null
                  ? CachedNetworkImage(
                      imageUrl: attachment.thumbnailUrl!,
                      fit: BoxFit.cover,
                      width: double.infinity,
                      height: 200,
                    )
                  : Container(
                      color: Colors.black,
                      width: double.infinity,
                      height: 200,
                    ),
            ),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.black.withOpacity(0.5),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.play_arrow,
                color: Colors.white,
                size: 30,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildAudioAttachment(BuildContext context, MessageAttachmentModel attachment) {
    return Container(
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: Colors.blue.withOpacity(0.1),
              shape: BoxShape.circle,
            ),
            child: const Icon(Icons.audiotrack, color: Colors.blue),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  attachment.fileName ?? 'Audio file',
                  style: const TextStyle(fontWeight: FontWeight.bold),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 4),
                Container(
                  height: 4,
                  decoration: BoxDecoration(
                    color: Colors.grey.shade300,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          const Icon(Icons.play_circle_filled, color: Colors.blue),
        ],
      ),
    );
  }

  Widget _buildFileAttachment(BuildContext context, MessageAttachmentModel attachment) {
    return Container(
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: Colors.orange.withOpacity(0.1),
              shape: BoxShape.circle,
            ),
            child: const Icon(Icons.insert_drive_file, color: Colors.orange),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  attachment.fileName ?? 'File',
                  style: const TextStyle(fontWeight: FontWeight.bold),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                if (attachment.fileSize != null) ...[
                  const SizedBox(height: 4),
                  Text(
                    _formatFileSize(attachment.fileSize!),
                    style: TextStyle(
                      fontSize: 12,
                      color: Colors.grey.shade600,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 10),
          const Icon(Icons.download, color: Colors.blue),
        ],
      ),
    );
  }

  Widget _buildMessageFooter(BuildContext context, bool isMine) {
    return Padding(
      padding: const EdgeInsets.only(right: 12, bottom: 6, left: 12),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.end,
        children: [
          if (message.isEdited)
            Padding(
              padding: const EdgeInsets.only(right: 4),
              child: Text(
                'Đã chỉnh sửa',
                style: TextStyle(
                  fontSize: 11,
                  fontStyle: FontStyle.italic,
                  color: isMine
                    ? Theme.of(context).colorScheme.onPrimary.withOpacity(0.7)
                    : Theme.of(context).colorScheme.onSurfaceVariant.withOpacity(0.7),
                ),
              ),
            ),
          Text(
            DateFormat('HH:mm').format(message.createdAt),
            style: TextStyle(
              fontSize: 11,
              color: isMine
                ? Theme.of(context).colorScheme.onPrimary.withOpacity(0.7)
                : Theme.of(context).colorScheme.onSurfaceVariant.withOpacity(0.7),
            ),
          ),
          if (isMine) ...[
            const SizedBox(width: 4),
            Icon(
              message.isRead ? Icons.done_all : Icons.done,
              size: 14,
              color: message.isRead
                ? Colors.blue
                : Theme.of(context).colorScheme.onPrimary.withOpacity(0.7),
            ),
          ],
        ],
      ),
    );
  }

  BorderRadius _getBubbleRadius(bool isMine) {
    const double radius = 18;
    const double smallRadius = 5;
    
    if (isSequential) {
      return isMine
          ? const BorderRadius.only(
              topLeft: Radius.circular(radius),
              topRight: Radius.circular(smallRadius),
              bottomLeft: Radius.circular(radius),
              bottomRight: Radius.circular(smallRadius),
            )
          : const BorderRadius.only(
              topLeft: Radius.circular(smallRadius),
              topRight: Radius.circular(radius),
              bottomLeft: Radius.circular(smallRadius),
              bottomRight: Radius.circular(radius),
            );
    } else {
      return BorderRadius.only(
        topLeft: const Radius.circular(radius),
        topRight: const Radius.circular(radius),
        bottomLeft: Radius.circular(isMine ? radius : smallRadius),
        bottomRight: Radius.circular(isMine ? smallRadius : radius),
      );
    }
  }

  Widget _buildAvatar(MessageModel message) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: CircleAvatar(
        radius: 14,
        backgroundImage: message.sender?.avatar != null
            ? NetworkImage(message.sender!.avatar!)
            : null,
        child: message.sender?.avatar == null
            ? Text(
                message.sender?.name.substring(0, 1).toUpperCase() ?? '?',
                style: const TextStyle(fontSize: 12),
              )
            : null,
      ),
    );
  }

  String _formatFileSize(int bytes) {
    if (bytes < 1024) {
      return '$bytes B';
    } else if (bytes < 1024 * 1024) {
      return '${(bytes / 1024).toStringAsFixed(1)} KB';
    } else if (bytes < 1024 * 1024 * 1024) {
      return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
    } else {
      return '${(bytes / (1024 * 1024 * 1024)).toStringAsFixed(1)} GB';
    }
  }
}