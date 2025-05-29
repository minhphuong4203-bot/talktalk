import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path/path.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:intl/intl.dart';
import 'package:talktalk_app/services/message.service.dart';

class MessageBubble extends StatelessWidget {
  final MessageModel message;
  final bool isMe;
  final bool isSequential;
  final Map<String, dynamic>? userAvatar;
  final Function() onLongPress;
  final bool isGroup;
  final Map<String, dynamic>? senderInfo;
  final bool isPinned;

  const MessageBubble({
    Key? key,
    required this.message,
    required this.isMe,
    this.isSequential = false,
    required this.userAvatar,
    required this.onLongPress,
    this.isGroup = false,
    this.senderInfo,
    this.isPinned = false,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    // Kiểm tra nếu tin nhắn bị xóa
    if (message.isDeleted) {
      return Container(
        margin: EdgeInsets.symmetric(vertical: 4, horizontal: isMe ? 64 : 8),
        padding: EdgeInsets.symmetric(vertical: 8, horizontal: 12),
        decoration: BoxDecoration(
          color: Colors.grey.withOpacity(0.1),
          borderRadius: BorderRadius.circular(16),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.not_interested, size: 16, color: Colors.grey),
            SizedBox(width: 8),
            Text(
              'Tin nhắn đã bị xóa',
              style: TextStyle(fontStyle: FontStyle.italic, color: Colors.grey),
            ),
          ],
        ),
      );
    }

