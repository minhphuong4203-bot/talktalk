import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';

class MessageBubble extends StatelessWidget {
  final MessageModel message;
  final bool isMe;
  final bool isSequential;
  final Map<String, dynamic> userAvatar;
  final Function() onLongPress;
  final bool isGroup; 
  final Map<String, dynamic>? senderInfo;

  const MessageBubble({
    Key? key,
    required this.message,
    required this.isMe,
    this.isSequential = false,
    required this.userAvatar,
    required this.onLongPress,
    this.isGroup = false,
    this.senderInfo,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    final hasMedia = false;
    
    return Padding(
      padding: EdgeInsets.only(
        left: isMe ? 64.0 : 16.0,
        right: isMe ? 16.0 : 64.0,
        bottom: isSequential ? 2.0 : 8.0,
        top: isSequential ? 2.0 : 8.0,
      ),
      child: Column(
        crossAxisAlignment: isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
        children: [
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
            mainAxisAlignment: isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
            children: [
              // Avatar (hiển thị của người gửi thực tế trong nhóm)
              if (!isMe && !isSequential)
                Container(
                  margin: const EdgeInsets.only(right: 8.0),
                  child: CircleAvatar(
                    radius: 16,
                    backgroundColor: Theme.of(context).colorScheme.primary.withOpacity(0.1),
                    backgroundImage: isGroup && senderInfo != null && senderInfo!['avatar'] != null
                        ? NetworkImage(senderInfo!['avatar']) // Avatar của người gửi trong nhóm
                        : userAvatar['avatar'] != null
                            ? NetworkImage(userAvatar['avatar'])
                            : null,
                    child: (isGroup && senderInfo != null && senderInfo!['avatar'] == null) ||
                           (!isGroup && userAvatar['avatar'] == null)
                        ? Text(
                            isGroup && senderInfo != null 
                                ? (senderInfo!['name'] ?? 'U').substring(0, 1).toUpperCase()
                                : (userAvatar['name'] ?? 'U').substring(0, 1).toUpperCase(),
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              color: Theme.of(context).colorScheme.primary,
                            ),
                          )
                        : null,
                  ),
                ),
              
              // Bubble nội dung
              Flexible(
                child: GestureDetector(
                  onLongPress: onLongPress,
                  child: Container(
                    padding: EdgeInsets.all(hasMedia ? 4 : 12),
                    decoration: BoxDecoration(
                      color: message.isDeleted 
                          ? Colors.grey.withOpacity(0.1)
                          : isMe
                              ? Theme.of(context).colorScheme.primary
                              : Theme.of(context).colorScheme.surfaceVariant,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Column(
                      crossAxisAlignment: isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
                      children: [
                        // Nội dung tin nhắn
                        Text(
                          message.content,
                          style: TextStyle(
                            color: message.isDeleted
                                ? Colors.grey
                                : isMe
                                    ? Colors.white
                                    : Theme.of(context).colorScheme.onSurfaceVariant,
                            fontStyle: message.isDeleted ? FontStyle.italic : null,
                          ),
                        ),
                        
                        // Loại bỏ phần media đính kèm vì không tồn tại thuộc tính media
                        
                        // Thời gian và trạng thái đã đọc
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              _formatTime(message.createdAt),
                              style: TextStyle(
                                fontSize: 10,
                                color: message.isDeleted
                                    ? Colors.grey
                                    : isMe
                                        ? Colors.white.withOpacity(0.7)
                                        : Colors.grey,
                              ),
                            ),
                            if (isMe && !message.isDeleted) ...[
                              SizedBox(width: 4),
                              Icon(
                                message.isRead ? Icons.done_all : Icons.done,
                                size: 12,
                                color: message.isRead ? Colors.blue : Colors.white.withOpacity(0.7),
                              )
                            ]
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  String _formatTime(DateTime time) {
    return "${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}";
  }
}
