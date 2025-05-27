import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:intl/intl.dart';

class MessageBubble extends StatelessWidget {
  final MessageModel message;
  final bool isMe;
  final bool isSequential;
  final Map<String, dynamic>? userAvatar;
  final Function() onLongPress; // Thay đổi từ VoidCallback sang Function()

  const MessageBubble({
    Key? key,
    required this.message,
    required this.isMe,
    required this.isSequential,
    this.userAvatar,
    required this.onLongPress,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    // Xác định nếu đây là tin nhắn hệ thống
    bool isSystemMessage =
        message.content.contains('was added to the conversation') ||
        message.content.contains('was removed from the conversation') ||
        message.content.contains('has left the group') ||
        message.content.contains('updated the group name') ||
        message.content.contains('is now a admin') ||
        message.content.contains('Tin nhắn đã bị thu hồi');

    if (isSystemMessage) {
      // Hiển thị tin nhắn hệ thống ở giữa
      return Padding(
        padding: EdgeInsets.symmetric(vertical: 8.0, horizontal: 16.0),
        child: Center(
          child: Container(
            padding: EdgeInsets.symmetric(vertical: 4.0, horizontal: 12.0),
            decoration: BoxDecoration(
              color: Colors.grey.withOpacity(0.2),
              borderRadius: BorderRadius.circular(12.0),
            ),
            child: Text(
              message.content,
              style: TextStyle(
                fontSize: 12.0,
                fontStyle: FontStyle.italic,
                color: Colors.grey[700],
              ),
              textAlign: TextAlign.center,
            ),
          ),
        ),
      );
    }

    // Hiển thị tin nhắn bình thường với khả năng nhấn giữ
    return GestureDetector(
      onLongPress: message.isDeleted ? null : onLongPress,
      child: Padding(
        padding: EdgeInsets.only(
          top: 2,
          bottom: 2,
          left: isMe ? 64 : 8,
          right: isMe ? 8 : 64,
        ),
        child: Row(
          mainAxisAlignment:
              isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            // Avatar của người khác (bên trái)
            if (!isMe && !isSequential)
              Container(
                margin: const EdgeInsets.only(right: 8),
                width: 28,
                height: 28,
                child: CircleAvatar(
                  backgroundImage:
                      userAvatar != null && userAvatar!['avatar'] != null
                          ? NetworkImage(userAvatar!['avatar'])
                          : null,
                  child:
                      userAvatar == null || userAvatar!['avatar'] == null
                          ? Text(
                            (userAvatar?['name'] ?? 'U')
                                .substring(0, 1)
                                .toUpperCase(),
                            style: TextStyle(fontSize: 14),
                          )
                          : null,
                ),
              )
            else if (!isMe && isSequential)
              SizedBox(width: 36),

            // Nội dung tin nhắn
            Flexible(
              child: Container(
                padding:
                    message.mediaAttachments != null &&
                            message.mediaAttachments!.isNotEmpty
                        ? EdgeInsets.only(
                          top: 8,
                          left: 8,
                          right: 8,
                          bottom: message.content.isEmpty ? 8 : 0,
                        )
                        : EdgeInsets.symmetric(vertical: 8, horizontal: 12),
                decoration: BoxDecoration(
                  color:
                      isMe
                          ? Theme.of(
                            context,
                          ).colorScheme.primary.withOpacity(0.8)
                          : Theme.of(context).colorScheme.surfaceVariant,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Column(
                  crossAxisAlignment:
                      isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
                  children: [
                    // Hiển thị file đính kèm nếu có
                    if (message.mediaAttachments != null &&
                        message.mediaAttachments!.isNotEmpty)
                      _buildAttachmentsPreview(context),

                    // Nội dung tin nhắn
                    if (message.content.isNotEmpty)
                      Padding(
                        padding:
                            message.mediaAttachments != null &&
                                    message.mediaAttachments!.isNotEmpty
                                ? EdgeInsets.only(
                                  top: 8,
                                  left: 4,
                                  right: 4,
                                  bottom: 4,
                                )
                                : EdgeInsets.zero,
                        child: Text(
                          message.content,
                          style: TextStyle(
                            color:
                                isMe
                                    ? Theme.of(context).colorScheme.onPrimary
                                    : Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                          ),
                        ),
                      ),

                    // Thời gian và trạng thái
                    Padding(
                      padding:
                          message.mediaAttachments != null &&
                                  message.mediaAttachments!.isNotEmpty
                              ? EdgeInsets.only(left: 4, right: 4, bottom: 4)
                              : EdgeInsets.zero,
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        mainAxisAlignment:
                            isMe
                                ? MainAxisAlignment.end
                                : MainAxisAlignment.start,
                        children: [
                          Text(
                            _formatTimestamp(message.createdAt),
                            style: TextStyle(
                              fontSize: 10,
                              color:
                                  isMe
                                      ? Theme.of(
                                        context,
                                      ).colorScheme.onPrimary.withOpacity(0.7)
                                      : Theme.of(context)
                                          .colorScheme
                                          .onSurfaceVariant
                                          .withOpacity(0.7),
                            ),
                          ),
                          if (isMe)
                            Padding(
                              padding: const EdgeInsets.only(left: 4),
                              child: Icon(
                                message.isRead ? Icons.done_all : Icons.done,
                                size: 12,
                                color:
                                    message.isRead
                                        ? Colors.lightBlueAccent
                                        : Theme.of(context)
                                            .colorScheme
                                            .onPrimary
                                            .withOpacity(0.7),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // Avatar của bạn (bên phải)
            if (isMe && !isSequential)
              Container(
                margin: const EdgeInsets.only(left: 8),
                width: 28,
                height: 28,
                child: CircleAvatar(
                  backgroundImage:
                      userAvatar != null && userAvatar!['avatar'] != null
                          ? NetworkImage(userAvatar!['avatar'])
                          : null,
                  child:
                      userAvatar == null || userAvatar!['avatar'] == null
                          ? Text(
                            (userAvatar?['name'] ?? 'U')
                                .substring(0, 1)
                                .toUpperCase(),
                            style: TextStyle(fontSize: 14),
                          )
                          : null,
                ),
              )
            else if (isMe && isSequential)
              SizedBox(width: 36),
          ],
        ),
      ),
    );
  }

  String _formatTimestamp(DateTime timestamp) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final dateToCheck = DateTime(
      timestamp.year,
      timestamp.month,
      timestamp.day,
    );

    final formatter = DateFormat('HH:mm');

    if (dateToCheck == today) {
      return formatter.format(timestamp);
    } else if (dateToCheck == today.subtract(const Duration(days: 1))) {
      return 'Hôm qua, ${formatter.format(timestamp)}';
    } else {
      return '${DateFormat('dd/MM').format(timestamp)}, ${formatter.format(timestamp)}';
    }
  }

  // Phương thức mới để xây dựng preview cho file đính kèm
  Widget _buildAttachmentsPreview(BuildContext context) {
    final attachments = message.mediaAttachments!;

    // Nếu chỉ có 1 file đính kèm
    if (attachments.length == 1) {
      return _buildSingleAttachment(context, attachments.first);
    }

    // Nếu có nhiều file đính kèm
    return SizedBox(
      height: 120,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        itemCount: attachments.length,
        itemBuilder: (context, index) {
          final attachment = attachments[index];
          return Container(
            width: 120,
            height: 120,
            margin: EdgeInsets.only(
              right: index < attachments.length - 1 ? 4 : 0,
            ),
            child: _buildAttachmentThumbnail(context, attachment),
          );
        },
      ),
    );
  }

  // Xây dựng hiển thị cho 1 file đính kèm duy nhất
  Widget _buildSingleAttachment(
    BuildContext context,
    MediaAttachment attachment,
  ) {
    final fileType = attachment.fileType ?? '';

    if (fileType.startsWith('image/')) {
      // Hiển thị hình ảnh
      return GestureDetector(
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder:
                  (context) => Scaffold(
                    appBar: AppBar(),
                    body: Center(
                      child: InteractiveViewer(
                        child: Image.network(
                          attachment.url,
                          fit: BoxFit.contain,
                          loadingBuilder: (context, child, loadingProgress) {
                            if (loadingProgress == null) return child;
                            return Center(child: CircularProgressIndicator());
                          },
                          errorBuilder: (context, error, stackTrace) {
                            return Center(
                              child: Text('Không thể tải hình ảnh'),
                            );
                          },
                        ),
                      ),
                    ),
                  ),
            ),
          );
        },
        child: ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: Image.network(
            attachment.url,
            fit: BoxFit.cover,
            width: 200,
            height: 150,
            loadingBuilder: (context, child, loadingProgress) {
              if (loadingProgress == null) return child;
              return Container(
                width: 200,
                height: 150,
                child: Center(child: CircularProgressIndicator()),
              );
            },
            errorBuilder: (context, error, stackTrace) {
              return Container(
                width: 200,
                height: 150,
                color: Colors.grey.shade200,
                child: Center(child: Icon(Icons.broken_image, size: 40)),
              );
            },
          ),
        ),
      );
    } else if (fileType.startsWith('video/')) {
      // Hiển thị thumbnail video
      return GestureDetector(
        onTap: () {
          // Mở video player screen
        },
        child: Stack(
          alignment: Alignment.center,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child:
                  attachment.thumbnailUrl != null
                      ? Image.network(
                        attachment.thumbnailUrl!,
                        fit: BoxFit.cover,
                        width: 200,
                        height: 150,
                      )
                      : Container(
                        width: 200,
                        height: 150,
                        color: Colors.grey.shade800,
                      ),
            ),
            Container(
              width: 50,
              height: 50,
              decoration: BoxDecoration(
                color: Colors.black54,
                shape: BoxShape.circle,
              ),
              child: Icon(Icons.play_arrow, color: Colors.white, size: 30),
            ),
          ],
        ),
      );
    } else {
      // Hiển thị file thông thường
      return GestureDetector(
        onTap: () {
          // Mở file hoặc download
        },
        child: Container(
          padding: EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.grey.shade200,
            borderRadius: BorderRadius.circular(8),
          ),
          child: Row(
            children: [
              Icon(
                _getFileIcon(fileType),
                size: 40,
                color: _getFileColor(fileType),
              ),
              SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      attachment.fileName ?? 'File',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                    SizedBox(height: 4),
                    Text(
                      _formatFileSize(attachment.fileSize),
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.grey.shade700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    }
  }

  // Xây dựng thumbnail cho file trong danh sách nhiều file
  Widget _buildAttachmentThumbnail(
    BuildContext context,
    MediaAttachment attachment,
  ) {
    final fileType = attachment.fileType ?? '';

    if (fileType.startsWith('image/')) {
      return ClipRRect(
        borderRadius: BorderRadius.circular(8),
        child: Image.network(attachment.url, fit: BoxFit.cover),
      );
    } else if (fileType.startsWith('video/')) {
      return Stack(
        alignment: Alignment.center,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child:
                attachment.thumbnailUrl != null
                    ? Image.network(attachment.thumbnailUrl!, fit: BoxFit.cover)
                    : Container(color: Colors.grey.shade800),
          ),
          Icon(Icons.play_circle_fill, color: Colors.white, size: 30),
        ],
      );
    } else {
      return Container(
        decoration: BoxDecoration(
          color: Colors.grey.shade200,
          borderRadius: BorderRadius.circular(8),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              _getFileIcon(fileType),
              size: 40,
              color: _getFileColor(fileType),
            ),
            SizedBox(height: 4),
            Text(
              attachment.fileName?.split('.').last.toUpperCase() ?? 'FILE',
              style: TextStyle(fontSize: 12),
            ),
          ],
        ),
      );
    }
  }

  // Hiển thị icon phù hợp với loại file
  IconData _getFileIcon(String fileType) {
    if (fileType.startsWith('application/pdf')) return Icons.picture_as_pdf;
    if (fileType.startsWith('application/msword') ||
        fileType.startsWith(
          'application/vnd.openxmlformats-officedocument.wordprocessingml',
        ))
      return Icons.description;
    if (fileType.startsWith('application/vnd.ms-excel') ||
        fileType.startsWith(
          'application/vnd.openxmlformats-officedocument.spreadsheetml',
        ))
      return Icons.table_chart;
    if (fileType.startsWith('audio/')) return Icons.audiotrack;
    return Icons.insert_drive_file;
  }

  // Màu phù hợp với loại file
  Color _getFileColor(String fileType) {
    if (fileType.startsWith('application/pdf')) return Colors.red;
    if (fileType.startsWith('application/msword') ||
        fileType.startsWith(
          'application/vnd.openxmlformats-officedocument.wordprocessingml',
        ))
      return Colors.blue;
    if (fileType.startsWith('application/vnd.ms-excel') ||
        fileType.startsWith(
          'application/vnd.openxmlformats-officedocument.spreadsheetml',
        ))
      return Colors.green;
    if (fileType.startsWith('audio/')) return Colors.orange;
    return Colors.grey;
  }

  // Format kích thước file
  String _formatFileSize(int? size) {
    if (size == null) return '';

    const suffixes = ['B', 'KB', 'MB', 'GB', 'TB'];
    var i = 0;
    double s = size.toDouble();

    while (s >= 1024 && i < suffixes.length - 1) {
      s /= 1024;
      i++;
    }

    return '${s.toStringAsFixed(1)} ${suffixes[i]}';
  }
}
