class MessageModel {
  final int id;
  final String content;
  final int senderId;
  final int receiverId;
  final int conversationId;
  final bool isRead;
  final bool isDeleted;
  final bool isEdited;
  final DateTime? deletedAt;
  final DateTime? editedAt;
  final DateTime createdAt;
  final DateTime updatedAt;
  final int? replyToId;
  final MessageModel? replyTo;
  final int likeCount;
  final List<MessageAttachmentModel> mediaAttachments;
  final MessageUserModel? sender;
  final MessageUserModel? receiver;
  final bool isMine;

  MessageModel({
    required this.id,
    required this.content,
    required this.senderId,
    required this.receiverId,
    required this.conversationId,
    this.isRead = false,
    this.isDeleted = false,
    this.isEdited = false,
    this.deletedAt,
    this.editedAt,
    required this.createdAt,
    required this.updatedAt,
    this.replyToId,
    this.replyTo,
    this.likeCount = 0,
    this.mediaAttachments = const [],
    this.sender,
    this.receiver,
    this.isMine = false,
  });

  factory MessageModel.fromMap(Map<String, dynamic> map) {
    return MessageModel(
      id: map['id'],
      content: map['content'] ?? '',
      senderId: map['senderId'],
      receiverId: map['receiverId'],
      conversationId: map['conversationId'],
      isRead: map['isRead'] ?? false,
      isDeleted: map['isDeleted'] ?? false,
      isEdited: map['isEdited'] ?? false,
      deletedAt:
          map['deletedAt'] != null ? DateTime.parse(map['deletedAt']) : null,
      editedAt:
          map['editedAt'] != null ? DateTime.parse(map['editedAt']) : null,
      createdAt: DateTime.parse(map['createdAt']),
      updatedAt: DateTime.parse(map['updatedAt']),
      replyToId: map['replyToId'],
      replyTo:
          map['replyTo'] != null ? MessageModel.fromMap(map['replyTo']) : null,
      likeCount: map['likeCount'] ?? 0,
      mediaAttachments:
          (map['mediaAttachments'] as List?)
              ?.map((attachment) => MessageAttachmentModel.fromMap(attachment))
              .toList() ??
          [],
      sender:
          map['sender'] != null
              ? MessageUserModel.fromMap(map['sender'])
              : null,
      receiver:
          map['receiver'] != null
              ? MessageUserModel.fromMap(map['receiver'])
              : null,
      isMine: map['senderId'] == map['currentUserId'],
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
      'isEdited': isEdited,
      'deletedAt': deletedAt?.toIso8601String(),
      'editedAt': editedAt?.toIso8601String(),
      'createdAt': createdAt.toIso8601String(),
      'updatedAt': updatedAt.toIso8601String(),
      'replyToId': replyToId,
      'likeCount': likeCount,
    };
  }
}

class MessageAttachmentModel {
  final int id;
  final int messageId;
  final String url;
  final String? thumbnailUrl;
  final String? fileName;
  final String? fileType;
  final int? fileSize;

  MessageAttachmentModel({
    required this.id,
    required this.messageId,
    required this.url,
    this.thumbnailUrl,
    this.fileName,
    this.fileType,
    this.fileSize,
  });

  factory MessageAttachmentModel.fromMap(Map<String, dynamic> map) {
    return MessageAttachmentModel(
      id: map['id'],
      messageId: map['messageId'],
      url: map['url'],
      thumbnailUrl: map['thumbnailUrl'],
      fileName: map['fileName'],
      fileType: map['fileType'],
      fileSize: map['fileSize'],
    );
  }

  bool get isImage => fileType?.startsWith('image/') ?? false;
  bool get isVideo => fileType?.startsWith('video/') ?? false;
  bool get isAudio => fileType?.startsWith('audio/') ?? false;
  bool get isFile => !isImage && !isVideo && !isAudio;
}

class MessageUserModel {
  final int id;
  final String name;
  final String? avatar;
  final String phoneNumber;
  final String email;
  final String? bio;

  MessageUserModel({
    required this.id,
    required this.name,
    this.avatar,
    required this.phoneNumber,
    required this.email,
    this.bio,
  });

  factory MessageUserModel.fromMap(Map<String, dynamic> map) {
    return MessageUserModel(
      id: map['id'],
      name: map['name'] ?? 'Unknown',
      avatar: map['avatar'],
      phoneNumber: map['phoneNumber'] ?? '',
      email: map['email'] ?? '',
      bio: map['bio'],
    );
  }
}
