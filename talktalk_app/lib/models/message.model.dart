class MediaAttachment {
  final int? id;
  final String url;
  final String? fileName;
  final String? fileType;
  final int? fileSize;
  final String? thumbnailUrl;

  MediaAttachment({
    this.id,
    required this.url,
    this.fileName,
    this.fileType,
    this.fileSize,
    this.thumbnailUrl,
  });

  factory MediaAttachment.fromMap(Map<String, dynamic> map) {
    return MediaAttachment(
      id: map['id'],
      url: map['url'],
      fileName: map['fileName'],
      fileType: map['fileType'],
      fileSize: map['fileSize'],
      thumbnailUrl: map['thumbnailUrl'],
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'url': url,
      'fileName': fileName,
      'fileType': fileType,
      'fileSize': fileSize,
      'thumbnailUrl': thumbnailUrl,
    };
  }
}

class MessageModel {
  final int id;
  final String content;
  final int senderId;
  final int? receiverId; // Để nullable vì có thể là tin nhắn hệ thống
  final int conversationId;
  final bool isRead;
  final bool isDeleted;
  final bool? isEdited;
  final bool? isForwarded;
  final int? originalMessageId; // Nullable field
  final DateTime? deletedAt;
  final DateTime? editedAt;
  final DateTime createdAt;
  final DateTime? updatedAt;
  final int? replyToId; // Nullable field
  final Map<String, dynamic>? sender; // Thêm thông tin người gửi
  final List<MediaAttachment>? mediaAttachments;
  final Map<String, dynamic>? replyTo; // Thêm thông tin tin nhắn trả lời
  final bool? isFromCurrentUser;

  MessageModel({
    required this.id,
    required this.content,
    required this.senderId,
    this.receiverId,
    required this.conversationId,
    required this.isRead,
    required this.isDeleted,
    this.isEdited,
    this.isForwarded,
    this.originalMessageId,
    this.deletedAt,
    this.editedAt,
    required this.createdAt,
    this.updatedAt,
    this.replyToId,
    this.sender,
    this.mediaAttachments,
    this.replyTo,
    this.isFromCurrentUser,
  });

  // Cập nhật factory method để xử lý tất cả các trường null
  factory MessageModel.fromMap(Map<String, dynamic> map) {
    try {
      // Xử lý mediaAttachments
      List<MediaAttachment>? mediaAttachments;
      if (map['mediaAttachments'] != null) {
        if (map['mediaAttachments'] is List) {
          mediaAttachments =
              (map['mediaAttachments'] as List)
                  .map(
                    (item) => MediaAttachment.fromMap(
                      item is Map<String, dynamic>
                          ? item
                          : {'url': 'placeholder', 'id': 0},
                    ),
                  )
                  .toList();
        } else {
          print('WARNING: mediaAttachments is not a List');
          mediaAttachments = [];
        }
      } else {
        mediaAttachments = [];
      }

      // Xử lý các trường có thể null với giá trị mặc định
      return MessageModel(
        id: map['id'] is int ? map['id'] : 0,
        content: map['content'] is String ? map['content'] : '',
        senderId: map['senderId'] is int ? map['senderId'] : 0,
        receiverId: map['receiverId'] is int ? map['receiverId'] : 0,
        conversationId:
            map['conversationId'] is int ? map['conversationId'] : 0,
        isRead: map['isRead'] is bool ? map['isRead'] : false,
        isDeleted: map['isDeleted'] is bool ? map['isDeleted'] : false,
        isEdited: map['isEdited'] is bool ? map['isEdited'] : false,
        isForwarded: map['isForwarded'] is bool ? map['isForwarded'] : false,
        originalMessageId:
            map['originalMessageId'] is int ? map['originalMessageId'] : null,
        deletedAt:
            map['deletedAt'] != null
                ? map['deletedAt'] is String
                    ? DateTime.parse(map['deletedAt'])
                    : null
                : null,
        editedAt:
            map['editedAt'] != null
                ? map['editedAt'] is String
                    ? DateTime.parse(map['editedAt'])
                    : null
                : null,
        createdAt:
            map['createdAt'] != null
                ? map['createdAt'] is String
                    ? DateTime.parse(map['createdAt'])
                    : DateTime.now()
                : DateTime.now(),
        updatedAt:
            map['updatedAt'] != null
                ? map['updatedAt'] is String
                    ? DateTime.parse(map['updatedAt'])
                    : null
                : null,
        replyToId: map['replyToId'] is int ? map['replyToId'] : null,
        sender:
            map['sender'] is Map<String, dynamic>
                ? map['sender'] as Map<String, dynamic>
                : null,
        mediaAttachments: mediaAttachments,
        replyTo:
            map['replyTo'] is Map<String, dynamic>
                ? map['replyTo'] as Map<String, dynamic>
                : null,
        isFromCurrentUser:
            map['isFromCurrentUser'] is bool ? map['isFromCurrentUser'] : null,
      );
    } catch (e) {
      print('Error creating MessageModel from map: $e');
      print('Problematic data: $map');
      rethrow;
    }
  }

  // Thêm phương thức copy with
  MessageModel copyWith({
    int? id,
    String? content,
    int? senderId,
    int? receiverId,
    int? conversationId,
    bool? isRead,
    bool? isDeleted,
    bool? isEdited,
    bool? isForwarded,
    int? originalMessageId,
    DateTime? deletedAt,
    DateTime? editedAt,
    DateTime? createdAt,
    DateTime? updatedAt,
    int? replyToId,
    Map<String, dynamic>? sender,
    List<MediaAttachment>? mediaAttachments,
    Map<String, dynamic>? replyTo,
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
      isEdited: isEdited ?? this.isEdited,
      isForwarded: isForwarded ?? this.isForwarded,
      originalMessageId: originalMessageId ?? this.originalMessageId,
      deletedAt: deletedAt ?? this.deletedAt,
      editedAt: editedAt ?? this.editedAt,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      replyToId: replyToId ?? this.replyToId,
      sender: sender ?? this.sender,
      mediaAttachments: mediaAttachments ?? this.mediaAttachments,
      replyTo: replyTo ?? this.replyTo,
      isFromCurrentUser: isFromCurrentUser ?? this.isFromCurrentUser,
    );
  }
}