    // Hiển thị tin nhắn bình thường với khả năng nhấn giữ
    return GestureDetector(
      onLongPress: onLongPress,
      child: Stack(
        children: [
          Padding(
            padding: EdgeInsets.only(
              top: isSequential ? 2.0 : 8.0,
              bottom: isSequential ? 2.0 : 8.0,
              left: isMe ? 64.0 : 16.0,
              right: isMe ? 16.0 : 64.0,
            ),
            child: Column(
              crossAxisAlignment:
                  isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
              children: [
                // Hiển thị tên người gửi trong nhóm
                if (isGroup && !isMe && senderInfo != null && !isSequential)
                  Padding(
                    padding: const EdgeInsets.only(left: 8.0, bottom: 4.0),
                    child: Text(
                      senderInfo!['name'] ?? 'Unknown',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                    ),
                  ),

                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  mainAxisAlignment:
                      isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
                  children: [
                    // Avatar (hiển thị của người gửi thực tế trong nhóm)
                    if (!isMe && !isSequential)
                      Container(
                        margin: const EdgeInsets.only(right: 8.0),
                        child: CircleAvatar(
                          radius: 16,
                          backgroundColor: Theme.of(
                            context,
                          ).colorScheme.primary.withOpacity(0.1),
                          backgroundImage:
                              isGroup &&
                                      senderInfo != null &&
                                      senderInfo!['avatar'] != null
                                  ? NetworkImage(
                                    senderInfo!['avatar'],
                                  ) // Avatar của người gửi trong nhóm
                                  : userAvatar != null &&
                                      userAvatar!['avatar'] != null
                                  ? NetworkImage(userAvatar!['avatar'])
                                  : null,
                          child:
                              ((isGroup &&
                                          senderInfo != null &&
                                          senderInfo!['avatar'] == null) ||
                                      (!isGroup &&
                                          (userAvatar == null ||
                                              userAvatar!['avatar'] == null)))
                                  ? Text(
                                    isGroup && senderInfo != null
                                        ? (senderInfo!['name'] ?? 'U')
                                            .substring(0, 1)
                                            .toUpperCase()
                                        : (userAvatar?['name'] ?? 'U')
                                            .substring(0, 1)
                                            .toUpperCase(),
                                    style: TextStyle(
                                      fontWeight: FontWeight.bold,
                                      color:
                                          Theme.of(context).colorScheme.primary,
                                    ),
                                  )
                                  : null,
                        ),
                      ),

                    // Bubble nội dung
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
                                : EdgeInsets.symmetric(
                                  vertical: 8,
                                  horizontal: 12,
                                ),
                        decoration: BoxDecoration(
                          color:
                              isMe
                                  ? Theme.of(
                                    context,
                                  ).colorScheme.primary.withOpacity(0.8)
                                  : Theme.of(
                                    context,
                                  ).colorScheme.surfaceVariant,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Column(
                          crossAxisAlignment:
                              isMe
                                  ? CrossAxisAlignment.end
                                  : CrossAxisAlignment.start,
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
                                            ? Theme.of(
                                              context,
                                            ).colorScheme.onPrimary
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
                                      ? EdgeInsets.only(
                                        left: 4,
                                        right: 4,
                                        bottom: 4,
                                      )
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
                                              ? Theme.of(context)
                                                  .colorScheme
                                                  .onPrimary
                                                  .withOpacity(0.7)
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
                                        message.isRead
                                            ? Icons.done_all
                                            : Icons.done,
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

                    // Avatar của người dùng (bên phải)
                    if (isMe && !isSequential)
                      Container(
                        margin: const EdgeInsets.only(left: 8.0),
                        child: CircleAvatar(
                          radius: 16,
                          backgroundColor: Theme.of(
                            context,
                          ).colorScheme.primary.withOpacity(0.1),
                          backgroundImage:
                              userAvatar != null &&
                                      userAvatar!['avatar'] != null
                                  ? NetworkImage(userAvatar!['avatar'])
                                  : null,
                          child:
                              userAvatar == null ||
                                      userAvatar!['avatar'] == null
                                  ? Text(
                                    (userAvatar?['name'] ?? 'U')
                                        .substring(0, 1)
                                        .toUpperCase(),
                                    style: TextStyle(
                                      fontWeight: FontWeight.bold,
                                      color:
                                          Theme.of(context).colorScheme.primary,
                                    ),
                                  )
                                  : null,
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),

          // Thêm biểu tượng ghim nếu tin nhắn được ghim
          if (isPinned)
            Positioned(
              top: 0,
              right: isMe ? 0 : null,
              left: isMe ? null : 0,
              child: Container(
                padding: EdgeInsets.all(2),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.primaryContainer,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(
                  Icons.push_pin,
                  size: 12,
                  color: Theme.of(context).colorScheme.primary,
                ),
              ),
            ),
        ],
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
            loadingBuilder: (context, child, loadingProgress) {
              if (loadingProgress == null) return child;
              return Center(
                child: CircularProgressIndicator(
                  value:
                      loadingProgress.expectedTotalBytes != null
                          ? loadingProgress.cumulativeBytesLoaded /
                              loadingProgress.expectedTotalBytes!
                          : null,
                ),
              );
            },
            errorBuilder: (context, error, stackTrace) {
              return Container(
                color: Colors.grey.shade300,
                child: Center(child: Icon(Icons.broken_image)),
              );
            },
          ),
        ),
      );
    } else if (fileType.startsWith('video/')) {
      // Hiển thị thumbnail cho video
      return GestureDetector(
        onTap: () {
          // Mở video player
        },
        child: Stack(
          alignment: Alignment.center,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: Container(
                color: Colors.grey.shade800,
                child: Center(
                  child: Icon(Icons.video_file, size: 40, color: Colors.white),
                ),
              ),
            ),
            Icon(Icons.play_circle_fill, size: 40, color: Colors.white),
          ],
        ),
      );
    } else {
      // Hiển thị cho các loại file khác
      return _buildAttachmentThumbnail(context, attachment);
    }
  }

  // Tạo thumbnail cho file đính kèm
  Widget _buildAttachmentThumbnail(
    BuildContext context,
    MediaAttachment attachment,
  ) {
    final fileType = attachment.fileType ?? '';
    final fileName = attachment.fileName ?? basename(attachment.url);

    IconData icon;
    Color color;

    if (fileType.startsWith('image/')) {
      icon = Icons.image;
      color = Colors.blue;
    } else if (fileType.startsWith('video/')) {
      icon = Icons.video_file;
      color = Colors.red;
    } else if (fileType.startsWith('audio/')) {
      icon = Icons.audio_file;
      color = Colors.purple;
    } else if (fileType.contains('pdf')) {
      icon = Icons.picture_as_pdf;
      color = Colors.red;
    } else if (fileType.contains('word') || fileType.contains('document')) {
      icon = Icons.description;
      color = Colors.blue;
    } else if (fileType.contains('excel') || fileType.contains('sheet')) {
      icon = Icons.table_chart;
      color = Colors.green;
    } else if (fileType.contains('zip') || fileType.contains('rar')) {
      icon = Icons.folder_zip;
      color = Colors.amber;
    } else {
      icon = Icons.insert_drive_file;
      color = Colors.grey;
    }

    return GestureDetector(
      onTap: () {
        // Mở file
      },
      child: Container(
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surfaceVariant.withOpacity(0.5),
          borderRadius: BorderRadius.circular(8),
        ),
        padding: EdgeInsets.all(8),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 32, color: color),
            SizedBox(height: 8),
            Text(
              fileName,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12),
            ),
          ],
        ),
      ),
    );
  }

  // Menu tùy chọn của tin nhắn
  void _showMenu(BuildContext context) {
    final RenderBox renderBox = context.findRenderObject() as RenderBox;
    final size = renderBox.size;
    final offset = renderBox.localToGlobal(Offset.zero);
    showMenu(
      context: context,
      position: RelativeRect.fromLTRB(
        offset.dx,
        offset.dy,
        offset.dx + size.width,
        offset.dy + size.height,
      ),
      items: [
        PopupMenuItem<String>(
          value: 'copy',
          child: Row(
            children: [
              Icon(Icons.copy, size: 18),
              SizedBox(width: 8),
              Text('Sao chép'),
            ],
          ),
        ),
        PopupMenuItem<String>(
          value: 'forward',
          child: Row(
            children: [
              Icon(Icons.forward, size: 18),
              SizedBox(width: 8),
              Text('Chuyển tiếp'),
            ],
          ),
        ),
        PopupMenuItem<String>(
          value: 'delete',
          child: Row(
            children: [
              Icon(Icons.delete, size: 18),
              SizedBox(width: 8),
              Text('Xóa'),
            ],
          ),
        ),
        PopupMenuItem<String>(
          value: isPinned ? 'unpin' : 'pin',
          child: Row(
            children: [
              Icon(
                isPinned ? Icons.push_pin : Icons.push_pin_outlined,
                size: 18,
              ),
              SizedBox(width: 8),
              Text(isPinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'),
            ],
          ),
        ),
      ],
      elevation: 8.0,
    ).then((value) {
      if (value != null) {
        _handleMenuAction(value, context);
      }
    });
  }

  // Xử lý action khi chọn menu
  void _handleMenuAction(String value, BuildContext context) {
    switch (value) {
      case 'copy':
        _copyToClipboard(context);
        break;
      case 'forward':
        _forwardMessage(context);
        break;
      case 'delete':
        _deleteMessage(context);
        break;
      case 'pin':
        _pinMessage(context);
        break;
      case 'unpin':
        _unpinMessage(context);
        break;
    }
  }

  // Sao chép tin nhắn vào clipboard
  void _copyToClipboard(BuildContext context) {
    Clipboard.setData(ClipboardData(text: message.content)).then((_) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Đã sao chép tin nhắn')));
    });
  }

  // Chuyển tiếp tin nhắn
  void _forwardMessage(BuildContext context) {
    // Mở màn hình chọn người nhận để chuyển tiếp tin nhắn
  }

  // Xóa tin nhắn
  void _deleteMessage(BuildContext context) {
    // Hiển thị hộp thoại xác nhận trước khi xóa
    showDialog(
      context: context,
      builder:
          (context) => AlertDialog(
            title: Text('Xác nhận xóa tin nhắn'),
            content: Text('Bạn có chắc chắn muốn xóa tin nhắn này không?'),
            actions: [
              TextButton(
                onPressed: () {
                  Navigator.of(context).pop();
                },
                child: Text('Hủy'),
              ),
              TextButton(
                onPressed: () {
                  // Xóa tin nhắn
                  Navigator.of(context).pop();
                },
                child: Text('Xóa'),
              ),
            ],
          ),
    );
  }

  // Ghim tin nhắn
  Future<void> _pinMessage(BuildContext context) async {
    try {
      final MessageService _messageService = MessageService();
      // Cần truyền thêm tham số conversationId
      final pinned = await _messageService.pinMessage(
        messageId: message.id,
        // Thêm tham số này
      );

      if (pinned != null) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Đã ghim tin nhắn')));
      }
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể ghim tin nhắn: $e')));
    }
  }

  // Bỏ ghim tin nhắn
  Future<void> _unpinMessage(BuildContext context) async {
    try {
      final MessageService _messageService = MessageService();
      // Cần truyền thêm tham số conversationId
      final unpinned = await _messageService.unpinMessage(
        messageId: message.id,
        // Thêm tham số này
      );

      if (unpinned != null) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Đã bỏ ghim tin nhắn')));
      }
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể bỏ ghim tin nhắn: $e')));
    }
  }
}
