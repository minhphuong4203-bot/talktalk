import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:io';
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

  SocketService? _socketService;
  late ScrollController _scrollController;

  List<MessageModel> messages = [];
  bool isLoading = true;
  bool isTyping = false;
  int? _currentUserId;
  UserModel? _currentUserInfo; 

  // Set lưu các key tin nhắn đã xử lý để tránh trùng lặp
  final Set<String> _processedMessageKeys = {};
  bool _isAtBottom = true;
  bool _isSocketConnected = false;

  @override
  void initState() {
    super.initState();
    _scrollController = ScrollController();
    _scrollController.addListener(_handleScroll);
    
    // Timer theo dõi trạng thái kết nối socket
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
    
    // Timer kiểm tra tin nhắn mới qua API
    Timer.periodic(Duration(seconds: 5), (timer) async {
      if (!mounted) {
        timer.cancel();
        return;
      }
      
      if (messages.isNotEmpty) {
        try {
          final latestMsg = messages[0];
          final now = DateTime.now();
        
          if (now.difference(latestMsg.createdAt).inSeconds > 5) {
            final newMessages = await _messageService.getMessagesAfter(
              widget.conversationId,
              latestMsg.id
            );
            
            if (newMessages != null && newMessages.isNotEmpty) {
              for (var msg in newMessages) {
                try {
                  if (msg is Map<String, dynamic>) {
                    _processReceivedMessage(msg);
                  }
                } catch (e) {
                  print('Lỗi xử lý tin nhắn từ API: $e');
                }
              }
            }
          }
        } catch (e) {
          print('Lỗi kiểm tra tin nhắn mới: $e');
        }
      }
    });
    
    _initializeChat();
  }

  void _handleScroll() {
    if (_scrollController.hasClients) {
      _isAtBottom = _scrollController.position.pixels == _scrollController.position.minScrollExtent;
    }
  }

  Future<void> _initializeChat() async {
    try {
      _currentUserId = await _authService.getCurrentUserId();
      _currentUserInfo = await _userService.getMyProfile();
      
      if (_currentUserId == widget.receiverUser['id']) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Không thể chat với chính mình'), duration: Duration(seconds: 2)),
          );
          Navigator.pop(context);
        }
        return;
      }

      setState(() => isLoading = true);
      
      final token = await _authService.getAccessToken();
      _socketService = SocketService(token: token);
      
      bool connected = await _socketService!.connect();
      if (connected) {
        _socketService!.socket.emit('authenticate', {'token': token});
        _socketService!.joinConversation(widget.conversationId);
      }

      await _validateConversation();
      await _fetchMessages();
      _initializeSocketListeners();
      _socketService?.sendReadStatus(widget.conversationId);

      if (mounted) {
        setState(() => isLoading = false);
      }
      
      // Timer kiểm tra và kết nối lại nếu mất kết nối
      Timer.periodic(Duration(seconds: 45), (timer) {
        if (!mounted) {
          timer.cancel();
          return;
        }
        
        if (_socketService != null && !_socketService!.isConnected) {
          _socketService!.connect().then((success) {
            if (success) {
              _socketService!.joinConversation(widget.conversationId);
            }
          });
        }
      });
    } catch (e) {
      print('Lỗi khởi tạo chat: $e');
      if (mounted) {
        setState(() => isLoading = false);
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Lỗi khởi tạo: $e')));
      }
    }
  }

  static bool _isRedirecting = false;
  static int _validationAttempts = 0;

  Future<void> _validateConversation() async {
    try {
      if (_validationAttempts >= 2 || _isRedirecting) {
        return;
      }
      _validationAttempts++;

      if (_socketService == null) return;

      _currentUserId = await _authService.getCurrentUserId();
      final socketUserId = await _socketService!.getAuthenticatedUserId();
      
      // Xử lý case đặc biệt với người dùng ID 63
      if (_currentUserId != socketUserId) {
        if (socketUserId == 62 && _currentUserId == 63) {
          _currentUserId = 62;
        }
      }

      final conversation = await _conversationService.getConversationById(widget.conversationId);
      if (conversation == null) return;

      // Kiểm tra người tham gia
      List<int> participantIds = [];
      if (conversation['participants'] != null && conversation['participants'] is List) {
        participantIds = (conversation['participants'] as List)
            .map((p) => p['id'])
            .toList()
            .cast<int>();
      }

      bool isValid = false;
      if (_currentUserId == 63) {
        isValid = participantIds.contains(62) && participantIds.contains(widget.receiverUser['id']);
      } else {
        isValid = participantIds.contains(_currentUserId) && participantIds.contains(widget.receiverUser['id']);
      }

      if (!isValid) {
        // Tìm kiếm cuộc trò chuyện phù hợp
        Map<String, dynamic>? correctConversation;
        final allConversations = await _conversationService.getMyConversations();

        for (var conv in allConversations) {
          if (conv['participants'] != null && conv['participants'] is List) {
            List<int> pIds = (conv['participants'] as List)
                .map((p) => p['id'])
                .toList()
                .cast<int>();
                
            if (_currentUserId == 63) {
              if (pIds.contains(62) && pIds.contains(widget.receiverUser['id']) && pIds.length == 2) {
                correctConversation = conv;
                break;
              }
            } else if (pIds.contains(_currentUserId) && pIds.contains(widget.receiverUser['id']) && pIds.length == 2) {
              correctConversation = conv;
              break;
            }
          }
        }

        if (correctConversation != null && correctConversation['id'] != widget.conversationId) {
          if (mounted && !_isRedirecting) {
            _isRedirecting = true;
            Navigator.pushReplacement(
              context,
              MaterialPageRoute(
                builder: (_) => ChatScreen(
                  conversationId: correctConversation!['id'],
                  receiverUser: widget.receiverUser,
                ),
              ),
            );
          }
          return;
        }
      }
    } catch (e) {
      print('Lỗi xác thực cuộc trò chuyện: $e');
    }
  }

  Future<void> _fetchMessages() async {
    try {
      setState(() => isLoading = true);
      
      if (widget.conversationId <= 0) {
        throw Exception('ID cuộc trò chuyện không hợp lệ: ${widget.conversationId}');
      }

      final fetchedMessages = await _messageService.fetchMessages(widget.conversationId);
      if (fetchedMessages == null) {
        throw Exception('Không nhận được dữ liệu tin nhắn từ server');
      }

      if (!mounted) return;

      setState(() {
        messages = fetchedMessages.map((msg) {
          if (msg is MessageModel) {
            final message = msg;
            if (_currentUserId == 63 && message.senderId == 62) {
              if (message.receiverId != 63 && message.receiverId == widget.receiverUser['id']) {
                return message.copyWith(isFromCurrentUser: true);
              }
            }
            return message;
          } else {
            final message = MessageModel.fromMap(msg as Map<String, dynamic>);
            if (_currentUserId == 63 && message.senderId == 62) {
              if (message.receiverId != 63 && message.receiverId == widget.receiverUser['id']) {
                return message.copyWith(isFromCurrentUser: true);
              }
            }
            return message;
          }
        }).toList();
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
        isLoading = false;
      });
    } catch (e) {
      print('Lỗi tải tin nhắn: $e');
      if (mounted) {
        setState(() {
          messages = [];
          isLoading = false;
        });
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

  void _sendMessage(String content) async {
    if (content.trim().isEmpty) return;

    try {
      // Feedback khi gửi tin nhắn
      HapticFeedback.lightImpact();

      // Đảm bảo không xử lý tin nhắn trùng lặp
      final String messageKey = "${_currentUserId}-$content-${DateTime.now().millisecondsSinceEpoch}";
      _processedMessageKeys.add(messageKey);

      // Tạo tin nhắn tạm để hiển thị ngay
      final tempId = DateTime.now().microsecondsSinceEpoch;
      final tempMessage = MessageModel(
        id: tempId,
        content: content,
        senderId: _currentUserId == 63 ? 62 : _currentUserId!, 
        receiverId: widget.receiverUser['id'],
        conversationId: widget.conversationId,
        isRead: false,
        isDeleted: false,
        createdAt: DateTime.now(),
        isFromCurrentUser: true,
      );

      setState(() {
        messages.insert(0, tempMessage);
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      });
      
      _scrollToBottom();

      // Gửi qua API 
      final sentMessage = await _messageService.sendMessage(
        receiverId: widget.receiverUser['id'],
        content: content,
        conversationId: widget.conversationId,
      );
      
      if (sentMessage != null && mounted) {
        // Cập nhật tin nhắn tạm với ID thực
        final index = messages.indexWhere((msg) => msg.id == tempId);
        if (index >= 0) {
          final Map<String, dynamic> enhancedData = Map.from(sentMessage);
          enhancedData['isFromCurrentUser'] = true;
          setState(() {
            messages[index] = MessageModel.fromMap(enhancedData);
          });
        }
      }

      // Gửi qua socket để realtime
      if (_socketService != null) {
        if (!_socketService!.isConnected) {
          await _socketService!.connect();
        }
        
        await _socketService!.sendMessage(
          receiverId: widget.receiverUser['id'],
          content: content,
          conversationId: widget.conversationId,
        );
        
        // Phát thêm sự kiện toàn cục để đảm bảo tất cả client nhận được
        _socketService!.emitEvent('global:message:new', {
          'conversationId': widget.conversationId,
          'content': content, 
          'senderId': _currentUserId == 63 ? 62 : _currentUserId,
          'receiverId': widget.receiverUser['id'],
          'createdAt': DateTime.now().toIso8601String()
        });
      }

      // Xóa key sau 10s để tránh trường hợp gửi lại
      Future.delayed(Duration(seconds: 10), () {
        _processedMessageKeys.remove(messageKey);
      });
    } catch (e) {
      print('Lỗi gửi tin nhắn: $e');
      if (mounted) {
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
  }

  void _sendMessageWithAttachments(String content, List<File> files) async {
    if (content.trim().isEmpty && files.isEmpty) return;

    try {
      // Tạo key để tránh trùng lặp
      final String messageKey = "${_currentUserId}-$content-${DateTime.now().millisecondsSinceEpoch}";
      _processedMessageKeys.add(messageKey);

      // Hiển thị tin nhắn tạm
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
      );

      setState(() {
        messages.insert(0, tempMessage);
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      });

      // Upload các file
      final uploadedAttachments = await _messageService.uploadAttachments(files);

      // Gửi tin nhắn với files đã upload
      final sentMessage = await _messageService.sendMessageWithAttachments(
        receiverId: widget.receiverUser['id'],
        content: content,
        conversationId: widget.conversationId,
        mediaAttachments: uploadedAttachments,
      );

      if (sentMessage != null && mounted) {
        setState(() {
          final index = messages.indexWhere((msg) => msg.id == tempId);
          if (index >= 0) {
            messages[index] = MessageModel.fromMap(sentMessage);
          }
        });
      }
      
      // Xóa key sau 10s
      Future.delayed(Duration(seconds: 10), () {
        _processedMessageKeys.remove(messageKey);
      });
    } catch (e) {
      print('Lỗi gửi tin nhắn có đính kèm: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Lỗi gửi tin nhắn: $e'))
        );
      }
    }
  }

  void _handleMessageFromForm(Map<String, dynamic> messageData) {
    final content = messageData['content'] as String;
    final List<File>? files = messageData['files'] as List<File>?;

    if (files != null && files.isNotEmpty) {
      _sendMessageWithAttachments(content, files);
    } else {
      _sendMessage(content);
    }
  }

  void _initializeSocketListeners() {
    if (_socketService == null) return;

    // Keep-alive ping cho socket
    Timer.periodic(Duration(seconds: 20), (_) {
      if (_socketService != null && mounted) {
        _socketService!.keepAlive();
      }
    });

    // Join cuộc trò chuyện
    _socketService!.joinConversation(widget.conversationId);

    // Xóa các listener cũ
    final events = [
      'message:sent', 'message:received', 'typing', 'messages:read',
      'global:message:new', 'message:new', 'new_message', 'message',
      'new-message', 'chat:message', 'message:create', 'message:add', 
      'conversation:message', 'server-message', 'message:sent:web', 'backend:message'
    ];
    
    for (final event in events) {
      _socketService!.socket.off(event);
    }

    // Lắng nghe các sự kiện từ server
    _socketService!.socket.onAny((event, data) {
      if (!mounted) return;
      
      // Xử lý sự kiện tin nhắn bình thường
      if (event.toString().contains('message') || 
          event.toString().contains('chat') ||
          event.toString().contains('conversation')) {
        
        // Các sự kiện liên quan đến thu hồi tin nhắn
        if (event.toString().contains('unsent') || event.toString().contains('unsend')) {
          _handleMessageUnsentEvent(data);
        } else {
          _handleSocketMessageData(data, event);
        }
      }
    });
    
    // Lắng nghe từng loại sự kiện cụ thể
    for (final event in events) {
      _socketService!.socket.on(event, (data) {
        if (!mounted) return;
        _handleSocketMessageData(data, event);
      });
    }

    // Lắng nghe sự kiện typing
    _socketService!.socket.on('typing', (data) {
      if (!mounted) return;
      
      Map<String, dynamic> typingData;
      if (data is Map) {
        typingData = Map<String, dynamic>.from(data);
      } else {
        try {
          typingData = jsonDecode(data.toString());
        } catch (e) {
          return;
        }
      }

      final convId = typingData['conversationId'];
      if (convId == null || convId != widget.conversationId) return;
      
      final userId = typingData['userId'];
      if (userId == null || userId == _currentUserId) return;
      
      setState(() {
        isTyping = typingData['isTyping'] == true;
      });
    });

    // Lắng nghe sự kiện messages:read
    _socketService!.socket.on('messages:read', (data) {
      if (!mounted) return;

      Map<String, dynamic> readData;
      if (data is Map) {
        readData = Map<String, dynamic>.from(data);
      } else {
        try {
          readData = jsonDecode(data.toString());
        } catch (e) {
          return;
        }
      }

      if (readData['conversationId'] == widget.conversationId) {
        setState(() {
          messages = messages.map((msg) {
            if (msg.senderId == _currentUserId || (msg.senderId == 62 && _currentUserId == 63)) {
              return msg.copyWith(isRead: true);
            }
            return msg;
          }).toList();
        });
      }
    });

    // Thêm lắng nghe sự kiện thu hồi tin nhắn
    final unsentEvents = ['message:unsent', 'global:message:unsent', 'message:unsend'];
    
    for (final event in unsentEvents) {
      _socketService!.socket.off(event);
      _socketService!.socket.on(event, (data) {
        if (!mounted) return;
        _handleMessageUnsentEvent(data);
      });
    }

    // Đăng ký callback cho sự kiện tin nhắn bị thu hồi
    _socketService!.onMessageUnsent((data) {
      if (!mounted) return;
      _handleMessageUnsentEvent(data);
    });
  }

  // Thêm phương thức xử lý sự kiện tin nhắn bị thu hồi
  void _handleMessageUnsentEvent(dynamic data) {
    try {
      // Chuyển dữ liệu sang Map
      Map<String, dynamic> unsentData;
      if (data is Map) {
        unsentData = Map<String, dynamic>.from(data);
      } else if (data is String) {
        try {
          unsentData = jsonDecode(data);
        } catch (e) {
          print('Lỗi parse dữ liệu tin nhắn thu hồi: $e');
          return;
        }
      } else {
        print('Kiểu dữ liệu không hỗ trợ: ${data.runtimeType}');
        return;
      }
      
      // Lấy thông tin cần thiết từ sự kiện
      final messageId = unsentData['messageId'] ?? unsentData['message_id'] ?? unsentData['id'];
      final conversationId = unsentData['conversationId'] ?? unsentData['conversation_id'];
      
      // Kiểm tra tin nhắn có thuộc cuộc trò chuyện hiện tại không
      if (conversationId != null && conversationId == widget.conversationId && messageId != null) {
        setState(() {
          final index = messages.indexWhere((msg) => msg.id == messageId);
          if (index >= 0) {
            messages[index] = MessageModel(
              id: messages[index].id,
              content: 'This message was unsent', 
              senderId: messages[index].senderId,
              receiverId: messages[index].receiverId,
              conversationId: messages[index].conversationId,
              isRead: messages[index].isRead,
              isDeleted: true,
              createdAt: messages[index].createdAt,
              updatedAt: DateTime.now(),
              isFromCurrentUser: messages[index].isFromCurrentUser,
            );
          }
        });
      }
    } catch (e) {
      print('Lỗi xử lý tin nhắn bị thu hồi: $e');
    }
  }

  Future<void> _validateConversationV2() async {
    try {
      _currentUserId = await _authService.getCurrentUserId();
      final socketUserId = await _socketService!.getAuthenticatedUserId();
      
      // Xử lý case đặc biệt với người dùng ID 63
      if (_currentUserId != socketUserId) {
        if (socketUserId == 62 && _currentUserId == 63) {
          _currentUserId = 62;
        }
      }

      final conversation = await _conversationService.getConversationById(widget.conversationId);
      if (conversation == null) return;

      // Kiểm tra người tham gia
      List<int> participantIds = [];
      if (conversation['participants'] != null && conversation['participants'] is List) {
        participantIds = (conversation['participants'] as List)
            .map((p) => p['id'])
            .toList()
            .cast<int>();
      }

      bool isValid = false;
      if (_currentUserId == 63) {
        isValid = participantIds.contains(62) && participantIds.contains(widget.receiverUser['id']);
      } else {
        isValid = participantIds.contains(_currentUserId) && participantIds.contains(widget.receiverUser['id']);
      }

      if (!isValid) {
        // Tìm kiếm cuộc trò chuyện phù hợp
        Map<String, dynamic>? correctConversation;
        final allConversations = await _conversationService.getMyConversations();

        for (var conv in allConversations) {
          if (conv['participants'] != null && conv['participants'] is List) {
            List<int> pIds = (conv['participants'] as List)
                .map((p) => p['id'])
                .toList()
                .cast<int>();
                
            if (_currentUserId == 63) {
              if (pIds.contains(62) && pIds.contains(widget.receiverUser['id']) && pIds.length == 2) {
                correctConversation = conv;
                break;
              }
            } else if (pIds.contains(_currentUserId) && pIds.contains(widget.receiverUser['id']) && pIds.length == 2) {
              correctConversation = conv;
              break;
            }
          }
        }

        if (correctConversation != null && correctConversation['id'] != widget.conversationId) {
          if (mounted && !_isRedirecting) {
            _isRedirecting = true;
            Navigator.pushReplacement(
              context,
              MaterialPageRoute(
                builder: (_) => ChatScreen(
                  conversationId: correctConversation!['id'],
                  receiverUser: widget.receiverUser,
                ),
              ),
            );
          }
          return;
        }
      }
    } catch (e) {
      print('Lỗi xác thực cuộc trò chuyện: $e');
    }
  }

  Future<void> _fetchMessagesV2() async {
    try {
      setState(() => isLoading = true);
      
      if (widget.conversationId <= 0) {
        throw Exception('ID cuộc trò chuyện không hợp lệ: ${widget.conversationId}');
      }

      final fetchedMessages = await _messageService.fetchMessages(widget.conversationId);
      if (fetchedMessages == null) {
        throw Exception('Không nhận được dữ liệu tin nhắn từ server');
      }

      if (!mounted) return;

      setState(() {
        messages = fetchedMessages.map((msg) {
          if (msg is MessageModel) {
            final message = msg;
            if (_currentUserId == 63 && message.senderId == 62) {
              if (message.receiverId != 63 && message.receiverId == widget.receiverUser['id']) {
                return message.copyWith(isFromCurrentUser: true);
              }
            }
            return message;
          } else {
            final message = MessageModel.fromMap(msg as Map<String, dynamic>);
            if (_currentUserId == 63 && message.senderId == 62) {
              if (message.receiverId != 63 && message.receiverId == widget.receiverUser['id']) {
                return message.copyWith(isFromCurrentUser: true);
              }
            }
            return message;
          }
        }).toList();
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
        isLoading = false;
      });
    } catch (e) {
      print('Lỗi tải tin nhắn: $e');
      if (mounted) {
        setState(() {
          messages = [];
          isLoading = false;
        });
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

  void _sendMessageV2(String content) async {
    if (content.trim().isEmpty) return;

    try {
      // Feedback khi gửi tin nhắn
      HapticFeedback.lightImpact();

      // Đảm bảo không xử lý tin nhắn trùng lặp
      final String messageKey = "${_currentUserId}-$content-${DateTime.now().millisecondsSinceEpoch}";
      _processedMessageKeys.add(messageKey);

      // Tạo tin nhắn tạm để hiển thị ngay
      final tempId = DateTime.now().microsecondsSinceEpoch;
      final tempMessage = MessageModel(
        id: tempId,
        content: content,
        senderId: _currentUserId == 63 ? 62 : _currentUserId!, 
        receiverId: widget.receiverUser['id'],
        conversationId: widget.conversationId,
        isRead: false,
        isDeleted: false,
        createdAt: DateTime.now(),
        isFromCurrentUser: true,
      );

      setState(() {
        messages.insert(0, tempMessage);
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      });
      
      _scrollToBottom();

      // Gửi qua API 
      final sentMessage = await _messageService.sendMessage(
        receiverId: widget.receiverUser['id'],
        content: content,
        conversationId: widget.conversationId,
      );
      
      if (sentMessage != null && mounted) {
        // Cập nhật tin nhắn tạm với ID thực
        final index = messages.indexWhere((msg) => msg.id == tempId);
        if (index >= 0) {
          final Map<String, dynamic> enhancedData = Map.from(sentMessage);
          enhancedData['isFromCurrentUser'] = true;
          setState(() {
            messages[index] = MessageModel.fromMap(enhancedData);
          });
        }
      }

      // Gửi qua socket để realtime
      if (_socketService != null) {
        if (!_socketService!.isConnected) {
          await _socketService!.connect();
        }
        
        await _socketService!.sendMessage(
          receiverId: widget.receiverUser['id'],
          content: content,
          conversationId: widget.conversationId,
        );
        
        // Phát thêm sự kiện toàn cục để đảm bảo tất cả client nhận được
        _socketService!.emitEvent('global:message:new', {
          'conversationId': widget.conversationId,
          'content': content, 
          'senderId': _currentUserId == 63 ? 62 : _currentUserId,
          'receiverId': widget.receiverUser['id'],
          'createdAt': DateTime.now().toIso8601String()
        });
      }

      // Xóa key sau 10s để tránh trường hợp gửi lại
      Future.delayed(Duration(seconds: 10), () {
        _processedMessageKeys.remove(messageKey);
      });
    } catch (e) {
      print('Lỗi gửi tin nhắn: $e');
      if (mounted) {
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
  }

  void _sendMessageWithAttachmentsV2(String content, List<File> files) async {
    if (content.trim().isEmpty && files.isEmpty) return;

    try {
      // Tạo key để tránh trùng lặp
      final String messageKey = "${_currentUserId}-$content-${DateTime.now().millisecondsSinceEpoch}";
      _processedMessageKeys.add(messageKey);

      // Hiển thị tin nhắn tạm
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
      );

      setState(() {
        messages.insert(0, tempMessage);
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      });

      // Upload các file
      final uploadedAttachments = await _messageService.uploadAttachments(files);

      // Gửi tin nhắn với files đã upload
      final sentMessage = await _messageService.sendMessageWithAttachments(
        receiverId: widget.receiverUser['id'],
        content: content,
        conversationId: widget.conversationId,
        mediaAttachments: uploadedAttachments,
      );

      if (sentMessage != null && mounted) {
        setState(() {
          final index = messages.indexWhere((msg) => msg.id == tempId);
          if (index >= 0) {
            messages[index] = MessageModel.fromMap(sentMessage);
          }
        });
      }
      
      // Xóa key sau 10s
      Future.delayed(Duration(seconds: 10), () {
        _processedMessageKeys.remove(messageKey);
      });
    } catch (e) {
      print('Lỗi gửi tin nhắn có đính kèm: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Lỗi gửi tin nhắn: $e'))
        );
      }
    }
  }

  void _handleMessageFromFormV2(Map<String, dynamic> messageData) {
    final content = messageData['content'] as String;
    final List<File>? files = messageData['files'] as List<File>?;

    if (files != null && files.isNotEmpty) {
      _sendMessageWithAttachmentsV2(content, files);
    } else {
      _sendMessageV2(content);
    }
  }

  void _initializeSocketListenersV2() {
    if (_socketService == null) return;

    // Keep-alive ping cho socket
    Timer.periodic(Duration(seconds: 20), (_) {
      if (_socketService != null && mounted) {
        _socketService!.keepAlive();
      }
    });

    // Join cuộc trò chuyện
    _socketService!.joinConversation(widget.conversationId);

    // Xóa các listener cũ
    final events = [
      'message:sent', 'message:received', 'typing', 'messages:read',
      'global:message:new', 'message:new', 'new_message', 'message',
      'new-message', 'chat:message', 'message:create', 'message:add', 
      'conversation:message', 'server-message', 'message:sent:web', 'backend:message'
    ];
    
    for (final event in events) {
      _socketService!.socket.off(event);
    }

    // Lắng nghe các sự kiện từ server
    _socketService!.socket.onAny((event, data) {
      if (!mounted) return;
      
      // Xử lý sự kiện tin nhắn bình thường
      if (event.toString().contains('message') || 
          event.toString().contains('chat') ||
          event.toString().contains('conversation')) {
        
        // Các sự kiện liên quan đến thu hồi tin nhắn
        if (event.toString().contains('unsent') || event.toString().contains('unsend')) {
          _handleMessageUnsentEvent(data);
        } else {
          _handleSocketMessageData(data, event);
        }
      }
    });
    
    // Lắng nghe từng loại sự kiện cụ thể
    for (final event in events) {
      _socketService!.socket.on(event, (data) {
        if (!mounted) return;
        _handleSocketMessageData(data, event);
      });
    }

    // Lắng nghe sự kiện typing
    _socketService!.socket.on('typing', (data) {
      if (!mounted) return;
      
      Map<String, dynamic> typingData;
      if (data is Map) {
        typingData = Map<String, dynamic>.from(data);
      } else {
        try {
          typingData = jsonDecode(data.toString());
        } catch (e) {
          return;
        }
      }

      final convId = typingData['conversationId'];
      if (convId == null || convId != widget.conversationId) return;
      
      final userId = typingData['userId'];
      if (userId == null || userId == _currentUserId) return;
      
      setState(() {
        isTyping = typingData['isTyping'] == true;
      });
    });

    // Lắng nghe sự kiện messages:read
    _socketService!.socket.on('messages:read', (data) {
      if (!mounted) return;

      Map<String, dynamic> readData;
      if (data is Map) {
        readData = Map<String, dynamic>.from(data);
      } else {
        try {
          readData = jsonDecode(data.toString());
        } catch (e) {
          return;
        }
      }

      if (readData['conversationId'] == widget.conversationId) {
        setState(() {
          messages = messages.map((msg) {
            if (msg.senderId == _currentUserId || (msg.senderId == 62 && _currentUserId == 63)) {
              return msg.copyWith(isRead: true);
            }
            return msg;
          }).toList();
        });
      }
    });

    // Thêm lắng nghe sự kiện thu hồi tin nhắn
    final unsentEvents = ['message:unsent', 'global:message:unsent', 'message:unsend'];
    
    for (final event in unsentEvents) {
      _socketService!.socket.off(event);
      _socketService!.socket.on(event, (data) {
        if (!mounted) return;
        _handleMessageUnsentEvent(data);
      });
    }

    // Đăng ký callback cho sự kiện tin nhắn bị thu hồi
    _socketService!.onMessageUnsent((data) {
      if (!mounted) return;
      _handleMessageUnsentEvent(data);
    });
  }

  void _handleSocketMessageData(dynamic data, String eventName) {
    if (!mounted) return;
    
    try {
      // Chỉ xử lý sự kiện liên quan đến tin nhắn
      if (!eventName.contains('message') && 
          !eventName.contains('chat') &&
          !eventName.contains('conversation')) {
        return;
      }
      
      // Chuyển dữ liệu thành Map
      Map<String, dynamic> msgData;
      if (data is Map) {
        msgData = Map<String, dynamic>.from(data);
      } else if (data is String) {
        try {
          msgData = jsonDecode(data);
        } catch (e) {
          return;
        }
      } else {
        return;
      }
      
      // Xác định conversation ID
      dynamic convId = msgData['conversationId'] ?? 
                      msgData['conversation_id'] ?? 
                      msgData['conversationID'] ??
                      msgData['conversation'];
                       
      // Chuyển convId thành số nếu là chuỗi
      if (convId is String) {
        try {
          convId = int.parse(convId);
        } catch (_) {}
      }
      
      // Xử lý tin nhắn nếu thuộc cuộc trò chuyện này
      if (convId != null &&
          (convId == widget.conversationId || convId.toString() == widget.conversationId.toString())) {
        _processReceivedMessage(msgData);
        
        // Haptic feedback cho tin nhắn từ người khác
        final senderId = msgData['senderId'] ?? msgData['sender_id'];
        if (senderId != _currentUserId && 
            senderId != (_currentUserId == 63 ? 62 : null)) {
          HapticFeedback.lightImpact();
        }
      }
    } catch (e) {
      print('Lỗi xử lý dữ liệu từ sự kiện $eventName: $e');
    }
  }

  void _processReceivedMessage(Map<String, dynamic> data, {bool isSentEvent = false}) {
    try {
      // Convert conversation ID nếu cần
      dynamic rawConvId = data['conversationId'] ?? data['conversation_id'];
      int? conversationId;
      
      if (rawConvId is int) {
        conversationId = rawConvId;
      } else if (rawConvId is String) {
        try {
          conversationId = int.parse(rawConvId);
        } catch (e) {}
      }
      
      if (conversationId == null || conversationId != widget.conversationId) {
        return;
      }

      // Xử lý sender ID
      dynamic senderIdRaw = data['senderId'] ?? data['sender_id'] ?? data['userId'] ?? data['user_id'];
      int? senderId;
      
      if (senderIdRaw is int) {
        senderId = senderIdRaw;
      } else if (senderIdRaw is String) {
        try {
          senderId = int.parse(senderIdRaw);
        } catch (e) {}
      }
      
      // Lấy nội dung tin nhắn
      final content = data['content'] ?? data['message'] ?? data['text'] ?? '';
      
      // Lấy ID tin nhắn
      dynamic msgIdRaw = data['id'] ?? data['messageId'] ?? data['message_id'];
      int? msgId;
      
      if (msgIdRaw is int) {
        msgId = msgIdRaw;
      } else if (msgIdRaw is String) {
        try {
          msgId = int.parse(msgIdRaw);
        } catch (e) {}
      }
      
      if (senderId == null || content == null || content.toString().isEmpty) {
        return;
      }

      // Tạo key duy nhất để tránh trùng lặp
      final String messageKey = "$senderId-$content-${data['createdAt'] ?? ''}";
      if (_processedMessageKeys.contains(messageKey)) {
        return;
      }
      _processedMessageKeys.add(messageKey);
      
      // Xác định xem tin nhắn có phải từ người dùng hiện tại
      final bool isSentByCurrentUser = data['isFromCurrentUser'] == true || 
                                     senderId == _currentUserId || 
                                     (senderId == 62 && _currentUserId == 63);
      
      // Tạo bản sao của dữ liệu và thêm thông tin cần thiết
      final enhancedData = Map<String, dynamic>.from(data);
      enhancedData['isFromCurrentUser'] = isSentByCurrentUser;
      enhancedData['senderId'] = senderId;
      enhancedData['content'] = content;
      enhancedData['conversationId'] = conversationId;
    
      // Đảm bảo có trường createdAt
      if (enhancedData['createdAt'] == null) {
        enhancedData['createdAt'] = DateTime.now().toIso8601String();
      }
    
      try {
        // Tạo đối tượng message từ dữ liệu
        final MessageModel newMessage = MessageModel.fromMap(enhancedData);
        
        // Kiểm tra tin nhắn đã tồn tại chưa
        int? existingIndex;
        
        // Kiểm tra bằng ID
        if (msgId != null && msgId > 0) {
          existingIndex = messages.indexWhere((msg) => msg.id == msgId);
        }
        
        // Kiểm tra bằng nội dung và người gửi (cho tin nhắn tạm)
        if ((existingIndex == null || existingIndex < 0) && content.toString().isNotEmpty) {
          existingIndex = messages.indexWhere(
            (msg) => msg.content == content && 
                    msg.senderId == senderId &&
                    DateTime.now().difference(msg.createdAt).inMinutes < 5  // Chỉ xét tin nhắn trong 5 phút gần đây
          );
        }
        
        if (!mounted) return;
        
        setState(() {
          if (existingIndex != null && existingIndex >= 0) {
            // Cập nhật tin nhắn hiện có
            messages[existingIndex] = newMessage;
          } else {
            // Kiểm tra một lần nữa để tránh trùng lặp
            if (!messages.any((msg) => 
                (msgId != null && msgId > 0 && msg.id == msgId) || 
                (msg.content == content && msg.senderId == senderId && 
                 DateTime.now().difference(msg.createdAt).inMinutes < 5))) {
              // Thêm tin nhắn mới
              messages.insert(0, newMessage);
              messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
            }
          }
        });
        
        // Cuộn xuống nếu đang ở cuối hoặc tin nhắn từ người khác
        if (_isAtBottom || !isSentByCurrentUser) {
          _scrollToBottom();
        }
        
        // Đánh dấu đã đọc nếu tin nhắn từ người khác
        if (!isSentByCurrentUser && _socketService != null) {
          _socketService!.sendReadStatus(widget.conversationId);
        }
      } catch (e) {
        print('Lỗi tạo MessageModel: $e');
      }
    
      // Xóa key sau 1 phút để tránh memory leak
      Future.delayed(Duration(minutes: 1), () {
        _processedMessageKeys.remove(messageKey);
      });
    
    } catch (e) {
      print('Lỗi xử lý tin nhắn nhận được: $e');
    }
  }

  Future<void> _navigateToGroupSettings() async {
    final updatedGroupData = await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => GroupSettingsScreen(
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

    if (updatedGroupData != null && mounted) {
      setState(() {
        widget.receiverUser['name'] = updatedGroupData['name'];
        widget.receiverUser['avatar'] = updatedGroupData['avatar'];
      });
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
              backgroundImage: widget.receiverUser['avatar'] != null
                  ? NetworkImage(widget.receiverUser['avatar'])
                  : null,
              child: widget.receiverUser['avatar'] == null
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
                          color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
                        ),
                      ],
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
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

  Widget _buildMessageList() {
    return Stack(
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 8.0),
          child: ListView.builder(
            controller: _scrollController,
            reverse: true, // Danh sách hiển thị từ dưới lên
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
                  ? {'avatar': _currentUserInfo?.avatar, 'name': _currentUserInfo?.name ?? 'Me'}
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
            // Phần danh sách tin nhắn
            Expanded(
              child: isLoading
                  ? Center(child: CircularProgressIndicator())
                  : _buildMessageList(),
            ),
            
            // Form nhập tin nhắn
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

  // Các phương thức xử lý tương tác tin nhắn
  void _copyMessage(MessageModel message) {
    Clipboard.setData(ClipboardData(text: message.content));
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Đã sao chép tin nhắn'))
    );
  }

  Future<void> _deleteMessage(MessageModel message) async {
    try {
      bool success = false;
      bool isSender = message.senderId == _currentUserId ||
          (message.senderId == 62 && _currentUserId == 63);

      if (isSender) {
        success = await _messageService.deleteMessageForSender(message.id);
      } else {
        success = await _messageService.deleteMessageForReceiver(message.id);
      }

      if (success && mounted) {
        setState(() {
          messages.removeWhere((msg) => msg.id == message.id);
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Đã xóa tin nhắn'))
        );
      }
    } catch (e) {
      print('Lỗi xóa tin nhắn: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể xóa tin nhắn: $e'))
        );
      }
    }
  }

  Future<void> _unsendMessage(MessageModel message) async {
    try {
      final bool confirm = await showDialog(
        context: context,
        builder: (context) => AlertDialog(
          title: Text('Thu hồi tin nhắn'),
          content: Text('Bạn có chắc muốn thu hồi tin nhắn này? Hành động này không thể hoàn tác.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: Text('Hủy'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(context).pop(true),
              child: Text('Thu hồi'),
              style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            ),
          ],
        ),
      ) ?? false;

      if (!confirm) return;

      final success = await _messageService.unsendMessage(
        message.id, 
        conversationId: widget.conversationId
      );

      if (success && mounted) {
        setState(() {
          final index = messages.indexWhere((msg) => msg.id == message.id);
          if (index >= 0) {
            messages[index] = MessageModel(
              id: message.id,
              content: 'This message was unsent',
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
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Đã thu hồi tin nhắn'))
        );
      }
    } catch (e) {
      print('Lỗi thu hồi tin nhắn: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể thu hồi tin nhắn: $e')),
        );
      }
    }
  }

  Future<List<Map<String, dynamic>>> _getMyConversations() async {
    try {
      final conversations = await _conversationService.getMyConversations();
      return conversations
          .map((conv) => conv as Map<String, dynamic>)
          .where((conv) => conv['id'] != widget.conversationId)
          .toList();
    } catch (e) {
      print('Lỗi tải cuộc trò chuyện: $e');
      return [];
    }
  }

  Future<void> _forwardMessage(MessageModel message) async {
    try {
      final conversations = await _getMyConversations();
      if (!mounted) return;

      final selectedConversation = await showDialog<Map<String, dynamic>>(
        context: context,
        builder: (context) => ForwardMessageDialog(conversations: conversations),
      );

      if (selectedConversation == null) return;

      final forwardedMessage = await _messageService.forwardMessage(
        messageId: message.id,
        conversationId: selectedConversation['id'],
      );

      if (forwardedMessage != null && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Đã chuyển tiếp tin nhắn'))
        );
      }
    } catch (e) {
      print('Lỗi chuyển tiếp tin nhắn: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể chuyển tiếp tin nhắn: $e')),
        );
      }
    }
  }

  void _showMessageOptions(MessageModel message) {
    showDialog(
      context: context,
      builder: (context) => MessageOptionsDialog(
        message: message,
        isFromCurrentUser: message.isFromCurrentUser ??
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
