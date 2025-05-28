import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:talktalk_app/models/user.model.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/message.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/services/user.service.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/widgets/chat/messageBubble.widget.dart';
import 'package:talktalk_app/widgets/chat/messageForm.widget.dart';
import 'package:talktalk_app/screens/chat/group_settings.screen.dart';
import 'dart:io';
import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as path;
import 'package:flutter/services.dart';
import 'package:talktalk_app/widgets/chat/messageOptionsDialog.widget.dart';
import 'package:talktalk_app/widgets/chat/forwardMessageDialog.widget.dart';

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

  @override
  _ChatScreenState createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final AuthService _authService = AuthService();
  final UserService _userService = UserService();
  final MessageService _messageService = MessageService();
  final ConversationService _conversationService = ConversationService();

  // Thay vì 'late', sử dụng nullable để tránh LateInitializationError
  SocketService? _socketService;
  late ScrollController _scrollController;

  List<MessageModel> messages = [];
  bool isLoading = true;
  bool isTyping = false;
  int? _currentUserId;
  UserModel? _currentUserInfo; // Thay đổi kiểu dữ liệu thành UserModel

  // Thêm một biến để theo dõi các tin nhắn đã được gửi
  Set<String> _processedMessageKeys = {};

  // Thêm biến kiểm soát việc cuộn
  bool _isAtBottom = true;

  // Thêm thuộc tính để theo dõi trạng thái kết nối
  bool _isSocketConnected = false;

  @override
  void initState() {
    super.initState();
    _scrollController = ScrollController();
    _scrollController.addListener(_handleScroll);
    
    // Thêm timer để kiểm tra trạng thái kết nối và cập nhật UI
    Timer.periodic(Duration(seconds: 5), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      
      if (_socketService != null) {
        final isConnected = _socketService!.isConnected;
        if (_isSocketConnected != isConnected) {
          setState(() => _isSocketConnected = isConnected);
        }
      }
    });
    
    _initializeChat();
  }

  void _handleScroll() {
    if (_scrollController.hasClients) {
      if (_scrollController.position.pixels == _scrollController.position.minScrollExtent) {
        _isAtBottom = true;
      } else {
        _isAtBottom = false;
      }
    }
  }

  Future<void> _initializeChat() async {
    try {
      // Lấy ID người dùng hiện tại
      _currentUserId = await _authService.getCurrentUserId();
      _currentUserInfo = await _userService.getMyProfile();
      print('currentUserId: $_currentUserId, receiverUser: ${widget.receiverUser}');
      print('Conversation ID: ${widget.conversationId}');

      // Check if user is trying to chat with self
      if (_currentUserId == widget.receiverUser['id']) {
        print('ERROR: Attempting to chat with self!');
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Không thể chat với chính mình'), duration: Duration(seconds: 2)),
          );
          Navigator.pop(context);
        }
        return;
      }

      // Initialize Socket
      setState(() => isLoading = true);
      
      final token = await _authService.getAccessToken();
      print('Khởi tạo SocketService với token');
      _socketService = SocketService(token: token);
      
      // Connect socket
      bool connected = await _socketService!.connect();
      if (!connected) {
        print('Không thể kết nối socket, vẫn tiếp tục với API...');
      } else {
        print('Socket kết nối thành công');
        
        // Authenticate and join chat room
        _socketService!.socket.emit('authenticate', {'token': token});
        _socketService!.joinConversation(widget.conversationId);
        
        // Send additional event to let server know you've entered the chat
        _socketService!.socket.emit('chat:enter', {
          'conversationId': widget.conversationId,
          'userId': _currentUserId
        });
      }

      // Get conversation info
      await _validateConversation();

      // Load messages and set up socket listeners
      await _fetchMessages();
      _initializeSocketListeners();

      // Mark messages as read when entering chat
      _socketService?.sendReadStatus(widget.conversationId);

      if (mounted) {
        setState(() => isLoading = false);
      }
      
      // Add a periodic timer to check socket connection
      Timer.periodic(Duration(seconds: 45), (timer) {
        if (!mounted) {
          timer.cancel();
          return;
        }
        
        if (_socketService != null && !_socketService!.isConnected) {
          print('Detected socket disconnection, reconnecting...');
          _socketService!.connect().then((success) {
            if (success) {
              print('Socket reconnected successfully');
              _socketService!.joinConversation(widget.conversationId);
            } else {
              print('Failed to reconnect socket');
            }
          });
        }
      });
    } catch (e) {
      print('Error in _initializeChat: $e');
      if (mounted) {
        setState(() => isLoading = false);
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Initialization error: $e')));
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

      // Kiểm tra xem _socketService đã được khởi tạo chưa
      if (_socketService == null) {
        print(
          'Socket service chưa được khởi tạo, bỏ qua xác thực cuộc trò chuyện',
        );
        return;
      }

      // Lấy thông tin người dùng hiện tại
      _currentUserId = await _authService.getCurrentUserId();

      final socketUserId = await _socketService!.getAuthenticatedUserId();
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

      // Thêm dòng debug này để xem giá trị conversationId
      print('Fetching messages for conversation: ${widget.conversationId}');

      // Kiểm tra conversationId có hợp lệ không
      if (widget.conversationId <= 0) {
        throw Exception(
          'ID cuộc trò chuyện không hợp lệ: ${widget.conversationId}',
        );
      }

      // Thêm xử lý token nếu cần
      final token = await _authService.getAccessToken();
      print('Using token: $token');

      // Sửa đổi: Kiểm tra kiểu dữ liệu được trả về
      final fetchedMessages = await _messageService.fetchMessages(
        widget.conversationId,
      );

      print('Fetched messages response type: ${fetchedMessages?.runtimeType}');
      print('Fetched messages response: ${fetchedMessages?.length} messages');

      // Kiểm tra fetchedMessages có null không
      if (fetchedMessages == null) {
        throw Exception('Không nhận được dữ liệu tin nhắn từ server');
      }

      if (!mounted) return;

      setState(() {
        // Xử lý và điều chỉnh các tin nhắn trước khi hiển thị
        messages =
            fetchedMessages.map((msg) {
              // Trường hợp msg đã là MessageModel
              if (msg is MessageModel) {
                final message = msg;
                // Xác định đúng người gửi cho trường hợp đặc biệt
                if (_currentUserId == 63 && message.senderId == 62) {
                  // Nếu người nhận không phải là người dùng hiện tại
                  if (message.receiverId != 63 &&
                      message.receiverId == widget.receiverUser['id']) {
                    return message.copyWith(isFromCurrentUser: true);
                  }
                }
                return message;
              }
              // Trường hợp msg là Map<String, dynamic>
              else {
                final message = MessageModel.fromMap(
                  msg as Map<String, dynamic>,
                );
                // Xác định đúng người gửi cho trường hợp đặc biệt
                if (_currentUserId == 63 && message.senderId == 62) {
                  // Nếu người nhận không phải là người dùng hiện tại
                  if (message.receiverId != 63 &&
                      message.receiverId == widget.receiverUser['id']) {
                    return message.copyWith(isFromCurrentUser: true);
                  }
                }
                return message;
              }
            }).toList();

        // Đảm bảo tin nhắn được sắp xếp theo thời gian giảm dần (mới nhất đầu tiên)
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));

        isLoading = false;
      });

      print('Đã tải ${messages.length} tin nhắn');
    } catch (e) {
      print('Error fetching messages: $e');
      if (mounted) {
        setState(() {
          messages = [];
          isLoading = false;
        });

        // Hiển thị thông báo lỗi chi tiết hơn
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Không thể tải tin nhắn: $e'),
            action: SnackBarAction(label: 'Thử lại', onPressed: _fetchMessages),
            duration: Duration(seconds: 5),
          ),
        );
      }
    }
  }

  // Cập nhật phương thức _sendMessage
  void _sendMessage(String content) async {
    if (content.trim().isEmpty) return;

    try {
      print('=== SENDING MESSAGE ===');
      print('- content: $content');
      print('- to: ${widget.receiverUser['id']}');
      print('- in conversation: ${widget.conversationId}');
      
      // Tạo haptic feedback nhẹ khi gửi tin nhắn
      HapticFeedback.lightImpact();

      // Tạo một key duy nhất cho tin nhắn này
      final String messageKey = "${_currentUserId}-$content-${DateTime.now().millisecondsSinceEpoch}";
      _processedMessageKeys.add(messageKey);

      // Tạo tin nhắn tạm
      final tempId = DateTime.now().microsecondsSinceEpoch;
      final tempMessage = MessageModel(
        id: tempId,
        content: content,
        senderId: _currentUserId == 63 ? 62 : _currentUserId!, // Xử lý case đặc biệt
        receiverId: widget.receiverUser['id'],
        conversationId: widget.conversationId,
        isRead: false,
        isDeleted: false,
        createdAt: DateTime.now(),
        isFromCurrentUser: true, // Luôn true vì người dùng hiện tại gửi
      );

      setState(() {
        messages.insert(0, tempMessage);
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      });
      
      // Cuộn xuống để hiển thị tin nhắn mới
      _scrollToBottom();

      // Gửi qua API để lưu vào cơ sở dữ liệu
      final sentMessage = await _messageService.sendMessage(
        receiverId: widget.receiverUser['id'],
        content: content,
        conversationId: widget.conversationId,
      );
      
      if (sentMessage != null) {
        print('Đã gửi thành công qua API, ID: ${sentMessage['id']}');
        
        // Cập nhật tin nhắn tạm với ID thực từ server
        final index = messages.indexWhere((msg) => msg.id == tempId);
        if (index >= 0) {
          final Map<String, dynamic> enhancedData = Map.from(sentMessage);
          enhancedData['isFromCurrentUser'] = true;
          setState(() {
            messages[index] = MessageModel.fromMap(enhancedData);
          });
        }
      }

      // Gửi tin nhắn qua socket để đảm bảo realtime
      if (_socketService != null) {
        // Thử kết nối lại nếu socket đã ngắt
        if (!_socketService!.isConnected) {
          await _socketService!.connect();
        }
        
        // Gửi tin nhắn
        await _socketService!.sendMessage(
          receiverId: widget.receiverUser['id'],
          content: content,
          conversationId: widget.conversationId,
        );
        
        // Phát thêm sự kiện toàn cục để đảm bảo tất cả các máy khách nhận được
        _socketService!.emitEvent('global:message:new', {
          'conversationId': widget.conversationId,
          'content': content, 
          'senderId': _currentUserId == 63 ? 62 : _currentUserId,
          'receiverId': widget.receiverUser['id'],
          'createdAt': DateTime.now().toIso8601String()
        });
      } else {
        // Nếu socket chưa được khởi tạo, khởi tạo lại
        print('Socket chưa được khởi tạo, khởi tạo lại...');
        final token = await _authService.getAccessToken();
        _socketService = SocketService(token: token);
        await _socketService!.connect();
        _initializeSocketListeners();
        
        // Thử gửi lại tin nhắn
        await _socketService!.sendMessage(
          receiverId: widget.receiverUser['id'],
          content: content,
          conversationId: widget.conversationId,
        );
      }

      // Gửi xong xóa key này sau 10 giây để tránh trường hợp gửi lại
      Future.delayed(Duration(seconds: 10), () {
        _processedMessageKeys.remove(messageKey);
      });
    } catch (e) {
      print('Error sending message: $e');
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Lỗi gửi tin nhắn: $e'), 
          action: SnackBarAction(
            label: 'Thử lại',
            onPressed: () => _sendMessage(content),
          ),
        )
      );
    }
  }

  // Thêm phương thức xử lý gửi tin nhắn có file đính kèm
  void _sendMessageWithAttachments(String content, List<File> files) async {
    if (content.trim().isEmpty && files.isEmpty) return;

    try {
      print('=== SENDING MESSAGE WITH ATTACHMENTS ===');
      print('- conversationId: ${widget.conversationId}');
      print('- receiverId: ${widget.receiverUser['id']}');
      print('- content: $content');
      print('- files count: ${files.length}');

      // Tạo một key duy nhất cho tin nhắn này
      final String messageKey =
          "${_currentUserId}-$content-${DateTime.now().millisecondsSinceEpoch}";
      _processedMessageKeys.add(messageKey);

      // Tạo tin nhắn tạm thời để hiển thị ngay
      final tempId = DateTime.now().microsecondsSinceEpoch;
      final tempMessage = MessageModel(
        id: tempId,
        content: content,
        senderId: _currentUserId ?? 0,
        receiverId: widget.receiverUser['id'],
        conversationId: widget.conversationId,
        isRead: false,
        isDeleted: false,
        createdAt: DateTime.now(),
        isFromCurrentUser: true,
        // Chưa có URL thực cho attachments nên tạm thời để trống
      );

      // Hiển thị tin nhắn tạm thời
      setState(() {
        messages.insert(0, tempMessage);
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      });

      // Upload các file trước
      final uploadedAttachments = await _messageService.uploadAttachments(
        files,
      );

      // Gửi tin nhắn với các file đã upload
      final sentMessage = await _messageService.sendMessageWithAttachments(
        receiverId: widget.receiverUser['id'],
        content: content,
        conversationId: widget.conversationId,
        mediaAttachments: uploadedAttachments,
      );

      // Nếu gửi thành công, cập nhật tin nhắn tạm thời thành tin nhắn thực
      if (sentMessage != null && mounted) {
        setState(() {
          // Tìm và thay thế tin nhắn tạm thời
          final index = messages.indexWhere((msg) => msg.id == tempId);
          if (index >= 0) {
            final newMessage = MessageModel.fromMap(sentMessage);
            messages[index] = newMessage;
          }
        });
      }
    } catch (e) {
      print('Error sending message with attachments: $e');

      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Lỗi gửi tin nhắn: $e')));
      }
    }
  }

  // Cập nhật MessageForm để xử lý file đính kèm
  void _handleMessageFromForm(Map<String, dynamic> messageData) {
    final content = messageData['content'] as String;
    final List<File>? files = messageData['files'] as List<File>?;

    if (files != null && files.isNotEmpty) {
      _sendMessageWithAttachments(content, files);
    } else {
      _sendMessage(content);
    }
  }

  // Sửa phương thức xử lý tin nhắn từ socket
  void _initializeSocketListeners() {
    // Kiểm tra _socketService null
    if (_socketService == null) {
      print('Socket service chưa được khởi tạo, bỏ qua thiết lập listeners');
      return;
    }

    // Thêm ping định kỳ để giữ kết nối
    Timer.periodic(Duration(seconds: 20), (_) {
      if (_socketService != null) {
        _socketService!.keepAlive();
      }
    });

    _socketService!.joinConversation(widget.conversationId);

    // *** QUAN TRỌNG: Xóa bỏ các event listeners trước đó để tránh lặp lại ***
    _socketService!.socket.off('message:sent');
    _socketService!.socket.off('message:received');
    _socketService!.socket.off('typing');
    _socketService!.socket.off('messages:read');
    _socketService!.socket.off('global:message:new');

    // ========== LẮP ĐẶT LISTENERS MỚI ==========
    
    // Lắng nghe sự kiện toàn cục cho tin nhắn mới (để cả web và app nhận được)
    _socketService!.socket.on('global:message:new', (data) {
      if (!mounted) return;
      print('Nhận được sự kiện global:message:new: $data');
      
      Map<String, dynamic> msgData;
      if (data is Map) {
        msgData = Map<String, dynamic>.from(data);
      } else {
        try {
          msgData = jsonDecode(data.toString());
        } catch (e) {
          print('Lỗi phân tích dữ liệu global:message:new: $e');
          return;
        }
      }
      
      // Kiểm tra xem tin nhắn có thuộc cuộc trò chuyện này không
      if (msgData['conversationId'] == widget.conversationId) {
        _processReceivedMessage(msgData);
      }
    });

    // Lắng nghe sự kiện message:sent (khi tin nhắn đã được gửi thành công)
    _socketService!.socket.on('message:sent', (data) {
      if (!mounted) return;
      
      print("Tin nhắn đã được gửi thành công: $data");
      Map<String, dynamic> msgData;
      if (data is Map) {
        msgData = Map<String, dynamic>.from(data);
      } else {
        try {
          msgData = jsonDecode(data.toString());
        } catch (e) {
          print('Lỗi phân tích dữ liệu message:sent: $e');
          return;
        }
      }
      
      // Kiểm tra xem tin nhắn có thuộc cuộc trò chuyện này không
      if (msgData['conversationId'] == widget.conversationId) {
        _processReceivedMessage(msgData, isSentEvent: true);
      }
    });

    // Lắng nghe sự kiện message:received (khi tin nhắn được nhận)
    _socketService!.socket.on('message:received', (data) {
      if (!mounted) return;
      
      print("Nhận được tin nhắn mới: $data");
      Map<String, dynamic> msgData;
      if (data is Map) {
        msgData = Map<String, dynamic>.from(data);
      } else {
        try {
          msgData = jsonDecode(data.toString());
        } catch (e) {
          print('Lỗi phân tích dữ liệu message:received: $e');
          return;
        }
      }
      
      // Kiểm tra xem tin nhắn có thuộc cuộc trò chuyện này không
      if (msgData['conversationId'] == widget.conversationId) {
        _processReceivedMessage(msgData);
        
        // Đánh dấu tin nhắn đã đọc nếu tin nhắn từ người khác
        final senderId = msgData['senderId'];
        if (senderId != _currentUserId && senderId != (_currentUserId == 63 ? 62 : null)) {
          _socketService!.sendReadStatus(widget.conversationId);
        }
      }
    });

    // Cập nhật xử lý typing events
    _socketService!.socket.on('typing', (data) {
      if (!mounted) return;
      
      Map<String, dynamic> typingData;
      if (data is Map) {
        typingData = Map<String, dynamic>.from(data);
      } else {
        try {
          typingData = jsonDecode(data.toString());
        } catch (e) {
          print('Lỗi phân tích dữ liệu typing: $e');
          return;
        }
      }

      // Kiểm tra ID cuộc trò chuyện
      final convId = typingData['conversationId'];
      if (convId == null || convId != widget.conversationId) return;
      
      // Kiểm tra ID người gõ, chỉ hiển thị typing của người khác
      final userId = typingData['userId'];
      if (userId == null || userId == _currentUserId) return;
      
      // Cập nhật trạng thái typing
      setState(() {
        isTyping = typingData['isTyping'] == true;
      });
    });

    // Cập nhật xử lý messages:read events
    _socketService!.socket.on('messages:read', (data) {
      if (!mounted) return;

      Map<String, dynamic> readData;
      if (data is Map) {
        readData = Map<String, dynamic>.from(data);
      } else {
        try {
          readData = jsonDecode(data.toString());
        } catch (e) {
          print('Lỗi phân tích dữ liệu messages:read: $e');
          return;
        }
      }

      if (readData['conversationId'] == widget.conversationId) {
        setState(() {
          // Cập nhật trạng thái đọc cho tất cả tin nhắn của người dùng hiện tại
          messages = messages.map((msg) {
            // Chỉ cập nhật tin nhắn của người dùng hiện tại
            if (msg.senderId == _currentUserId ||
                (msg.senderId == 62 && _currentUserId == 63)) {
              return msg.copyWith(isRead: true);
            }
            return msg;
          }).toList();
        });
      }
    });
  }

  // Thêm phương thức mới để xử lý tin nhắn nhận được
  void _processReceivedMessage(Map<String, dynamic> data, {bool isSentEvent = false}) {
    try {
      final conversationId = data['conversationId'];
      if (conversationId != widget.conversationId) return;
      
      final senderId = data['senderId'] as int?;
      final content = data['content'] as String?;
      final msgId = data['id'] as int?;
      
      if (senderId == null || content == null) {
        print('Thiếu thông tin tin nhắn cần thiết: $data');
        return;
      }
      
      // Xác định xem tin nhắn có phải từ người dùng hiện tại gửi không
      final bool isSentByCurrentUser = senderId == _currentUserId || 
                                     (senderId == 62 && _currentUserId == 63);
      
      // Tạo một bản sao của dữ liệu và thêm các thông tin cần thiết
      final enhancedData = Map<String, dynamic>.from(data);
      enhancedData['isFromCurrentUser'] = isSentByCurrentUser;
      
      // Đảm bảo có trường createdAt
      if (enhancedData['createdAt'] == null) {
        enhancedData['createdAt'] = DateTime.now().toIso8601String();
      }
      
      // Tạo đối tượng message từ dữ liệu nhận được
      final MessageModel newMessage = MessageModel.fromMap(enhancedData);
      
      // Kiểm tra tin nhắn đã tồn tại trong danh sách chưa
      int? existingIndex;
      
      // Kiểm tra bằng ID
      if (msgId != null && msgId > 0) {
        existingIndex = messages.indexWhere((msg) => msg.id == msgId);
      }
      
      // Kiểm tra bằng nội dung và người gửi (cho tin nhắn tạm)
      if (existingIndex == null || existingIndex < 0) {
        existingIndex = messages.indexWhere(
          (msg) => msg.content == content && 
                  msg.senderId == senderId && 
                  msg.id > 1000000000 // ID tạm thời
        );
      }
      
      // Nếu tin nhắn không tồn tại, thêm mới vào danh sách
      if (!mounted) return;
      
      setState(() {
        if (existingIndex != null && existingIndex >= 0) {
          // Cập nhật tin nhắn hiện có
          messages[existingIndex] = newMessage;
          print('Đã cập nhật tin nhắn hiện có: $msgId');
        } else {
          // Kiểm tra một lần nữa để tránh trùng lặp
          if (!messages.any((msg) => msg.id == msgId && msgId != null && msgId > 0)) {
            // Thêm tin nhắn mới
            messages.insert(0, newMessage);
            messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
            print('Đã thêm tin nhắn mới: $msgId');
          }
        }
      });
      
      // Nếu là tin nhắn từ người khác, phát feedback
      if (!isSentByCurrentUser && !isSentEvent) {
        HapticFeedback.lightImpact();
      }
      
      // Cuộn xuống nếu đang ở cuối hoặc tin nhắn từ người khác
      if (_isAtBottom || !isSentByCurrentUser) {
        _scrollToBottom();
      }
      
    } catch (e) {
      print('Lỗi xử lý tin nhắn nhận được: $e');
    }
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

  void _scrollToBottom() {
    if (_scrollController.hasClients) {
      Future.delayed(Duration(milliseconds: 100), () {
        _scrollController.animateTo(
          0,
          duration: Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      });
    }
  }

  // Thêm nút cuộn xuống nếu người dùng không ở cuối
  Widget _buildScrollToBottomButton() {
    return AnimatedOpacity(
      opacity: _isAtBottom ? 0.0 : 1.0,
      duration: Duration(milliseconds: 300),
      child: _isAtBottom ? SizedBox.shrink() : Positioned(
        bottom: 70,
        right: 15,
        child: FloatingActionButton(
          mini: true,
          backgroundColor: Theme.of(context).colorScheme.primaryContainer,
          onPressed: _scrollToBottom,
          child: Icon(Icons.arrow_downward),
        ),
      ),
    );
  }

  // Cập nhật phần build của widget MessageList
  Widget _buildMessageList() {
    return Stack(
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 8.0),
          child: ListView.builder(
            controller: _scrollController,
            reverse: true, // Danh sách hiển thị từ dưới lên (tin nhắn mới nhất ở dưới)
            padding: EdgeInsets.only(bottom: 8, top: isTyping ? 50 : 8),
            itemCount: messages.length,
            itemBuilder: (context, index) {
              final message = messages[index];
              final isFromCurrentUser = message.senderId == _currentUserId || 
                                       (message.senderId == 62 && _currentUserId == 63);
              
              // Xác định tin nhắn có phải là chuỗi từ cùng một người không
              bool isSequential = index < messages.length - 1 && 
                                 messages[index + 1].senderId == message.senderId;
                                 
              return MessageBubble(
                message: message,
                isMe: isFromCurrentUser,
                isSequential: isSequential,
                userAvatar: isFromCurrentUser 
                  ? {'avatar': _getCurrentUserAvatar(), 'name': _currentUserInfo?.name ?? 'Me'}
                  : {'avatar': widget.receiverUser['avatar'], 'name': widget.receiverUser['name']},
                onLongPress: () => _showMessageOptions(message),
              );
            },
          ),
        ),
        
        // Hiển thị thông báo đang nhập
        if (isTyping)
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: Container(
              padding: EdgeInsets.symmetric(vertical: 8, horizontal: 16),
              color: Theme.of(context).scaffoldBackgroundColor.withOpacity(0.8),
              child: Row(
                children: [
                  SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                  SizedBox(width: 8),
                  Text('${widget.receiverUser['name']} đang nhập...'),
                ],
              ),
            ),
          ),
        
        // Nút cuộn xuống
        _buildScrollToBottomButton(),
      ],
    );
  }

  @override
  void dispose() {
    _scrollController.removeListener(_handleScroll);
    _socketService?.disconnect();
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: buildAppBar(context),
      resizeToAvoidBottomInset: true,
      body: SafeArea(
        child: Column(
          children: [
            // // Hiển thị thông báo kết nối
            // if (_socketService != null && !_isSocketConnected)
            //   Container(
            //     padding: EdgeInsets.symmetric(vertical: 4, horizontal: 16),
            //     color: Colors.amber.withOpacity(0.8),
            //     child: Row(
            //       children: [
            //         SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
            //         SizedBox(width: 8),
            //         Expanded(
            //           child: Text(
            //             'Đang kết nối... Một số tính năng realtime có thể không hoạt động.',
            //             style: TextStyle(fontSize: 12),
            //           ),
            //         ),
            //         IconButton(
            //           icon: Icon(Icons.refresh, size: 16),
            //           onPressed: () {
            //             if (_socketService != null) {
            //               _socketService!.connect();
            //               ScaffoldMessenger.of(context).showSnackBar(
            //                 SnackBar(content: Text('Đang thử kết nối lại...'))
            //               );
            //             }
            //           },
            //           padding: EdgeInsets.zero,
            //           constraints: BoxConstraints(),
            //           visualDensity: VisualDensity.compact,
            //         ),
            //       ],
            //     ),
            //   ),
              
            // Phần danh sách tin nhắn
            Expanded(
              child: isLoading
                  ? Center(child: CircularProgressIndicator())
                  : _buildMessageList(),
            ),
            
            // Phần form nhập tin nhắn
            MessageForm(
              conversationId: widget.conversationId,
              receiverId: widget.receiverUser['id'],
              socketService: _socketService,
              onMessageSent: _handleMessageFromForm,
              onTyping: (isTyping) {
                if (_socketService != null && _socketService!.isConnected) {
                  _socketService!.sendTypingStatus(
                    conversationId: widget.conversationId,
                    receiverId: widget.receiverUser['id'],
                    isTyping: isTyping,
                  );
                }
              },
            ),
          ],
        ),
      ),
    );
  }

  String? _getCurrentUserAvatar() {
    return _currentUserInfo?.avatar; // Truy cập trực tiếp từ UserModel
  }

  // Thêm các phương thức xử lý tin nhắn trong lớp _ChatScreenState

  // Xử lý sao chép tin nhắn
  void _copyMessage(MessageModel message) {
    Clipboard.setData(ClipboardData(text: message.content));
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text('Đã sao chép tin nhắn')));
  }

  // Xử lý xóa tin nhắn đối với người dùng hiện tại
  Future<void> _deleteMessage(MessageModel message) async {
    try {
      bool success = false;

      // Kiểm tra nếu là người gửi hay người nhận
      bool isSender =
          message.senderId == _currentUserId ||
          (message.senderId == 62 && _currentUserId == 63);

      if (isSender) {
        // Xóa tin nhắn đối với người gửi
        success = await _messageService.deleteMessageForSender(message.id);
      } else {
        // Xóa tin nhắn đối với người nhận
        success = await _messageService.deleteMessageForReceiver(message.id);
      }

      if (success && mounted) {
        setState(() {
          // Xóa tin nhắn khỏi danh sách
          messages.removeWhere((msg) => msg.id == message.id);
        });

        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Đã xóa tin nhắn')));
      }
    } catch (e) {
      print('Error deleting message: $e');
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Không thể xóa tin nhắn: $e')));
      }
    }
  }

  // Xử lý thu hồi tin nhắn (xóa đối với mọi người)
  Future<void> _unsendMessage(MessageModel message) async {
    try {
      // Hiển thị dialog xác nhận trước
      final bool confirm =
          await showDialog(
            context: context,
            builder:
                (context) => AlertDialog(
                  title: Text('Thu hồi tin nhắn'),
                  content: Text(
                    'Bạn có chắc muốn thu hồi tin nhắn này? Hành động này không thể hoàn tác.',
                  ),
                  actions: [
                    TextButton(
                      onPressed: () => Navigator.of(context).pop(false),
                      child: Text('Hủy'),
                    ),
                    ElevatedButton(
                      onPressed: () => Navigator.of(context).pop(true),
                      child: Text('Thu hồi'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.red,
                      ),
                    ),
                  ],
                ),
          ) ??
          false;

      if (!confirm) return;

      final success = await _messageService.unsendMessage(message.id);

      if (success && mounted) {
        setState(() {
          // Cập nhật tin nhắn trong danh sách thành "Tin nhắn đã bị thu hồi"
          final index = messages.indexWhere((msg) => msg.id == message.id);
          if (index >= 0) {
            messages[index] = MessageModel(
              id: message.id,
              content: 'Tin nhắn đã bị thu hồi',
              senderId: message.senderId,
              receiverId: message.receiverId,
              conversationId: message.conversationId,
              isRead: message.isRead,
              isDeleted: true,
              createdAt: message.createdAt,
              updatedAt: DateTime.now(),
              isFromCurrentUser: message.isFromCurrentUser,
            );
          }
        });

        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Đã thu hồi tin nhắn')));
      }
    } catch (e) {
      print('Error unsending message: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể thu hồi tin nhắn: $e')),
        );
      }
    }
  }

  // Thêm phương thức để lấy các cuộc trò chuyện
  Future<List<Map<String, dynamic>>> _getMyConversations() async {
    try {
      final conversations = await _conversationService.getMyConversations();

      // Chuyển đổi từ List<dynamic> sang List<Map<String, dynamic>>
      final typedConversations =
          conversations
              .map((conv) => conv as Map<String, dynamic>)
              .where((conv) => conv['id'] != widget.conversationId)
              .toList();

      return typedConversations;
    } catch (e) {
      print('Error fetching conversations: $e');
      return [];
    }
  }

  // Xử lý chuyển tiếp tin nhắn
  Future<void> _forwardMessage(MessageModel message) async {
    try {
      // Lấy danh sách cuộc trò chuyện
      final conversations = await _getMyConversations();

      if (!mounted) return;

      // Hiển thị dialog chọn cuộc trò chuyện
      final selectedConversation = await showDialog<Map<String, dynamic>>(
        context: context,
        builder:
            (context) => ForwardMessageDialog(conversations: conversations),
      );

      if (selectedConversation == null) return;

      // Gửi yêu cầu chuyển tiếp tin nhắn
      final forwardedMessage = await _messageService.forwardMessage(
        messageId: message.id,
        conversationId: selectedConversation['id'],
      );

      if (forwardedMessage != null && mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Đã chuyển tiếp tin nhắn')));
      }
    } catch (e) {
      print('Error forwarding message: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể chuyển tiếp tin nhắn: $e')),
        );
      }
    }
  }

  // Hiển thị menu tùy chọn khi nhấn giữ tin nhắn
  void _showMessageOptions(MessageModel message) {
    showDialog(
      context: context,
      builder:
          (context) => MessageOptionsDialog(
            message: message,
            isFromCurrentUser:
                message.isFromCurrentUser ??
                message.senderId == _currentUserId ||
                    (message.senderId == 62 && _currentUserId == 63),
            onCopy: () => _copyMessage(message),
            onDelete: () => _deleteMessage(message),
            onUnsend: () => _unsendMessage(message),
            onForward: () => _forwardMessage(message),
          ),
    );
  }
}
