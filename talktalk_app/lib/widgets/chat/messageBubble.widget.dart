import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:intl/intl.dart';

class MessageBubble extends StatelessWidget {
  final MessageModel message;
  final bool isSequential;
  final int? currentUserId;
  final bool isMe; // Thêm tham số mới
  final Function()? onLongPress;

  const MessageBubble({
    Key? key,
    required this.message,
    this.isSequential = false,
    this.currentUserId,
    this.isMe = false, // Mặc định là false
    this.onLongPress,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    // bool isMe = currentUserId == message.senderId;

    return GestureDetector(
      onLongPress: onLongPress,
      child: Align(
        alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
        child: Container(
          margin: EdgeInsets.only(
            left: isMe ? 80 : 10,
            right: isMe ? 10 : 80,
            top: isSequential ? 3 : 10,
            bottom: 3,
          ),
          padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 10),
          decoration: BoxDecoration(
            color: isMe ? Theme.of(context).primaryColor : Colors.grey[300],
            borderRadius: BorderRadius.circular(12),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                message.content,
                style: TextStyle(color: isMe ? Colors.white : Colors.black),
              ),
              const SizedBox(height: 3),
              Text(
                _formatMessageTime(message.createdAt),
                style: TextStyle(
                  color: isMe ? Colors.white70 : Colors.black54,
                  fontSize: 10,
                ),
              ),
            ],
          ),
        ),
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
