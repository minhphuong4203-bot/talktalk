import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:intl/intl.dart';

class MessageBubble extends StatelessWidget {
  final MessageModel message;
  final bool isSequential;
  final int? currentUserId;

  const MessageBubble({
    Key? key,
    required this.message,
    required this.isSequential,
    this.currentUserId,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    bool isMe = currentUserId == message.senderId;

    return Padding(
      padding: EdgeInsets.only(
        top: isSequential ? 2 : 10,
        bottom: 2,
        left: 16,
        right: 16,
      ),
      child: Column(
        crossAxisAlignment: isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              if (!isMe && !isSequential) _buildAvatar(),
              
              Flexible(
                child: Container(
                  constraints: BoxConstraints(
                    maxWidth: MediaQuery.of(context).size.width * 0.7,
                  ),
                  padding: EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  decoration: BoxDecoration(
                    color: isMe ? Theme.of(context).primaryColor : Colors.grey.shade200,
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: Column(
                    crossAxisAlignment: isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
                    children: [
                      if (message.isDeleted)
                        Text(
                          'Tin nhắn đã bị xóa',
                          style: TextStyle(
                            color: isMe ? Colors.white70 : Colors.black54,
                            fontStyle: FontStyle.italic,
                          ),
                        )
                      else
                        Text(
                          message.content,
                          style: TextStyle(
                            color: isMe ? Colors.white : Colors.black,
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          
          // Hiển thị thời gian và trạng thái đã đọc
          Padding(
            padding: const EdgeInsets.only(top: 2, left: 4, right: 4),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
              children: [
                Text(
                  _formatMessageTime(message.createdAt),
                  style: TextStyle(
                    fontSize: 11,
                    color: Colors.grey.shade600,
                  ),
                ),
                
                // Hiển thị tick đã đọc (chỉ cho tin nhắn của mình)
                if (isMe) 
                  Padding(
                    padding: const EdgeInsets.only(left: 4),
                    child: Icon(
                      message.isRead ? Icons.done_all : Icons.done, 
                      size: 14,
                      color: message.isRead ? Colors.blue : Colors.grey.shade600,
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAvatar() {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: CircleAvatar(
        radius: 16,
        backgroundImage: NetworkImage(message.senderAvatar ?? ''),
        child: (message.senderAvatar == null || message.senderAvatar!.isEmpty)
            ? Text(message.senderId.toString()[0])
            : null,
      ),
    );
  }

  String _formatMessageTime(DateTime time) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final yesterday = DateTime(now.year, now.month, now.day - 1);
    final messageDate = DateTime(time.year, time.month, time.day);

    if (messageDate == today) {
      return DateFormat('HH:mm').format(time);
    } else if (messageDate == yesterday) {
      return 'Hôm qua ${DateFormat('HH:mm').format(time)}';
    } else {
      return DateFormat('dd/MM/yyyy HH:mm').format(time);
    }
  }
}