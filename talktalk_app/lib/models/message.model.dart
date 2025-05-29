import 'package:talktalk_app/models/user.model.dart';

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

  final bool isPinned;
  final UserModel? pinnedBy;
  final DateTime? pinnedAt;

  // Thông tin người gửi, có thể là Map hoặc null

  MessageModel({
    required this.id,
    required this.content,
    required this.senderId,
    this.receiverId,
    required this.conversationId,
    required this.isRead,
    required this.isDeleted,
    this.sender,
    this.isEdited,
    this.isForwarded,
    this.originalMessageId,
    this.deletedAt,
    this.editedAt,
    required this.createdAt,
    this.updatedAt,
    this.replyToId,
    this.mediaAttachments,
    this.replyTo,
    this.isFromCurrentUser,

    this.isPinned = false,
    this.pinnedBy,
    this.pinnedAt,
  });

  // Cập nhật factory method để xử lý tất cả các trường null
  factory MessageModel.fromMap(Map<String, dynamic> map) {
    try {
      // Kiểm tra các trường bắt buộc có giá trị null không
      final content = map['content'] ?? '';
      final senderId = map['senderId'] ?? 0;
      final conversationId = map['conversationId'] ?? 0;

      // Đảm bảo createdAt luôn có giá trị
      DateTime createdAt;
      try {
        createdAt =
            map['createdAt'] != null
                ? DateTime.parse(map['createdAt'])
                : DateTime.now();
      } catch (e) {
        print('Lỗi parse createdAt: $e, sử dụng thời gian hiện tại');
        createdAt = DateTime.now();
      }

      // Thay đổi đoạn xử lý pinnedBy/pinnedByUser
      UserModel? pinnedByUser;
      if (map['pinnedByUser'] != null) {
        try {
          if (map['pinnedByUser'] is Map<String, dynamic>) {
            // In ra dữ liệu để debug
            print('DEBUG - PinnedByUser data: ${map['pinnedByUser']}');

            // Thử parse với một cấu trúc đơn giản hơn
            final userMap = map['pinnedByUser'] as Map<String, dynamic>;
            pinnedByUser = UserModel(
              id: userMap['id'] ?? 0,
              name: userMap['name'] ?? 'Unknown',
              email: userMap['email'] ?? '',
              avatar: userMap['avatar'],
              phoneNumber: userMap['phoneNumber'] ?? '',
              bio: userMap['bio'],
              createdAt: DateTime.now(),
              updatedAt: DateTime.now(),
              isActive: userMap['isActive'] ?? false,
              isVerified: userMap['isVerified'] ?? false,
            );
          } else if (map['pinnedByUser'] is int) {
            // Nếu chỉ là ID số
            pinnedByUser = UserModel(
              id: map['pinnedByUser'],
              name: 'Unknown',
              email: '',
              avatar: "",
              phoneNumber: '',
              bio: null,
              createdAt: DateTime.now(),
              updatedAt: DateTime.now(),
              isActive: false,
              isVerified: false,
            );
          }
        } catch (e) {
          print('Lỗi parse pinnedByUser (catch): $e');
        }
      } else if (map['pinnedBy'] != null) {
        try {
          if (map['pinnedBy'] is Map<String, dynamic>) {
            final userMap = map['pinnedBy'] as Map<String, dynamic>;
            if (userMap['id'] != null && userMap['name'] != null) {
              pinnedByUser = UserModel.fromJson(userMap);
            }
          } else if (map['pinnedBy'] is int) {
            // Nếu chỉ là ID người dùng
            pinnedByUser = UserModel(
              id: map['pinnedBy'],
              name: 'Unknown',
              email: '',
              avatar: "",
              phoneNumber: '',
              bio: null,
              createdAt: DateTime.now(),
              updatedAt: DateTime.now(),
              isActive: false,
              isVerified: false,
            );
          }
        } catch (e) {
          print('Lỗi parse pinnedBy: $e');
          print('pinnedBy data: ${map['pinnedBy']}');
        }
      }

      return MessageModel(
        id: map['id'] ?? 0,
        content: content,
        senderId: senderId,
        receiverId: map['receiverId'],
        conversationId: conversationId,
        isRead: map['isRead'] ?? false,
        isDeleted: map['isDeleted'] ?? false,
        isEdited: map['isEdited'],
        isForwarded: map['isForwarded'],
        originalMessageId: map['originalMessageId'],
        deletedAt:
            map['deletedAt'] != null ? DateTime.parse(map['deletedAt']) : null,
        editedAt:
            map['editedAt'] != null ? DateTime.parse(map['editedAt']) : null,
        createdAt: createdAt,
        updatedAt:
            map['updatedAt'] != null ? DateTime.parse(map['updatedAt']) : null,
        replyToId: map['replyToId'],
        sender: map['sender'],
        mediaAttachments:
            map['mediaAttachments'] != null
                ? (map['mediaAttachments'] as List)
                    .map((item) => MediaAttachment.fromMap(item))
                    .toList()
                : null,
        replyTo: map['replyTo'],
        isFromCurrentUser: map['isFromCurrentUser'],

        // Xử lý thông tin về pin
        isPinned: map['isPinned'] ?? false,
        pinnedAt:
            map['pinnedAt'] != null ? DateTime.parse(map['pinnedAt']) : null,
        pinnedBy: pinnedByUser,
      );
    } catch (e) {
      print('Lỗi parsing message: $e');
      // In thêm thông tin để debug
      print('Map data: ${map.keys.join(", ")}');
      throw e;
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
    bool? isPinned,
    UserModel? pinnedBy,
    DateTime? pinnedAt,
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
      isPinned: isPinned ?? this.isPinned,
      pinnedBy: pinnedBy ?? this.pinnedBy,
      pinnedAt: pinnedAt ?? this.pinnedAt,
    );
  }

  // Thêm phương thức toJson vào model MessageModel
  Map<String, dynamic> toJson() {
    final map = {
      'id': id,
      'content': content,
      'senderId': senderId,
      'conversationId': conversationId,
      'createdAt': createdAt.toIso8601String(),
      'updatedAt': updatedAt?.toIso8601String(),
      'isDeleted': isDeleted,
      'mediaAttachments': mediaAttachments?.map((x) => x.toMap()).toList(),
      'sender': sender,
      // 'replyTo': replyTo?.toMap(),
      'isRead': isRead,
    };

    // Thêm thông tin ghim nếu tin nhắn được ghim
    if (isPinned) {
      map['isPinned'] = true;
      map['pinnedBy'] = pinnedBy?.toJson();
      map['pinnedAt'] = pinnedAt?.toIso8601String();
    }

    return map;
  }
}
