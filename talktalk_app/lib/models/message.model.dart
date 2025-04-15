import 'package:intl/intl.dart';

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

  factory MessageModel.fromMap(Map<String, dynamic> map, {int? currentUserId}) {
    final senderId = map['senderId'] ?? 0;
    
    DateTime parseDateTime(dynamic date) {
      if (date == null) return DateTime.now();
      if (date is DateTime) return date;
      
      try {
        return DateTime.parse(date);
      } catch (e) {
        return DateTime.now();
      }
    }

    return MessageModel(
      id: map['id'] ?? 0,
      content: map['content'] ?? '',
      senderId: senderId,
      receiverId: map['receiverId'] ?? 0,
      conversationId: map['conversationId'] ?? 0,
      isRead: map['isRead'] ?? false,
      isDeleted: map['isDeleted'] ?? false,
      isEdited: map['isEdited'] ?? false,
      deletedAt: map['deletedAt'] != null ? parseDateTime(map['deletedAt']) : null,
      editedAt: map['editedAt'] != null ? parseDateTime(map['editedAt']) : null,
      createdAt: parseDateTime(map['createdAt']),
      updatedAt: parseDateTime(map['updatedAt']),
      replyToId: map['replyToId'],
      replyTo: map['replyTo'] != null ? MessageModel.fromMap(map['replyTo']) : null,
      likeCount: map['likeCount'] ?? 0,
      mediaAttachments: (map['mediaAttachments'] as List?)
          ?.map((attachment) => MessageAttachmentModel.fromMap(attachment))
          .toList() ?? [],
      sender: map['sender'] != null ? MessageUserModel.fromMap(map['sender']) : null,
      receiver: map['receiver'] != null ? MessageUserModel.fromMap(map['receiver']) : null,
      isMine: currentUserId != null ? senderId == currentUserId : false,
    );
  }

  Map<String, dynamic> toMap() {
    final DateFormat formatter = DateFormat('yyyy-MM-ddTHH:mm:ss');
    return {
      'id': id,
      'content': content,
      'senderId': senderId,
      'receiverId': receiverId,
      'conversationId': conversationId,
      'isRead': isRead,
      'isDeleted': isDeleted,
      'isEdited': isEdited,
      'deletedAt': deletedAt != null ? formatter.format(deletedAt!) : null,
      'editedAt': editedAt != null ? formatter.format(editedAt!) : null,
      'createdAt': formatter.format(createdAt),
      'updatedAt': formatter.format(updatedAt),
      'replyToId': replyToId,
      'likeCount': likeCount,
      'mediaAttachments': mediaAttachments.map((att) => att.toMap()).toList(),
    };
  }
}

class MessageAttachmentModel {
  final int id;
  final String url;
  final String? fileName;
  final String fileType;
  final int? fileSize;
  final String? thumbnailUrl;

  MessageAttachmentModel({
    required this.id,
    required this.url,
    this.fileName,
    required this.fileType,
    this.fileSize,
    this.thumbnailUrl,
  });

  factory MessageAttachmentModel.fromMap(Map<String, dynamic> map) {
    return MessageAttachmentModel(
      id: map['id'] ?? 0,
      url: map['url'] ?? '',
      fileName: map['fileName'],
      fileType: map['fileType'] ?? '',
      fileSize: map['fileSize'],
      thumbnailUrl: map['thumbnailUrl'],
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'url': url,
      'fileName': fileName,
      'fileType': fileType,
      'fileSize': fileSize,
      'thumbnailUrl': thumbnailUrl,
    };
  }

  // Getter cho loại tệp
  bool get isImage => fileType.toLowerCase().startsWith('image/');
  bool get isVideo => fileType.toLowerCase().startsWith('video/');
  bool get isAudio => fileType.toLowerCase().startsWith('audio/');
}

class MessageUserModel {
  final int id;
  final String name;
  final String? avatar;
  final String email;

  MessageUserModel({
    required this.id,
    required this.name,
    this.avatar,
    required this.email,
  });

  factory MessageUserModel.fromMap(Map<String, dynamic> map) {
    return MessageUserModel(
      id: map['id'] ?? 0,
      name: map['name'] ?? 'Unknown',
      avatar: map['avatar'],
      email: map['email'] ?? '',
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'name': name,
      'avatar': avatar,
      'email': email,
    };
  }
}