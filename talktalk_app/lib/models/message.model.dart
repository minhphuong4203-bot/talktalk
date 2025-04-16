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
  });

  factory MessageModel.fromMap(Map<String, dynamic> map) {
    return MessageModel(
      id: map['id'],
      content: map['content'] ?? "",
      senderId: map['senderId'],
      receiverId: map['receiverId'],
      conversationId: map['conversationId'],
      isRead: map['isRead'] ?? false,
      isDeleted: map['isDeleted'] ?? false,
      createdAt: map['createdAt'] != null
          ? DateTime.parse(map['createdAt'])
          : DateTime.now(),
      updatedAt: map['updatedAt'] != null
          ? DateTime.parse(map['updatedAt'])
          : null,
      isFromCurrentUser: map['isFromCurrentUser'],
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
    );
  }
}