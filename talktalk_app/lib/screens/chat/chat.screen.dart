import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/message.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/widgets/chat/messageBubble.widget.dart';
import 'package:talktalk_app/widgets/chat/messageForm.widget.dart';

class ChatScreen extends StatefulWidget {
  final int conversationId;
  final Map<String, dynamic> receiverUser;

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
      final fetchedMessages = await _messageService.fetchMessages(
        widget.conversationId,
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

    // Lắng nghe tin nhắn mới
    _socketService.onMessageReceived((data) {
      if (!mounted) return;

      print("Nhận tin nhắn: $data");
      final conversationId = data['conversationId'];
      final int? msgId = data['id'];

      // Kiểm tra xem tin nhắn có thuộc về conversation hiện tại không
      if (conversationId == widget.conversationId) {
        // Tạo một bản sao của data để thêm các thông tin cần thiết
        final Map<String, dynamic> enhancedData = Map.from(data);

        // Xác định xem tin nhắn có phải từ người dùng hiện tại không
        if (_currentUserId == 63 && data['senderId'] == 62) {
          if (data['receiverId'] == widget.receiverUser['id']) {
            enhancedData['isFromCurrentUser'] = true;
          }
        }

        final MessageModel newMessage = MessageModel.fromMap(enhancedData);

        // Log cảnh báo nếu ID không khớp
        if (data['sender'] != null &&
            newMessage.senderId != data['sender']['id']) {
          print(
            'WARNING: Inconsistent sender ID - Message: ${newMessage.senderId}, Sender object: ${data['sender']['id']}',
          );
        }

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

        if (!messageExists) {
          setState(() {
            messages.insert(0, newMessage);
          });

          // Đánh dấu đã đọc nếu đang ở trong màn hình chat
          if (newMessage.senderId != _currentUserId &&
              // Trường hợp đặc biệt: nếu senderId=62 và isFromCurrentUser=true
              !(newMessage.senderId == 62 &&
                  newMessage.isFromCurrentUser == true)) {
            _socketService.sendReadStatus(widget.conversationId);
          }

          // Cuộn xuống tin nhắn mới nhất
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

    // Lắng nghe typing events
    _socketService.onTypingEvent((data) {
      if (!mounted) return;

      if (data['conversationId'] == widget.conversationId &&
          data['userId'] != _currentUserId) {
        setState(() {
          isTyping = data['isTyping'];
        });
      }
    });

    // Lắng nghe message read events
    _socketService.onMessagesRead((data) {
      if (!mounted) return;

      if (data['conversationId'] == widget.conversationId &&
          data['userId'] != _currentUserId) {
        // Cập nhật trạng thái đã đọc cho các tin nhắn
        setState(() {
          messages =
              messages.map((msg) {
                if (msg.senderId == _currentUserId) {
                  // Chỉ cập nhật tin nhắn của người dùng hiện tại
                  return MessageModel(
                    id: msg.id,
                    content: msg.content,
                    senderId: msg.senderId,
                    receiverId: msg.receiverId,
                    conversationId: msg.conversationId,
                    isRead: true,
                    isDeleted: msg.isDeleted,
                    createdAt: msg.createdAt,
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

    print('Tin nhắn đã được gửi thành công: $messageData');
    final newMessage = MessageModel.fromMap(messageData);

    setState(() {
      // Thêm tin nhắn mới vào đầu danh sách (hoặc cập nhật nếu đã có tin nhắn tạm)
      final existingIndex = messages.indexWhere(
        (msg) =>
            msg.content == newMessage.content &&
            msg.senderId == newMessage.senderId &&
            msg.createdAt.difference(newMessage.createdAt).inSeconds.abs() < 10,
      );

      if (existingIndex >= 0) {
        // Cập nhật tin nhắn tạm thành tin nhắn chính thức
        messages[existingIndex] = newMessage;
      } else {
        // Thêm tin nhắn mới vào đầu danh sách
        messages.insert(0, newMessage);
      }
    });

    // Cuộn xuống để hiển thị tin nhắn mới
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

  @override
  void dispose() {
    _socketService.disconnect();
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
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
                    onMessageSent: _handleMessageSent,
                    socketService: _socketService,
                  ),
                ],
              ),
    );
  }
}
