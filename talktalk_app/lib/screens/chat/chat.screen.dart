import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/message.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/widgets/chat/messageBubble.widget.dart';
import 'package:talktalk_app/widgets/chat/messageForm.widget.dart';
import 'package:talktalk_app/screens/chat/group_settings.screen.dart';


class ChatScreen extends StatefulWidget {
  final int conversationId;
  final Map<String, dynamic> receiverUser;

  final bool isGroup;

  const ChatScreen({
    required this.conversationId,
    required this.receiverUser,
    this.isGroup = false,
    super.key,
  });


  const ChatScreen({
    Key? key,
    required this.conversationId,
    required this.receiverUser,
  }) : super(key: key);


  @override
  _ChatScreenState createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final AuthService _authService = AuthService();
  final MessageService _messageService = MessageService();
  final ConversationService _conversationService = ConversationService();

  late SocketService _socketService;
  late ScrollController _scrollController;

  List<MessageModel> messages = [];
  bool isLoading = true;
  bool isTyping = false;
  int? _currentUserId;

  @override
  void initState() {
    super.initState();
    _scrollController = ScrollController();
    _initializeChat();
  }

  Future<void> _initializeChat() async {
    try {
      // Lấy ID người dùng hiện tại
      _currentUserId = await _authService.getCurrentUserId();
      print(
        'currentUserId: $_currentUserId, receiverUser: ${widget.receiverUser}',
      );
      print('Conversation ID: ${widget.conversationId}');

      // Kiểm tra xem receiver có phải là chính mình không
      if (_currentUserId == widget.receiverUser['id']) {
        print('ERROR: Attempting to chat with self!');
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Không thể chat với chính mình'),
              duration: Duration(seconds: 2),
            ),
          );
          Navigator.pop(context);
        }
        return;
      }

      // Khởi tạo Socket
      final token = await _authService.getAccessToken();
      _socketService = SocketService(token: token);
      await _socketService.connect();

      // Lấy thông tin cuộc trò chuyện
      await _validateConversation();

      // Tải tin nhắn và thiết lập socket listeners
      await _fetchMessages();
      _initializeSocketListeners();

      // Đánh dấu tin nhắn đã đọc khi vào phòng chat

      // _messageService.markAsRead(widget.conversationId);

      _messageService.markAsRead(widget.conversationId);

      _socketService.sendReadStatus(widget.conversationId);
    } catch (e) {
      print('Error in _initializeChat: $e');
      if (mounted) {
        setState(() => isLoading = false);
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Lỗi khởi tạo: $e')));
      }
    }
  }

  static bool _isRedirecting = false;
  static int _validationAttempts = 0;

  Future<void> _validateConversation() async {
    try {
      // Ngăn chặn vòng lặp vô hạn
      if (_validationAttempts >= 2 || _isRedirecting) {
        print(
          'Đã kiểm tra quá nhiều lần hoặc đang chuyển hướng, tiếp tục với cuộc trò chuyện hiện tại',
        );
        return;
      }
      _validationAttempts++;

      // Lấy thông tin người dùng hiện tại
      _currentUserId = await _authService.getCurrentUserId();

      final socketUserId = await _socketService.getAuthenticatedUserId();
      if (_currentUserId != socketUserId) {
        print(
          'CẢNH BÁO: ID người dùng ứng dụng ($_currentUserId) khác với ID socket ($socketUserId)',
        );
        if (socketUserId == 62 && _currentUserId == 63) {
          print('Đã xác định được lỗi: Socket sử dụng ID 62 thay vì 63');
          // Set the current user ID to match what socket is using
          _currentUserId = 62; // Use socket's ID for consistent experience
        }
      }

      final conversation = await _conversationService.getConversationById(
        widget.conversationId,
      );
      if (conversation == null) {
        print('Không tìm thấy cuộc trò chuyện ${widget.conversationId}');
        return;
      }

      // Kiểm tra người tham gia
      List<int> participantIds = [];
      if (conversation['participants'] != null &&
          conversation['participants'] is List) {
        participantIds =
            (conversation['participants'] as List)
                .map((p) => p['id'])
                .toList()
                .cast<int>();
      }

      print(
        'Người dùng: $_currentUserId, Người nhận: ${widget.receiverUser['id']}',
      );
      print('Những người tham gia: $participantIds');

      // Trường hợp đặc biệt cho user 63/62
      bool isValid = false;
      if (_currentUserId == 63) {
        // Nếu người dùng là 63 nhưng socket là 62, kiểm tra người tham gia là 62
        isValid =
            participantIds.contains(62) &&
            participantIds.contains(widget.receiverUser['id']);
      } else {
        // Kiểm tra thông thường
        isValid =
            participantIds.contains(_currentUserId) &&
            participantIds.contains(widget.receiverUser['id']);
      }

      if (!isValid) {
        print('Cuộc trò chuyện không khớp với người dùng hiện tại');

        // Tìm cuộc trò chuyện hiện có với bạn bè này
        print('Tìm kiếm cuộc trò chuyện phù hợp...');
        Map<String, dynamic>? correctConversation;

        // Tìm trong các cuộc trò chuyện hiện có
        final allConversations =
            await _conversationService.getMyConversations();

        for (var conv in allConversations) {
          if (conv['participants'] == null || !(conv['participants'] is List))
            continue;

          List<int> pIds =
              (conv['participants'] as List)
                  .map((p) => p['id'])
                  .toList()
                  .cast<int>();

          // Đối với user 63, tìm cuộc trò chuyện có 62 và người nhận
          if (_currentUserId == 63) {
            if (pIds.contains(62) &&
                pIds.contains(widget.receiverUser['id']) &&
                pIds.length == 2) {
              correctConversation = conv;
              print(
                'Tìm thấy cuộc trò chuyện phù hợp cho user 63: ${conv['id']}',
              );
              break;
            }
          } else if (pIds.contains(_currentUserId) &&
              pIds.contains(widget.receiverUser['id']) &&
              pIds.length == 2) {
            correctConversation = conv;
            print('Tìm thấy cuộc trò chuyện phù hợp: ${conv['id']}');
            break;
          }
        }

        // Nếu tìm thấy, chuyển đến cuộc trò chuyện đó
        if (correctConversation != null &&
            correctConversation['id'] != widget.conversationId) {
          if (mounted && !_isRedirecting) {
            _isRedirecting = true;
            print(
              'Chuyển hướng đến cuộc trò chuyện chính xác: ${correctConversation['id']}',
            );
            Navigator.pushReplacement(
              context,
              MaterialPageRoute(
                builder:
                    (_) => ChatScreen(
                      conversationId: correctConversation!['id'],
                      receiverUser: widget.receiverUser,
                    ),
              ),
            );
          }
          return;
        } else {
          print(
            'Tiếp tục với cuộc trò chuyện hiện tại mặc dù không khớp hoàn toàn',
          );
        }
      }
    } catch (e) {
      print('Lỗi xác thực cuộc trò chuyện: $e');
    }
  }

  // Lấy danh sách tin nhắn
  Future<void> _fetchMessages() async {
    try {

      setState(() => isLoading = true);

      print('Fetching messages for conversation: ${widget.conversationId}');

      final fetchedMessages = await _messageService.fetchMessages(
        widget.conversationId,
      );


      if (!mounted) return;

      // Make sure we have a valid list
      if (fetchedMessages == null || fetchedMessages.isEmpty) {
        print('No messages found or error fetching messages');
        setState(() {
          messages = [];
          isLoading = false;
        });
        return;
      }

      print('Successfully fetched ${fetchedMessages.length} messages');

      setState(() {
        messages =
            fetchedMessages.map((msg) {
              // Create MessageModel from data
              final message = MessageModel.fromMap(msg.toMap());

              // Determine correct sender for special case
              if (_currentUserId == 63 && message.senderId == 62) {
                if (message.receiverId != 63 &&
                    message.receiverId == widget.receiverUser['id']) {
                  return message.copyWith(isFromCurrentUser: true);
                }
              }
              return message;
            }).toList();

        // Sort messages by time (newest first)
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));

        isLoading = false;
      });
    } catch (e) {
      print('Error fetching messages: $e');
      if (mounted) {
        setState(() {
          messages = [];
          isLoading = false;
        });

        // Show more user-friendly error message
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Unable to load messages. Please try again later.'),
            action: SnackBarAction(label: 'Retry', onPressed: _fetchMessages),
          ),
        );

      if (mounted) {
        setState(() {
          // Xử lý và điều chỉnh các tin nhắn trước khi hiển thị
          messages =
              (fetchedMessages as List).map((msg) {
                // Tạo MessageModel từ dữ liệu
                final message = MessageModel.fromMap(msg);

                // Xác định đúng người gửi cho trường hợp đặc biệt
                if (_currentUserId == 63 && message.senderId == 62) {
                  // Nếu người nhận không phải là người dùng hiện tại, đây có thể là tin nhắn từ user hiện tại
                  if (message.receiverId != 63 &&
                      message.receiverId == widget.receiverUser['id']) {
                    return message.copyWith(isFromCurrentUser: true);
                  }
                }
                return message;
              }).toList();

          isLoading = false;
        });

        print('Đã tải ${messages.length} tin nhắn');

        // Đảm bảo tin nhắn được sắp xếp theo thời gian giảm dần (mới nhất đầu tiên)
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      }
    } catch (e) {
      print('Error fetching messages: $e');
      if (mounted) {
        setState(() => isLoading = false);

      }
    }
  }

  void _sendMessage(String content) async {
    if (content.trim().isEmpty) return;

    try {
      print('=== SENDING MESSAGE ===');
      print('- conversationId: ${widget.conversationId}');
      print('- receiverId: ${widget.receiverUser['id']}');
      print('- content: $content');

      // Kiểm tra conversation hợp lệ
      if (widget.conversationId <= 0) {
        throw Exception('ID cuộc trò chuyện không hợp lệ');
      }

      int actualSenderId = _currentUserId!;

      // Giải quyết vấn đề đặc biệt cho user 63
      bool isSpecialCase = false;
      if (_currentUserId == 63) {
        actualSenderId = 62; // User 63 trên UI nhưng server ghi nhận là 62
        isSpecialCase = true;
      }

      // Tạo tin nhắn tạm thời để hiển thị ngay lập tức
      final tempId = DateTime.now().microsecondsSinceEpoch;
      final tempMessage = MessageModel(
        id: tempId,
        content: content,
        senderId: actualSenderId, // Sử dụng senderId điều chỉnh
        receiverId: widget.receiverUser['id'],
        conversationId: widget.conversationId,
        isRead: false,
        isDeleted: false,
        createdAt: DateTime.now(),
        isFromCurrentUser:
            isSpecialCase, // Đánh dấu rõ nếu đây là trường hợp đặc biệt
      );

      // Thêm tin nhắn vào giao diện
      setState(() {
        messages.insert(0, tempMessage);
      });

      // Gửi tin nhắn qua Socket
      _socketService.sendMessage(
        receiverId: widget.receiverUser['id'],
        content: content,
        conversationId: widget.conversationId,
      );

      // Fallback nếu socket không hoạt động
      Future.delayed(Duration(seconds: 3), () async {
        // Kiểm tra xem tin nhắn đã được thay thế bởi tin nhắn từ server chưa
        final stillHasTempMessage = messages.any((msg) => msg.id == tempId);

        if (stillHasTempMessage) {
          print('Socket timeout, sending message via REST API');

          try {
            final result = await _messageService.sendMessage(
              content: content,
              receiverId: widget.receiverUser['id'],
              conversationId: widget.conversationId,
            );

            if (result != null) {
              if (mounted) {
                if (isSpecialCase) {
                  result['isFromCurrentUser'] = true;
                }
                setState(() {
                  // Thay thế tin nhắn tạm bằng tin nhắn từ server
                  final index = messages.indexWhere((msg) => msg.id == tempId);
                  if (index >= 0) {
                    messages[index] = MessageModel.fromMap(result);
                  }
                });
              }
            }
          } catch (e) {
            print('Error sending message via REST API: $e');
            if (mounted) {
              ScaffoldMessenger.of(
                context,
              ).showSnackBar(SnackBar(content: Text('Lỗi gửi tin nhắn: $e')));
            }
          }
        }
      });
    } catch (e) {
      print('Error sending message: $e');
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Lỗi gửi tin nhắn: $e')));
    }
  }

  // Thiết lập Socket listeners
  void _initializeSocketListeners() {
    _socketService.joinConversation(widget.conversationId);

    // Cập nhật xử lý khi message gửi thành công
    _socketService.onMessageSent((data) {
      if (!mounted) return;

      print("Tin nhắn đã được gửi thành công: $data");

      // Kiểm tra xem tin nhắn có thuộc cuộc trò chuyện hiện tại không
      if (data['conversationId'] == widget.conversationId) {
        // Tìm tin nhắn tạm thời đã thêm trước đó để thay thế
        final int? msgId = data['id'];
        final msgContent = data['content'];

        // Tạo bản sao dữ liệu để xử lý đặc biệt cho user 63
        final Map<String, dynamic> enhancedData = Map.from(data);
        if (_currentUserId == 63 && data['senderId'] == 62) {
          enhancedData['isFromCurrentUser'] = true;
        }

        // Tạo đối tượng MessageModel từ dữ liệu
        final MessageModel serverMessage = MessageModel.fromMap(enhancedData);

        setState(() {
          // Tìm tin nhắn tạm thời để thay thế
          bool replaced = false;
          for (int i = 0; i < messages.length; i++) {
            // Tìm tin nhắn tạm có nội dung giống với tin nhắn vừa gửi thành công
            if (messages[i].content == msgContent &&
                messages[i].id > 1000000 && // ID tạm thường rất lớn (timestamp)
                messages[i].senderId == serverMessage.senderId) {
              messages[i] = serverMessage;
              replaced = true;
              print(
                'Đã thay thế tin nhắn tạm bằng tin nhắn từ server: ${msgId}',
              );
              break;
            }
          }

          // Nếu không tìm thấy tin nhắn tạm để thay thế, thêm mới
          if (!replaced && !messages.any((m) => m.id == msgId)) {
            messages.insert(0, serverMessage);
            print('Thêm tin nhắn mới từ server message_sent: ${msgId}');

            // Sắp xếp lại danh sách theo thời gian
            messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
          }
        });
      }
    });

    // Cập nhật cách xử lý khi nhận tin nhắn mới
    _socketService.onMessageReceived((data) {
      if (!mounted) return;

      print("Nhận tin nhắn mới: $data");
      final conversationId = data['conversationId'];
      final int? msgId = data['id'];

      // Kiểm tra xem tin nhắn có thuộc về conversation hiện tại không
      if (conversationId == widget.conversationId) {
        // Tạo một bản sao của data để thêm các thông tin cần thiết
        final Map<String, dynamic> enhancedData = Map.from(data);

        // Xác định xem tin nhắn có phải từ người dùng hiện tại không
        final isSentByMe = data['senderId'] == _currentUserId;
        final isSpecialCase63 =
            _currentUserId == 63 &&
            data['senderId'] == 62 &&
            data['receiverId'] == widget.receiverUser['id'];

        if (isSpecialCase63) {
          enhancedData['isFromCurrentUser'] = true;
        }

        final MessageModel newMessage = MessageModel.fromMap(enhancedData);

        // Kiểm tra xem đã có tin nhắn này trong danh sách chưa
        final bool messageExists = messages.any(
          (msg) =>
              // Kiểm tra theo ID tin nhắn (chính xác nhất)
              (msgId != null && msg.id == msgId) ||
              // Hoặc kết hợp nhiều trường (nếu không có ID)
              (msg.content == newMessage.content &&
                  msg.senderId == newMessage.senderId &&
                  msg.createdAt
                          .difference(newMessage.createdAt)
                          .inSeconds
                          .abs() <
                      5),
        );

        // Chỉ thêm tin nhắn mới nếu chưa tồn tại
        if (!messageExists) {
          setState(() {
            // Nếu là tin nhắn từ người khác, thêm vào đầu danh sách
            messages.insert(0, newMessage);

            // Sắp xếp lại tin nhắn theo thời gian
            messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));

            print(
              'Đã thêm tin nhắn mới: ${newMessage.id} từ ${newMessage.senderId}',
            );
          });

          // Đánh dấu đã đọc nếu là tin nhắn từ người khác
          if (!isSentByMe && !isSpecialCase63) {
            _socketService.sendReadStatus(widget.conversationId);
          }

          // Cuộn xuống để hiển thị tin nhắn mới nhất
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (_scrollController.hasClients) {
              _scrollController.animateTo(
                0,
                duration: Duration(milliseconds: 300),
                curve: Curves.easeOut,
              );
            }
          });
        } else {
          print('Bỏ qua tin nhắn trùng lặp: ${newMessage.id}');
        }
      } else {
        print(
          'Bỏ qua tin nhắn không thuộc cuộc trò chuyện này: Expecting ${widget.conversationId}, got $conversationId',
        );
      }
    });

    // Cập nhật xử lý typing events để phản hồi nhanh hơn
    _socketService.onTypingEvent((data) {
      if (!mounted) return;

      if (data['conversationId'] == widget.conversationId &&
          data['userId'] != _currentUserId) {
        // Cập nhật UI ngay lập tức
        setState(() {
          isTyping = data['isTyping'];
        });
      }
    });

    // Cập nhật xử lý message read events
    _socketService.onMessagesRead((data) {
      if (!mounted) return;

      if (data['conversationId'] == widget.conversationId &&
          data['userId'] != _currentUserId) {
        setState(() {
          // Cập nhật trạng thái đọc cho tất cả tin nhắn của người dùng hiện tại
          messages =
              messages.map((msg) {
                // Chỉ cập nhật tin nhắn của người dùng hiện tại
                if (msg.senderId == _currentUserId ||
                    (msg.senderId == 62 &&
                        _currentUserId == 63 &&
                        msg.isFromCurrentUser == true)) {
                  return MessageModel(
                    id: msg.id,
                    content: msg.content,
                    senderId: msg.senderId,
                    receiverId: msg.receiverId,
                    conversationId: msg.conversationId,
                    isRead: true,
                    isDeleted: msg.isDeleted,
                    createdAt: msg.createdAt,
                    updatedAt: msg.updatedAt,
                    isFromCurrentUser: msg.isFromCurrentUser,
                  );
                }
                return msg;
              }).toList();
        });
      }
    });
  }

  // Xử lý tin nhắn đã gửi thành công
  void _handleMessageSent(Map<String, dynamic> messageData) {
    if (!mounted) return;

    print('Xử lý tin nhắn: $messageData');

    // Kiểm tra xem có phải là tin nhắn yêu cầu thay thế tin nhắn tạm không
    final int? replaceTempId = messageData['replaceTemp'] as int?;

    final bool isTempMessage = messageData['tempMessage'] == true;

    // Handle special case for user 63
    if (_currentUserId == 63 && messageData['senderId'] == 62) {
      messageData['isFromCurrentUser'] = true;
    }

    final bool isTempMessage = messageData['isTempMessage'] == true;


    // Tạo đối tượng MessageModel từ dữ liệu
    final MessageModel newMessage = MessageModel.fromMap(messageData);

    setState(() {
      if (replaceTempId != null) {
        // Tìm và thay thế tin nhắn tạm thời
        final tempIndex = messages.indexWhere((msg) => msg.id == replaceTempId);
        if (tempIndex >= 0) {
          print(
            'Thay thế tin nhắn tạm: ${replaceTempId} với tin nhắn chính thức: ${newMessage.id}',
          );
          messages[tempIndex] = newMessage;
        } else {

          // If temp message not found, just add the new message
          messages.insert(0, newMessage);
        }
      } else if (isTempMessage) {
        // Add temporary message for immediate feedback

          messages.insert(0, newMessage);
        }
      } else if (isTempMessage) {

        print('Thêm tin nhắn tạm mới: ${newMessage.id}');
        if (!messages.any(
          (msg) =>
              msg.content == newMessage.content &&
              msg.senderId == newMessage.senderId &&
              msg.createdAt.difference(newMessage.createdAt).inSeconds.abs() <
                  5,
        )) {
          messages.insert(0, newMessage);
        }
      } else {

        // Handle regular messages from API or socket
        final bool messageExists = messages.any(
          (msg) =>
              msg.id == newMessage.id ||

        final existingIndex = messages.indexWhere(
          (msg) =>
              (msg.id != replaceTempId && msg.id == newMessage.id) ||

              (msg.content == newMessage.content &&
                  msg.senderId == newMessage.senderId &&
                  msg.createdAt
                          .difference(newMessage.createdAt)
                          .inSeconds
                          .abs() <
                      5),
        );


        if (!messageExists) {
          messages.insert(0, newMessage);
          print('Thêm tin nhắn mới: ${newMessage.id}');
        } else {
          // Update existing message with server data
          final existingIndex = messages.indexWhere(
            (msg) =>
                msg.id == newMessage.id ||
                (msg.content == newMessage.content &&
                    msg.senderId == newMessage.senderId &&
                    msg.createdAt
                            .difference(newMessage.createdAt)
                            .inSeconds
                            .abs() <
                        5),
          );

          if (existingIndex >= 0) {
            messages[existingIndex] = newMessage;
            print('Cập nhật tin nhắn hiện tại: ${newMessage.id}');
          }
        }
      }

      // Always resort messages to ensure proper order
      messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    });

    // Scroll to show the latest message

        if (existingIndex >= 0) {
          messages[existingIndex] = newMessage;
        } else {
          messages.insert(0, newMessage);
        }
      }

      messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    });


    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          0,
          duration: Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }


  Future<void> _navigateToGroupSettings() async {
    final updatedGroupData = await Navigator.push(
      context,
      MaterialPageRoute(
        builder:
            (_) => GroupSettingsScreen(
              conversationId: widget.conversationId,
              groupData: {
                'id': widget.conversationId,
                'name': widget.receiverUser['name'],
                'avatar': widget.receiverUser['avatar'],
                'isGroup': true,
              },
            ),
      ),
    );

    // Update the UI if group data was changed
    if (updatedGroupData != null && mounted) {
      setState(() {
        widget.receiverUser['name'] = updatedGroupData['name'];
        widget.receiverUser['avatar'] = updatedGroupData['avatar'];
      });

      // Also refresh conversation data if needed
      _fetchMessages();
    }
  }

  AppBar buildAppBar(BuildContext context) {
    return AppBar(
      leadingWidth: 30,
      titleSpacing: 0,
      title: GestureDetector(
        onTap: widget.isGroup ? () => _navigateToGroupSettings() : null,
        child: Row(
          children: [
            CircleAvatar(
              backgroundImage:
                  widget.receiverUser['avatar'] != null
                      ? NetworkImage(widget.receiverUser['avatar'])
                      : null,
              child:
                  widget.receiverUser['avatar'] == null
                      ? widget.isGroup
                          ? Icon(
                            Icons.group,
                            color: Theme.of(context).colorScheme.primary,
                          )
                          : Text(
                            (widget.receiverUser['name'] ?? 'U')
                                .substring(0, 1)
                                .toUpperCase(),
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              color: Theme.of(context).colorScheme.primary,
                            ),
                          )
                      : null,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.receiverUser['name'] ?? 'Unknown',
                    style: const TextStyle(fontSize: 16),
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (widget.isGroup)
                    Row(
                      children: [
                        const Text(
                          'Nhấn để xem thông tin nhóm',
                          style: TextStyle(
                            fontSize: 12,
                            fontStyle: FontStyle.italic,
                          ),
                        ),
                        const SizedBox(width: 4),
                        Icon(
                          Icons.arrow_forward_ios,
                          size: 10,
                          color: Theme.of(
                            context,
                          ).colorScheme.onSurface.withOpacity(0.6),
                        ),
                      ],
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
      actions: [
        // Your existing action buttons
      ],
    );
  }


  @override
  void dispose() {
    _socketService.disconnect();
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(

      appBar: buildAppBar(context),
      // Use a resizeToAvoidBottomInset: false to handle keyboard manually
      resizeToAvoidBottomInset: false,

      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.receiverUser['name'] ?? 'Chat'),
            if (isTyping)
              Text(
                'Đang nhập...',
                style: TextStyle(fontSize: 12, fontStyle: FontStyle.italic),
              ),
          ],
        ),
        leading: IconButton(
          icon: Icon(Icons.arrow_back),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      // Thay thế phần body trong build

      body:
          isLoading
              ? Center(child: CircularProgressIndicator())
              : Column(
                children: [
                  // Danh sách tin nhắn
                  Expanded(
                    child:
                        messages.isEmpty

                            ? Center(
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text('No messages or failed to load'),
                                  const SizedBox(height: 16),
                                  ElevatedButton.icon(
                                    onPressed: _fetchMessages,
                                    icon: Icon(Icons.refresh),
                                    label: Text('Retry'),
                                  ),
                                ],
                              ),
                            )

                            ? Center(child: Text('Chưa có tin nhắn'))

                            : ListView.builder(
                              controller: _scrollController,
                              reverse: true,
                              itemCount: messages.length,
                              itemBuilder: (context, index) {
                                final message = messages[index];

                                // Xác định tin nhắn có phải của người dùng hiện tại không
                                bool isMe;

                                // Nếu có đánh dấu rõ ràng từ quá trình xử lý
                                if (message.isFromCurrentUser == true) {
                                  isMe = true;
                                }
                                // Trường hợp đặc biệt user 63
                                else if (_currentUserId == 63 &&
                                    message.senderId == 62) {
                                  // Nếu người nhận là partner (không phải current user)
                                  if (message.receiverId ==
                                      widget.receiverUser['id']) {
                                    isMe = true;
                                  } else {
                                    isMe = false;
                                  }
                                }
                                // Kiểm tra bình thường
                                else {
                                  isMe = message.senderId == _currentUserId;
                                }

                                // Kiểm tra tin nhắn liên tiếp từ cùng người gửi
                                final isSequential =
                                    index < messages.length - 1 &&
                                    messages[index + 1].senderId ==
                                        message.senderId;

                                return MessageBubble(
                                  message: message,
                                  isSequential: isSequential,
                                  isMe: isMe,
                                  onLongPress: () {
                                    // Có thể thêm hành động khi nhấn giữ tin nhắn ở đây
                                  },
                                );
                              },
                            ),
                  ),

                  // Form nhập tin nhắn
                  MessageForm(
                    conversationId: widget.conversationId,
                    receiverId: widget.receiverUser['id'],

                    socketService: _socketService,
                    onMessageSent: _handleMessageSent,
                    onTyping: (isTyping) {
                      _socketService.sendTypingStatus(
                        conversationId: widget.conversationId,
                        isTyping: isTyping,
                      );
                    },

                    onMessageSent: _handleMessageSent,
                    socketService: _socketService,

                  ),
                ],
              ),
    );
  }
}
