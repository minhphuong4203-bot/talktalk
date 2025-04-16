import 'package:intl/intl.dart';

class MessageModel {
  final int id;
  final String content;
  final int senderId;
  final int receiverId;
  final int conversationId;
  final bool isRead;
  final bool isDeleted;
  final DateTime createdAt;
  final String? senderAvatar;   

  MessageModel({
    required this.id,
    required this.content,
    required this.senderId,
    required this.receiverId,
    required this.conversationId,
    required this.isRead,
    required this.isDeleted,
    required this.createdAt,
    this.senderAvatar,         
  });

  // Tạo một bản sao với isRead = true
  MessageModel markAsRead() {
    return MessageModel(
      id: id,
      content: content,
      senderId: senderId,
      receiverId: receiverId,
      conversationId: conversationId,
      isDeleted: isDeleted,
      createdAt: createdAt,
      isRead: true,
      senderAvatar: senderAvatar,
    );
  }

  factory MessageModel.fromMap(Map<String, dynamic> map) {
    return MessageModel(
      id: map['id'],
      content: map['content'],
      senderId: map['senderId'],
      receiverId: map['receiverId'],
      conversationId: map['conversationId'],
      isRead: map['isRead'] ?? false,
      isDeleted: map['isDeleted'] ?? false,
      createdAt: map['createdAt'] != null
          ? DateTime.parse(map['createdAt'])
          : DateTime.now(),
      senderAvatar: map['sender']?['avatar'] ?? map['senderAvatar'],
    );
  }
}