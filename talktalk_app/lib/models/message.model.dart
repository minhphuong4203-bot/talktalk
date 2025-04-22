class MessageModel {
  final int id;
  final String content;
  final int senderId;
  final int receiverId;
  final int conversationId;
  final bool isRead;
  final bool isDeleted;
  final DateTime createdAt;
  final DateTime? updatedAt;
  final bool? isFromCurrentUser;
  final bool isTempMessage;
  MessageModel({
    required this.id,
    required this.content,
    required this.senderId,
    required this.receiverId,
    required this.conversationId,
    required this.isRead,
    required this.isDeleted,
    required this.createdAt,
    this.updatedAt,
    this.isFromCurrentUser,
    this.isTempMessage = false,
  });

  factory MessageModel.fromMap(Map<String, dynamic> map) {

    try {
      return MessageModel(
        id: map['id'] ?? 0,
        content: map['content'] ?? '',
        senderId: map['senderId'] ?? map['sender_id'] ?? 0,
        receiverId: map['receiverId'] ?? map['receiver_id'] ?? 0,
        conversationId: map['conversationId'] ?? map['conversation_id'] ?? 0,
        isRead: map['isRead'] ?? map['is_read'] ?? false,
        isDeleted: map['isDeleted'] ?? map['is_deleted'] ?? false,
        createdAt:
            map['createdAt'] != null
                ? DateTime.parse(map['createdAt'])
                : (map['created_at'] != null
                    ? DateTime.parse(map['created_at'])
                    : DateTime.now()),
        isFromCurrentUser: map['isFromCurrentUser'] ?? false,
      );
    } catch (e) {
      print('Error creating MessageModel from map: $e');
      print('Problematic data: $map');
      throw e;
    }

    return MessageModel(
      id: map['id'],
      content: map['content'] ?? "",
      senderId: map['senderId'],
      receiverId: map['receiverId'],
      conversationId: map['conversationId'],
      isRead: map['isRead'] ?? false,
      isDeleted: map['isDeleted'] ?? false,
      createdAt:
          map['createdAt'] != null
              ? DateTime.parse(map['createdAt'])
              : DateTime.now(),
      updatedAt:
          map['updatedAt'] != null ? DateTime.parse(map['updatedAt']) : null,
      isFromCurrentUser: map['isFromCurrentUser'],
      isTempMessage: map['isTempMessage'] ?? false,
    );

  }

  MessageModel copyWith({
    int? id,
    String? content,
    int? senderId,
    int? receiverId,
    int? conversationId,
    bool? isRead,
    bool? isDeleted,
    DateTime? createdAt,
    DateTime? updatedAt,
    bool? isFromCurrentUser,
    bool? isTempMessage,
  }) {
    return MessageModel(
      id: id ?? this.id,
      content: content ?? this.content,
      senderId: senderId ?? this.senderId,
      receiverId: receiverId ?? this.receiverId,
      conversationId: conversationId ?? this.conversationId,
      isRead: isRead ?? this.isRead,
      isDeleted: isDeleted ?? this.isDeleted,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      isFromCurrentUser: isFromCurrentUser ?? this.isFromCurrentUser,
      isTempMessage: isTempMessage ?? this.isTempMessage,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'content': content,
      'senderId': senderId,
      'receiverId': receiverId,
      'conversationId': conversationId,
      'isRead': isRead,
      'isDeleted': isDeleted,
      'createdAt': createdAt.toIso8601String(),
      'updatedAt': updatedAt?.toIso8601String(),
      'isFromCurrentUser': isFromCurrentUser,
      'isTempMessage': isTempMessage,
    };
  }
}
