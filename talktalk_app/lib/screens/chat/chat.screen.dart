import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:io';
import 'dart:math';
import 'package:talktalk_app/models/message.model.dart';
import 'package:talktalk_app/models/user.model.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/message.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/services/user.service.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/widgets/chat/PinnedMessageScreen.dart';
import 'package:talktalk_app/widgets/chat/messageBubble.widget.dart';
import 'package:talktalk_app/widgets/chat/messageForm.widget.dart';
import 'package:talktalk_app/screens/chat/group_settings.screen.dart';
import 'package:talktalk_app/widgets/chat/messageOptionsDialog.widget.dart';
import 'package:talktalk_app/widgets/chat/forwardMessageDialog.widget.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:talktalk_app/widgets/chat/PinnedMessageBanner.dart';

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
  // Services
  final AuthService _authService = AuthService();
  final UserService _userService = UserService();
  final MessageService _messageService = MessageService();
  final ConversationService _conversationService = ConversationService();

  // Socket and controllers
  SocketService? _socketService;
  late ScrollController _scrollController;

  // State variables
  List<MessageModel> messages = [];
  bool isLoading = true;
  bool isTyping = false;
  int? _currentUserId;

  UserModel? _currentUserInfo;

  // Set lưu các key tin nhắn đã xử lý để tránh trùng lặp

  final Set<String> _processedMessageKeys = {};
  bool _isAtBottom = true;
  bool _isSocketConnected = false;

  // UI state
  bool _showConnectionStatus = false;
  Map<int, String> _userTypingMap = {};

  // Timers
  Timer? _connectionStatusTimer;

  // Group participants info
  Map<int, Map<String, dynamic>> _groupParticipants = {};

  // Thêm vào state
  List<MessageModel> _pinnedMessages = [];
  MessageModel? _currentPinnedMessage;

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
              latestMsg.id,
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

  void _monitorConnectionStatus(Timer timer) {
    if (!mounted) {
      timer.cancel();
      return;
    }

    if (_socketService != null) {
      final isConnected = _socketService!.isConnected;
      if (_isSocketConnected != isConnected) {
        setState(() {
          _isSocketConnected = isConnected;
          _showConnectionStatus = true;
        });

        Future.delayed(const Duration(seconds: 3), () {
          if (mounted) {
            setState(() => _showConnectionStatus = false);
          }
        });
      }
    }
  }

  void _checkForNewMessages(Timer timer) async {
    if (!mounted || messages.isEmpty) {
      if (!mounted) timer.cancel();
      return;
    }

    try {
      final latestMsg = messages[0];
      final now = DateTime.now();

      if (now.difference(latestMsg.createdAt).inSeconds > 5) {
        final newMessages = await _messageService.getMessagesAfter(
          widget.conversationId,
          latestMsg.id,
        );

        if (newMessages != null && newMessages.isNotEmpty) {
          for (var msg in newMessages) {
            if (msg is Map<String, dynamic>) {
              _processReceivedMessage(msg);
            }
          }
        }
      }
    } catch (e) {
      print('Error checking for new messages: $e');
    }
  }

  void _handleScroll() {
    if (_scrollController.hasClients) {
      _isAtBottom =
          _scrollController.position.pixels ==
          _scrollController.position.minScrollExtent;
    }
  }

  Future<void> _initializeChat() async {
    try {
      _currentUserId = await _authService.getCurrentUserId();
      _currentUserInfo = await _userService.getMyProfile();
      // Check can't chat with self
      if (_currentUserId == widget.receiverUser['id']) {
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

      setState(() => isLoading = true);

      final token = await _authService.getAccessToken();
      _socketService = SocketService(token: token);

      bool connected = await _socketService!.connect();
      if (connected) {
        _socketService!.socket.emit('authenticate', {'token': token});
        _socketService!.joinConversation(widget.conversationId);
      }

      // Load conversation data
      await _validateConversation();

      // Load group participants if it's a group chat
      if (widget.isGroup) {
        await _loadGroupParticipants();
      }

      // Load messages
      await _fetchMessages();
      // Thêm dòng này để tải tin nhắn ghim
      await _loadPinnedMessages();
      _initializeSocketListeners();
      _initializeSocketListeners();
      _initializePinnedMessageListeners();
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
      print('Error initializing chat: $e');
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
      if (_validationAttempts >= 2 || _isRedirecting) {
        return;
      }
      _validationAttempts++;

      if (_socketService == null) return;

      _currentUserId = await _authService.getCurrentUserId();
      final socketUserId = await _socketService!.getAuthenticatedUserId();

      if (_currentUserId != socketUserId) {
        if (socketUserId == 62 && _currentUserId == 63) {
          _currentUserId = 62;
        }
      }

      final conversation = await _conversationService.getConversationById(
        widget.conversationId,
      );
      if (conversation == null) return;

      // Check participants
      List<int> participantIds = [];
      if (conversation['participants'] != null &&
          conversation['participants'] is List) {
        participantIds =
            (conversation['participants'] as List)
                .map((p) => p['id'])
                .toList()
                .cast<int>();
      }

      bool isValid = false;
      if (_currentUserId == 63) {
        isValid =
            participantIds.contains(62) &&
            participantIds.contains(widget.receiverUser['id']);
      } else {
        isValid =
            participantIds.contains(_currentUserId) &&
            participantIds.contains(widget.receiverUser['id']);
      }

      if (!isValid) {
        // Find correct conversation
        Map<String, dynamic>? correctConversation;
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

          if (_currentUserId == 63) {
            if (pIds.contains(62) &&
                pIds.contains(widget.receiverUser['id']) &&
                pIds.length == 2) {
              correctConversation = conv;
              break;
            }
          } else if (pIds.contains(_currentUserId) &&
              pIds.contains(widget.receiverUser['id']) &&
              pIds.length == 2) {
            correctConversation = conv;
            break;
          }
        }

        if (correctConversation != null &&
            correctConversation['id'] != widget.conversationId) {
          if (mounted && !_isRedirecting) {
            _isRedirecting = true;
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
        }
      }
    } catch (e) {
      print('Error validating conversation: $e');
    }
  }

  Future<void> _fetchMessages() async {
    try {
      setState(() => isLoading = true);

      if (widget.conversationId <= 0) {
        throw Exception(
          'ID cuộc trò chuyện không hợp lệ: ${widget.conversationId}',
        );
      }

      final fetchedMessages = await _messageService.fetchMessages(
        widget.conversationId,
      );
      if (fetchedMessages == null) {
        throw Exception('No message data received from server');
      }

      if (!mounted) return;

      setState(() {
        messages =
            fetchedMessages.map((msg) {
              if (msg is MessageModel) {
                final message = msg;
                if (_currentUserId == 63 && message.senderId == 62) {
                  if (message.receiverId != 63 &&
                      message.receiverId == widget.receiverUser['id']) {
                    return message.copyWith(isFromCurrentUser: true);
                  }
                }
                return message;
              } else {
                final message = MessageModel.fromMap(
                  msg as Map<String, dynamic>,
                );
                if (_currentUserId == 63 && message.senderId == 62) {
                  if (message.receiverId != 63 &&
                      message.receiverId == widget.receiverUser['id']) {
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
      print('Error loading messages: $e');
      if (mounted) {
        setState(() {
          messages = [];
          isLoading = false;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Could not load messages: $e'),
            action: SnackBarAction(label: 'Retry', onPressed: _fetchMessages),
            duration: const Duration(seconds: 5),
          ),
        );
      }
    }
  }

  void _sendMessage(String content) async {
    if (content.trim().isEmpty) return;

    try {
      // Haptic feedback
      HapticFeedback.lightImpact();

      // Đảm bảo không xử lý tin nhắn trùng lặp
      final String messageKey =
          "${_currentUserId}-$content-${DateTime.now().millisecondsSinceEpoch}";
      _processedMessageKeys.add(messageKey);

      // Create temp message to display immediately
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

      final sentMessage = await _messageService.sendMessage(
        receiverId: widget.receiverUser['id'],
        content: content,
        conversationId: widget.conversationId,
      );

      if (sentMessage != null && mounted) {
        // Update temp message with real ID
        final index = messages.indexWhere((msg) => msg.id == tempId);
        if (index >= 0) {
          final Map<String, dynamic> enhancedData = Map.from(sentMessage);
          enhancedData['isFromCurrentUser'] = true;
          setState(() {
            messages[index] = MessageModel.fromMap(enhancedData);
          });
        }
      }

      // Send via socket for realtime updates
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
          'createdAt': DateTime.now().toIso8601String(),
        });
      }

      // Remove key after 10s to avoid memory leak
      Future.delayed(const Duration(seconds: 10), () {
        _processedMessageKeys.remove(messageKey);
      });
    } catch (e) {
      print('Error sending message: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Lỗi gửi tin nhắn: $e'),
            action: SnackBarAction(
              label: 'Retry',
              onPressed: () => _sendMessage(content),
            ),
          ),
        );
      }
    }
  }

  void _sendMessageWithAttachments(String content, List<File> files) async {
    if (content.trim().isEmpty && files.isEmpty) return;

    try {
      // Tạo key để tránh trùng lặp
      final String messageKey =
          "${_currentUserId}-$content-${DateTime.now().millisecondsSinceEpoch}";
      _processedMessageKeys.add(messageKey);

      // Show temp message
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
      final uploadedAttachments = await _messageService.uploadAttachments(
        files,
      );

      // Send message with uploaded files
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
      print('Error sending message with attachments: $e');
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Lỗi gửi tin nhắn: $e')));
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

    // Keep-alive ping
    Timer.periodic(const Duration(seconds: 20), (_) {
      if (_socketService != null && mounted) {
        _socketService!.keepAlive();
      }
    });

    // Join conversation
    _socketService!.joinConversation(widget.conversationId);

    // Remove old listeners
    final events = [
      'message:sent',
      'message:received',
      'typing',
      'messages:read',
      'global:message:new',
      'message:new',
      'new_message',
      'message',
      'new-message',
      'chat:message',
      'message:create',
      'message:add',
      'conversation:message',
      'server-message',
      'message:sent:web',
      'backend:message',
    ];

    for (final event in events) {
      _socketService!.socket.off(event);
    }

    // Listen to all events from server
    _socketService!.socket.onAny((event, data) {
      if (!mounted) return;

      // Chỉ quan tâm đến các sự kiện liên quan đến tin nhắn
      if (event.toString().contains('message') ||
          event.toString().contains('chat') ||
          event.toString().contains('conversation')) {
        // Handle special events
        if (event.toString().contains('unsent') ||
            event.toString().contains('unsend')) {
          _handleMessageUnsentEvent(data);
        } else if (event.toString().contains('forward')) {
          _handleMessageForwardedEvent(data);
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

    // Listen for typing events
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

      final userId = typingData['userId'] ?? typingData['senderId'];
      if (userId == null || userId == _currentUserId) return;

      final userName = typingData['userName'] ?? widget.receiverUser['name'];
      final isTyping = typingData['isTyping'] == true;

      setState(() {
        if (isTyping) {
          _userTypingMap[userId] = userName;
        } else {
          _userTypingMap.remove(userId);
        }
        this.isTyping = _userTypingMap.isNotEmpty;
      });
    });

    // Listen for read receipts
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
          messages =
              messages.map((msg) {
                if (msg.senderId == _currentUserId ||
                    (msg.senderId == 62 && _currentUserId == 63)) {
                  return msg.copyWith(isRead: true);
                }
                return msg;
              }).toList();
        });
      }
    });

    // Listen for unsent message events
    final unsentEvents = [
      'message:unsent',
      'global:message:unsent',
      'message:unsend',
    ];

    for (final event in unsentEvents) {
      _socketService!.socket.off(event);
      _socketService!.socket.on(event, (data) {
        if (!mounted) return;
        _handleMessageUnsentEvent(data);
      });
    }

    // Listen for forwarded message events
    final forwardEvents = [
      'message:forwarded',
      'global:message:forwarded',
      'message:forward',
    ];

    for (final event in forwardEvents) {
      _socketService!.socket.off(event);
      _socketService!.socket.on(event, (data) {
        if (!mounted) return;
        _handleMessageForwardedEvent(data);
      });
    }
  }

  void _handleMessageForwardedEvent(dynamic data) {
    try {
      // Convert data to Map
      Map<String, dynamic> forwardData;
      if (data is Map) {
        forwardData = Map<String, dynamic>.from(data);
      } else if (data is String) {
        try {
          forwardData = jsonDecode(data);
        } catch (e) {
          print('Error parsing forwarded message data: $e');
          return;
        }
      } else {
        print('Unsupported data type: ${data.runtimeType}');
        return;
      }

      // Determine target conversation ID
      dynamic targetConversationId =
          forwardData['targetConversationId'] ??
          forwardData['conversationId'] ??
          forwardData['conversation_id'];

      if (targetConversationId is String) {
        try {
          targetConversationId = int.parse(targetConversationId);
        } catch (e) {}
      }

      // Only process if forwarded to current conversation
      if (targetConversationId != null &&
          targetConversationId == widget.conversationId) {
        // Find message data
        Map<String, dynamic>? messageData;

        if (forwardData.containsKey('message')) {
          messageData = _extractMessageData(forwardData['message']);
        } else if (forwardData.containsKey('forwardedMessage')) {
          messageData = _extractMessageData(forwardData['forwardedMessage']);
        } else if (forwardData.containsKey('data')) {
          messageData = _extractMessageData(forwardData['data']);
        }

        if (messageData != null) {
          // Ensure message has correct conversationId
          messageData['conversationId'] = widget.conversationId;
          _processReceivedMessage(messageData);
        } else {
          // If message not found, refresh messages
          _refreshMessages();
        }
      }
    } catch (e) {
      print('Error handling forwarded message: $e');
    }
  }

  Map<String, dynamic>? _extractMessageData(dynamic data) {
    if (data == null) return null;

    if (data is Map) {
      return Map<String, dynamic>.from(data);
    } else if (data is String) {
      try {
        return jsonDecode(data);
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  void _refreshMessages() async {
    try {
      if (!mounted || isLoading) return;

      if (messages.isEmpty) {
        _fetchMessages();
        return;
      }

      final latestMessageId = messages.isEmpty ? 0 : messages[0].id;
      final newMessages = await _messageService.getMessagesAfter(
        widget.conversationId,
        latestMessageId,
      );

      if (newMessages != null && newMessages.isNotEmpty) {
        for (var msg in newMessages) {
          try {
            if (msg is Map<String, dynamic>) {
              _processReceivedMessage(msg);
            }
          } catch (e) {
            print('Error processing new message: $e');
          }
        }
      }
    } catch (e) {
      print('Error refreshing messages: $e');
    }
  }

  void _handleMessageUnsentEvent(dynamic data) {
    try {
      // Convert data to Map
      Map<String, dynamic> unsentData;
      if (data is Map) {
        unsentData = Map<String, dynamic>.from(data);
      } else if (data is String) {
        try {
          unsentData = jsonDecode(data);
        } catch (e) {
          print('Error parsing unsent message data: $e');
          return;
        }
      } else {
        print('Unsupported data type: ${data.runtimeType}');
        return;
      }

      // Get required info
      final messageId =
          unsentData['messageId'] ??
          unsentData['message_id'] ??
          unsentData['id'];
      final conversationId =
          unsentData['conversationId'] ?? unsentData['conversation_id'];

      // Check if message belongs to current conversation
      if (conversationId != null &&
          conversationId == widget.conversationId &&
          messageId != null) {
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
      print('Error handling unsent message: $e');
    }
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
      dynamic convId =
          msgData['conversationId'] ??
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
          (convId == widget.conversationId ||
              convId.toString() == widget.conversationId.toString())) {
        _processReceivedMessage(msgData);

        // Haptic feedback cho tin nhắn từ người khác
        final senderId = msgData['senderId'] ?? msgData['sender_id'];
        if (senderId != _currentUserId &&
            senderId != (_currentUserId == 63 ? 62 : null)) {
          HapticFeedback.lightImpact();
        }
      }
    } catch (e) {
      print('Error processing data from event $eventName: $e');
    }
  }

  void _processReceivedMessage(
    Map<String, dynamic> data, {
    bool isSentEvent = false,
  }) {
    try {
      // Convert conversation ID if needed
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
      dynamic senderIdRaw =
          data['senderId'] ??
          data['sender_id'] ??
          data['userId'] ??
          data['user_id'];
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

      // Create unique key to avoid duplicates
      final String messageKey = "$senderId-$content-${data['createdAt'] ?? ''}";
      if (_processedMessageKeys.contains(messageKey)) {
        return;
      }
      _processedMessageKeys.add(messageKey);

      // Xác định xem tin nhắn có phải từ người dùng hiện tại
      final bool isSentByCurrentUser =
          data['isFromCurrentUser'] == true ||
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
        // Create message object from data
        final MessageModel newMessage = MessageModel.fromMap(enhancedData);

        // Update group participant info if needed
        if (widget.isGroup && !isSentByCurrentUser && senderId != null) {
          // Update sender info if available in data
          if (data['sender'] != null || data['user'] != null) {
            final sender = data['sender'] ?? data['user'];
            if (sender is Map) {
              final senderName = sender['name'] ?? 'Unknown';
              final senderAvatar = sender['avatar'];

              setState(() {
                _groupParticipants[senderId!] = {
                  'id': senderId,
                  'name': senderName,
                  'avatar': senderAvatar,
                };
              });

              _saveGroupParticipantsToCache();
            }
          }
          // Load user info if not available
          else if (!_groupParticipants.containsKey(senderId)) {
            _loadUserInfo(senderId);
          }
        }

        // Check if message already exists
        int? existingIndex;

        // Check by ID
        if (msgId != null && msgId > 0) {
          existingIndex = messages.indexWhere((msg) => msg.id == msgId);
        }

        // Check by content and sender (for temp messages)
        if ((existingIndex == null || existingIndex < 0) &&
            content.toString().isNotEmpty) {
          existingIndex = messages.indexWhere(
            (msg) =>
                msg.content == content &&
                msg.senderId == senderId &&
                DateTime.now().difference(msg.createdAt).inMinutes < 5,
          );
        }

        if (!mounted) return;

        setState(() {
          if (existingIndex != null && existingIndex >= 0) {
            // Update existing message
            messages[existingIndex] = newMessage;
          } else {
            // Kiểm tra một lần nữa để tránh trùng lặp
            if (!messages.any(
              (msg) =>
                  (msgId != null && msgId > 0 && msg.id == msgId) ||
                  (msg.content == content &&
                      msg.senderId == senderId &&
                      DateTime.now().difference(msg.createdAt).inMinutes < 5),
            )) {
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
        print('Error creating MessageModel: $e');
      }

      // Xóa key sau 1 phút để tránh memory leak
      Future.delayed(Duration(minutes: 1), () {
        _processedMessageKeys.remove(messageKey);
      });
    } catch (e) {
      print('Error processing received message: $e');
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

    if (updatedGroupData != null && mounted) {
      setState(() {
        widget.receiverUser['name'] = updatedGroupData['name'];
        widget.receiverUser['avatar'] = updatedGroupData['avatar'];
      });
      _fetchMessages();
    }
  }

  @override
  AppBar buildAppBar(BuildContext context) {
    return AppBar(
      elevation: 0,
      leadingWidth: 30,
      titleSpacing: 0,
      backgroundColor: Theme.of(context).colorScheme.surface,
      scrolledUnderElevation: 2,
      title: GestureDetector(
        onTap: widget.isGroup ? () => _navigateToGroupSettings() : null,
        child: Row(
          children: [
            // Avatar
            CircleAvatar(
              radius: 18,
              backgroundImage:
                  widget.receiverUser['avatar'] != null
                      ? NetworkImage(widget.receiverUser['avatar'])
                      : null,
              backgroundColor:
                  widget.receiverUser['avatar'] == null
                      ? Theme.of(context).colorScheme.primary.withOpacity(0.2)
                      : null,
              child:
                  widget.receiverUser['avatar'] == null
                      ? widget.isGroup
                          ? Icon(
                            Icons.group,
                            color: Theme.of(context).colorScheme.primary,
                            size: 20,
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
            // Receiver info
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.receiverUser['name'] ?? 'Unknown',
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      color: Theme.of(context).colorScheme.onSurface,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                  // Status or group info
                  Visibility(
                    visible: isTyping || widget.isGroup,
                    child: Row(
                      children: [
                        if (isTyping)
                          Text(
                            '${_userTypingMap.values.isNotEmpty ? _userTypingMap.values.first : widget.receiverUser['name']} typing...',
                            style: TextStyle(
                              fontSize: 12,
                              color: Theme.of(context).colorScheme.primary,
                            ),
                          ),
                        if (!isTyping && widget.isGroup)
                          Row(
                            children: [
                              Icon(
                                Icons.group,
                                size: 12,
                                color: Theme.of(
                                  context,
                                ).colorScheme.onSurface.withOpacity(0.6),
                              ),
                              const SizedBox(width: 4),
                              Text(
                                '${_groupParticipants.length > 0 ? _groupParticipants.length : "loading..."} members',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: Theme.of(
                                    context,
                                  ).colorScheme.onSurface.withOpacity(0.6),
                                ),
                              ),
                            ],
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
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      actions: [
        // Call button
        IconButton(
          icon: Icon(Icons.call, color: Theme.of(context).colorScheme.primary),
          onPressed: () {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Call feature coming soon')),
            );
          },
        ),
        // Video call button
        IconButton(
          icon: Icon(
            Icons.videocam,
            color: Theme.of(context).colorScheme.primary,
          ),
          onPressed: () {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Video call feature coming soon')),
            );
          },
        ),
        // Menu button
        PopupMenuButton<String>(
          icon: Icon(
            Icons.more_vert,
            color: Theme.of(context).colorScheme.onSurface,
          ),
          onSelected: (value) {
            if (value == 'group_settings' && widget.isGroup) {
              _navigateToGroupSettings();
            } else if (value == 'search') {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Search feature coming soon')),
              );
            }
          },
          itemBuilder:
              (context) => [
                const PopupMenuItem(
                  value: 'search',
                  child: Row(
                    children: [
                      Icon(Icons.search),
                      SizedBox(width: 10),
                      Text('Search'),
                    ],
                  ),
                ),
                if (widget.isGroup)
                  const PopupMenuItem(
                    value: 'group_settings',
                    child: Row(
                      children: [
                        Icon(Icons.group),
                        SizedBox(width: 10),
                        Text('Group settings'),
                      ],
                    ),
                  ),
              ],
        ),
      ],
    );
  }

  void _scrollToBottom() {
    if (_scrollController.hasClients) {
      Future.delayed(const Duration(milliseconds: 100), () {
        _scrollController.animateTo(
          0,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      });
    }
  }

  // Nút cuộn xuống
  Widget _buildScrollToBottomButton() {
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 300),
      child:
          _isAtBottom
              ? const SizedBox.shrink()
              : Positioned(
                bottom: 80, // hoặc bạn có thể dùng 70 nếu muốn cao hơn
                right: 15,
                child: Material(
                  elevation: 2,
                  color: Theme.of(context).colorScheme.surface,
                  borderRadius: BorderRadius.circular(24),
                  child: InkWell(
                    onTap: _scrollToBottom,
                    borderRadius: BorderRadius.circular(24),
                    child: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: const BoxDecoration(shape: BoxShape.circle),
                      child: Icon(
                        Icons.arrow_downward,
                        size: 20,
                        color: Theme.of(context).colorScheme.primary,
                      ),
                    ),
                  ),
                ),
              ),
    );
  }

  // Indicator người đang nhập
  Widget _buildTypingIndicator() {
    if (!isTyping) return const SizedBox.shrink();

    return Container(
      padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 12),
      margin: const EdgeInsets.only(left: 12, right: 12, bottom: 4),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surfaceVariant.withOpacity(0.5),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox(
            width: 16,
            height: 16,
            child: Center(child: _buildLoadingIndicator()),
          ),
          const SizedBox(width: 8),
          Text(
            '${_userTypingMap.values.isNotEmpty ? _userTypingMap.values.first : widget.receiverUser['name']} đang nhập...',
            style: TextStyle(
              fontSize: 12,
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }

  // Hiệu ứng ba chấm động
  Widget _buildLoadingIndicator() {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: List.generate(
        3,
        (index) => TweenAnimationBuilder<double>(
          tween: Tween(begin: 0.0, end: 1.0),
          duration: const Duration(milliseconds: 600),
          curve: Curves.easeInOut,
          builder: (context, value, child) {
            return Container(
              margin: const EdgeInsets.symmetric(horizontal: 1),
              width: 4,
              height:
                  4 * (0.5 + (sin((value * 2 * 3.14) + index * 1.0) + 1) / 2),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.primary.withOpacity(0.6),
                shape: BoxShape.circle,
              ),
            );
          },
        ),
      ),
    );
  }

  // Sửa phương thức _buildMessageList() của bạn
  Widget _buildMessageList() {
    return Stack(
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 8.0),
          child: ListView.builder(
            controller: _scrollController,
            reverse: true,
            padding: EdgeInsets.only(bottom: 8, top: isTyping ? 50 : 8),
            itemCount: messages.length,
            itemBuilder: (context, index) {
              final message = messages[index];
              final isFromCurrentUser =
                  message.senderId == _currentUserId ||
                  (message.senderId == 62 && _currentUserId == 63);

              final isPinned = _pinnedMessages.any((m) => m.id == message.id);

              bool isSequential =
                  index < messages.length - 1 &&
                  messages[index + 1].senderId == message.senderId;

              // Get sender info for group chat
              Map<String, dynamic>? senderInfo;

              if (widget.isGroup) {
                if (_groupParticipants.containsKey(message.senderId)) {
                  senderInfo = _groupParticipants[message.senderId];
                } else if (message.senderId == _currentUserId) {
                  senderInfo = {
                    'id': _currentUserId,
                    'name': _currentUserInfo?.name ?? 'Me',
                    'avatar': _currentUserInfo?.avatar,
                  };
                } else {
                  senderInfo = {
                    'id': message.senderId,
                    'name': 'Member #${message.senderId}',
                    'avatar': null,
                  };
                  _loadUserInfo(message.senderId);
                }
              }

              return Stack(
                children: [
                  MessageBubble(
                    message: message,
                    isMe: isFromCurrentUser,
                    isSequential: isSequential,
                    userAvatar:
                        isFromCurrentUser
                            ? {
                              'avatar': _currentUserInfo?.avatar,
                              'name': _currentUserInfo?.name ?? 'Me',
                            }
                            : widget.isGroup && senderInfo != null
                            ? senderInfo
                            : {
                              'avatar': widget.receiverUser['avatar'],
                              'name': widget.receiverUser['name'],
                            },
                    onLongPress: () => _showMessageOptions(message),
                    isGroup: widget.isGroup,
                    senderInfo: senderInfo,
                  ),

                  // Pin icon
                  if (isPinned)
                    Positioned(
                      top: 2,
                      right: isFromCurrentUser ? 4 : null,
                      left: isFromCurrentUser ? null : 4,
                      child: GestureDetector(
                        onTap: () {
                          final pinnedMessage = _pinnedMessages.firstWhere(
                            (m) => m.id == message.id,
                            orElse: () => message,
                          );
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(
                                'Ghim bởi: ${pinnedMessage.pinnedBy?.name ?? 'Unknown'}',
                                style: TextStyle(fontSize: 14),
                              ),
                              duration: Duration(seconds: 2),
                            ),
                          );
                        },
                        child: Container(
                          padding: EdgeInsets.all(2),
                          decoration: BoxDecoration(
                            color:
                                Theme.of(context).colorScheme.primaryContainer,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Icon(
                            Icons.push_pin,
                            size: 12,
                            color: Theme.of(context).colorScheme.primary,
                          ),
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ),

        // Typing indicator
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

        // Scroll to bottom button
        _buildScrollToBottomButton(),
      ],
    );
  }

  Future<void> _loadUserInfo(int userId) async {
    // Skip if info already exists
    if (_groupParticipants.containsKey(userId)) return;

    try {
      final userInfo = await _userService.getUserById(userId);
      if (userInfo != null && mounted) {
        setState(() {
          _groupParticipants[userId] = {
            'id': userId,
            'name': userInfo.name,
            'avatar': userInfo.avatar,
          };
        });

        // Save participant info to storage
        _saveGroupParticipantsToCache();
      }
    } catch (e) {
      print('Could not load user info #$userId: $e');
    }
  }

  Future<void> _saveGroupParticipantsToCache() async {
    if (!widget.isGroup || _groupParticipants.isEmpty) return;

    try {
      final groupKey = 'group_participants_${widget.conversationId}';
      final participantsJson = jsonEncode(_groupParticipants);
      await _saveParticipantsToStorage(groupKey, participantsJson);
    } catch (e) {
      print('Could not save group participants: $e');
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_handleScroll);

    _socketService?.disconnect();
    _scrollController.dispose();
    _connectionStatusTimer?.cancel();

    // Hủy đăng ký lắng nghe sự kiện tin nhắn ghim
    _socketService?.stopListeningToPinnedMessageEvents();

    super.dispose();
  }

  // Xử lý khi có tin nhắn mới được ghim
  void _handleNewPinnedMessage(MessageModel pinnedMessage) {
    if (pinnedMessage.conversationId == widget.conversationId) {
      setState(() {
        // Cập nhật trong danh sách tin nhắn ghim
        final existingIndex = _pinnedMessages.indexWhere(
          (p) => p.id == pinnedMessage.id,
        );
        if (existingIndex >= 0) {
          _pinnedMessages[existingIndex] = pinnedMessage;
        } else {
          _pinnedMessages.add(pinnedMessage);
        }
        _currentPinnedMessage = pinnedMessage;

        // Cập nhật trong danh sách tin nhắn chính (với thuộc tính isPinned)
        final messageIndex = messages.indexWhere(
          (m) => m.id == pinnedMessage.id,
        );
        if (messageIndex >= 0) {
          // Cập nhật tin nhắn trong danh sách chính nếu cần
          // Ví dụ: messages[messageIndex] = messages[messageIndex].copyWith(isPinned: true);
          // Hoặc đơn giản là gọi setState để render lại
        }
      });
    }
  }

  // Cập nhật _handleMessageUnpinned
  void _handleMessageUnpinned(int pinnedMessageId) {
    setState(() {
      _pinnedMessages.removeWhere((msg) => msg.id == pinnedMessageId);

      if (_currentPinnedMessage?.id == pinnedMessageId) {
        _currentPinnedMessage =
            _pinnedMessages.isNotEmpty ? _pinnedMessages.last : null;
      }

      // Cập nhật trong danh sách tin nhắn chính
      final messageIndex = messages.indexWhere((m) => m.id == pinnedMessageId);
      if (messageIndex >= 0) {
        // Cập nhật tin nhắn trong danh sách chính nếu cần
        // Ví dụ: messages[messageIndex] = messages[messageIndex].copyWith(isPinned: false);
        // Hoặc đơn giản là gọi setState để render lại
      }
    });
  }

  // Tải danh sách tin nhắn ghim
  Future<void> _loadPinnedMessages() async {
    try {
      print(
        'DEBUG - Bắt đầu tải tin nhắn ghim cho cuộc trò chuyện ${widget.conversationId}',
      );

      final messages = await _messageService.getPinnedMessages(
        widget.conversationId,
      );

      print('DEBUG - Đã tải ${messages.length} tin nhắn ghim');
      for (var msg in messages) {
        print('DEBUG - Tin nhắn ghim: ID=${msg.id}, Content=${msg.content}');
      }

      setState(() {
        _pinnedMessages = messages;
        _currentPinnedMessage = messages.isNotEmpty ? messages.last : null;
      });

      print(
        'DEBUG - Đã cập nhật state với ${_pinnedMessages.length} tin nhắn ghim',
      );
    } catch (e) {
      print('Error loading pinned messages: $e');
    }
  }

  // Mở màn hình xem tất cả tin nhắn ghim
  void _viewAllPinnedMessages() {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder:
            (context) =>
                PinnedMessagesScreen(conversationId: widget.conversationId),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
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
          IconButton(
            icon: Icon(Icons.push_pin),
            onPressed:
                _pinnedMessages.isNotEmpty ? _viewAllPinnedMessages : null,
          ),
        ],
      ),
      backgroundColor: Theme.of(context).colorScheme.background,
      resizeToAvoidBottomInset: true,
      body: SafeArea(
        child: Column(
          children: [
            // Banner tin nhắn ghim nếu có
            if (_currentPinnedMessage != null)
              PinnedMessageBanner(
                pinnedMessage: _currentPinnedMessage!,
                onDismiss: _unpinCurrentMessage,
                onTap: _viewAllPinnedMessages,
                canUnpin: true,
              ),

            // Danh sách tin nhắn
            Expanded(
              child:
                  isLoading
                      ? Center(
                        child: CircularProgressIndicator(
                          color: Theme.of(context).colorScheme.primary,
                        ),
                      )
                      : Stack(
                        children: [
                          _buildMessageList(),
                          _buildScrollToBottomButton(),
                        ],
                      ),
            ),

            // Trạng thái đang nhập
            _buildTypingIndicator(),

            const Divider(height: 1, thickness: 0.5),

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
      SnackBar(
        content: Text('Đã sao chép tin nhắn'),
        behavior: SnackBarBehavior.floating,
        duration: Duration(seconds: 2),
      ),
    );
  }

  Future<void> _deleteMessage(MessageModel message) async {
    try {
      bool success = false;
      bool isSender =
          message.senderId == _currentUserId ||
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
          const SnackBar(
            content: Text('Đã xóa tin nhắn'),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } catch (e) {
      print('Error deleting message: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Không thể xóa tin nhắn'),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    }
  }

  Future<void> _unsendMessage(MessageModel message) async {
    try {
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

      final success = await _messageService.unsendMessage(
        message.id,
        conversationId: widget.conversationId,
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
          const SnackBar(
            content: Text('Đã thu hồi tin nhắn'),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } catch (e) {
      print('Error unsending message: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Could not unsend message'),
            behavior: SnackBarBehavior.floating,
          ),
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
      print('Error loading conversations: $e');
      return [];
    }
  }

  Future<void> _forwardMessage(MessageModel message) async {
    try {
      // Show processing notification
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Row(
            children: [
              SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: Colors.white,
                ),
              ),
              SizedBox(width: 12),
              Text('Preparing to forward...'),
            ],
          ),
          duration: Duration(seconds: 1),
          behavior: SnackBarBehavior.floating,
        ),
      );

      final conversations = await _getMyConversations();
      if (!mounted) return;

      final selectedConversation = await showDialog<Map<String, dynamic>>(
        context: context,
        builder:
            (context) => ForwardMessageDialog(conversations: conversations),
      );

      if (selectedConversation == null) return;

      // Show forwarding notification
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Row(
            children: [
              SizedBox(
                width: 16,
                height: 16,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: Colors.white,
                ),
              ),
              SizedBox(width: 12),
              Text('Forwarding...'),
            ],
          ),
          duration: Duration(seconds: 1),
          behavior: SnackBarBehavior.floating,
        ),
      );

      // Get target conversation ID
      final targetConversationId = selectedConversation['id'];

      // Forward message via API
      final forwardedMessage = await _messageService.forwardMessage(
        messageId: message.id,
        conversationId: targetConversationId,
      );

      // Emit socket event
      if (_socketService != null &&
          _socketService!.isConnected &&
          forwardedMessage != null) {
        await _socketService!.forwardMessage(
          messageId: message.id,
          sourceConversationId: widget.conversationId,
          targetConversationId: targetConversationId,
          messageData: forwardedMessage,
        );

        // Emit global event to ensure all clients receive it
        _socketService!.emitEvent('global:message:forward', {
          'messageId': message.id,
          'sourceConversationId': widget.conversationId,
          'targetConversationId': targetConversationId,
          'message': forwardedMessage,
          'timestamp': DateTime.now().toIso8601String(),
        });
      }

      if (forwardedMessage != null && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Row(
              children: [
                Icon(Icons.check_circle, color: Colors.white, size: 18),
                SizedBox(width: 8),
                Text('Đã chuyển tiếp tin nhắn'),
              ],
            ),
            behavior: SnackBarBehavior.floating,
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (e) {
      print('Error forwarding message: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Could not forward message'),
            behavior: SnackBarBehavior.floating,
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  void _initializePinnedMessageListeners() {
    if (_socketService == null) return;

    // Đăng ký lắng nghe sự kiện pin và unpin
    _socketService!.listenToPinnedMessageEvents(
      (pinnedData) => _handlePinMessageEvent(pinnedData),
      (unpinnedData) => _handleUnpinMessageEvent(unpinnedData),
    );
  }

  void _handlePinMessageEvent(Map<String, dynamic> pinnedData) {
    if (!mounted) return;

    try {
      // Kiểm tra xem tin nhắn này có thuộc cuộc trò chuyện hiện tại không
      final int? conversationId =
          pinnedData['conversationId'] ?? pinnedData['conversation_id'];
      if (conversationId != widget.conversationId) return;

      // Lấy message ID
      final int? messageId =
          pinnedData['messageId'] ??
          pinnedData['message_id'] ??
          pinnedData['id'];
      if (messageId == null) return;

      print(
        'DEBUG - Nhận sự kiện pin tin nhắn: ID=$messageId trong conversation $conversationId',
      );

      // Tìm tin nhắn trong danh sách tin nhắn hiện tại
      final existingIndex = messages.indexWhere((msg) => msg.id == messageId);
      if (existingIndex < 0) {
        print('DEBUG - Không tìm thấy tin nhắn ID=$messageId để ghim');
        return;
      }

      // Nếu có thông tin đầy đủ về tin nhắn đã ghim
      if (pinnedData['message'] != null) {
        final pinnedMessage = MessageModel.fromMap(pinnedData['message']);
        _handleNewPinnedMessage(pinnedMessage);
      } else {
        // Nếu không, tạo thông tin ghim từ tin nhắn hiện có
        final message = messages[existingIndex];

        // Lấy thông tin người ghim
        int? pinnedById =
            pinnedData['pinnedById'] ??
            pinnedData['pinned_by_id'] ??
            pinnedData['userId'];

        // Tạo một UserModel tối thiểu cho pinnedBy nếu chỉ có ID
        UserModel? pinnedByUser;
        if (pinnedById != null) {
          // Nếu người ghim là người dùng hiện tại
          if (pinnedById == _currentUserId) {
            pinnedByUser = _currentUserInfo;
          }
          // Nếu là người nhận tin nhắn
          else if (pinnedById == widget.receiverUser['id']) {
            pinnedByUser = UserModel(
              id: widget.receiverUser['id'],
              name: widget.receiverUser['name'] ?? 'Unknown',
              email: widget.receiverUser['email'] ?? '',
              avatar: widget.receiverUser['avatar'],
              phoneNumber: widget.receiverUser['phoneNumber'] ?? '',
              bio: null,
              createdAt: DateTime.now(),
              updatedAt: DateTime.now(),
              isActive: widget.receiverUser['isActive'] ?? false,
              isVerified: widget.receiverUser['isVerified'] ?? false,
            );
          }
        }

        // Tạo bản sao của tin nhắn với thuộc tính isPinned = true
        final pinnedMessage = message.copyWith(
          isPinned: true,
          pinnedAt: DateTime.now(),
          pinnedBy: pinnedByUser,
        );

        _handleNewPinnedMessage(pinnedMessage);
      }
    } catch (e) {
      print('Lỗi xử lý sự kiện pin tin nhắn: $e');
    }
  }

  // Xử lý sự kiện unpin tin nhắn
  void _handleUnpinMessageEvent(Map<String, dynamic> unpinnedData) {
    if (!mounted) return;

    try {
      // Kiểm tra xem tin nhắn này có thuộc cuộc trò chuyện hiện tại không
      final int? conversationId =
          unpinnedData['conversationId'] ?? unpinnedData['conversation_id'];
      if (conversationId != widget.conversationId) return;

      // Lấy message ID
      final int? messageId =
          unpinnedData['messageId'] ??
          unpinnedData['message_id'] ??
          unpinnedData['id'];
      if (messageId == null) return;

      print('DEBUG - Nhận sự kiện unpin tin nhắn: ID=$messageId');

      // Xử lý sự kiện unpin
      _handleMessageUnpinned(messageId);
    } catch (e) {
      print('Lỗi xử lý sự kiện unpin tin nhắn: $e');
    }
  }

  Future<void> _pinMessage(MessageModel message) async {
    try {
      // Gọi API để ghim tin nhắn
      print('Bắt đầu ghim tin nhắn: ${message.id}');
      final pinned = await _messageService.pinMessage(messageId: message.id);

      if (pinned != null) {
        print('Ghim tin nhắn thành công');
        setState(() {
          // Kiểm tra xem tin nhắn đã có trong danh sách chưa
          final existingIndex = _pinnedMessages.indexWhere(
            (p) => p.id == message.id,
          );
          if (existingIndex >= 0) {
            _pinnedMessages[existingIndex] = pinned;
          } else {
            _pinnedMessages.add(pinned);
          }
          _currentPinnedMessage = pinned;
        });

        // Gửi thông báo qua socket
        if (_socketService != null && _socketService!.isConnected) {
          _socketService!.sendPinMessageEvent(
            message.id,
            widget.conversationId,
          );
        }

        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Đã ghim tin nhắn')));
      } else {
        // Xử lý lỗi
      }
    } catch (e) {
      print('Lỗi ghim tin nhắn: $e');
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể ghim tin nhắn: $e')));
    }
  }

  // Cập nhật _unpinCurrentMessage để gửi thông báo qua socket
  Future<void> _unpinCurrentMessage() async {
    if (_currentPinnedMessage == null) return;

    try {
      final success = await _messageService.unpinMessage(
        messageId: _currentPinnedMessage!.id,
      );

      if (success) {
        final pinnedMessageId = _currentPinnedMessage!.id;

        setState(() {
          _pinnedMessages.removeWhere((msg) => msg.id == pinnedMessageId);
          _currentPinnedMessage =
              _pinnedMessages.isNotEmpty ? _pinnedMessages.last : null;
        });

        // Gửi thông báo qua socket
        if (_socketService != null && _socketService!.isConnected) {
          _socketService!.sendUnpinMessageEvent(
            pinnedMessageId,
            widget.conversationId,
          );
        }
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Không thể hủy ghim tin nhắn: $e')),
      );
    }
  }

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
            onPin: () => _pinMessage(message),
          ),
    );
  }

  Future<void> _loadGroupParticipants() async {
    try {
      print("Loading group participants...");
      final conversation = await _conversationService.getConversationById(
        widget.conversationId,
      );
      if (conversation == null || !mounted) return;

      // Process participant info
      final Map<int, Map<String, dynamic>> participants = {};

      // Case 1: Standard participants structure
      if (conversation['participants'] != null &&
          conversation['participants'] is List) {
        for (var participant in conversation['participants']) {
          // When user is a child object in participant
          if (participant is Map && participant['user'] != null) {
            final user = participant['user'];
            if (user is Map) {
              int userId = user['id'];
              participants[userId] = {
                'id': userId,
                'name': user['name'] ?? 'Unknown',
                'avatar': user['avatar'],
              };
            }
          }
          // When participant is the user
          else if (participant is Map && participant['id'] != null) {
            int userId = participant['id'];
            participants[userId] = {
              'id': userId,
              'name': participant['name'] ?? 'Unknown',
              'avatar': participant['avatar'],
            };
          }
        }
      }

      // Case 2: Check members field
      if (conversation['members'] != null &&
          conversation['members'] is List &&
          participants.isEmpty) {
        for (var member in conversation['members']) {
          if (member is Map && member['id'] != null) {
            int userId = member['id'];
            participants[userId] = {
              'id': userId,
              'name': member['name'] ?? 'Unknown',
              'avatar': member['avatar'],
            };
          }
        }
      }

      // Add current user if not in list
      if (_currentUserId != null && !participants.containsKey(_currentUserId)) {
        participants[_currentUserId!] = {
          'id': _currentUserId!,
          'name': _currentUserInfo?.name ?? 'Me',
          'avatar': _currentUserInfo?.avatar,
        };
      }

      print("Found ${participants.length} members in group");

      // Save member info and update UI
      if (mounted) {
        setState(() {
          _groupParticipants = participants;
        });
      }

      // Save to cache for future use
      await _saveParticipantsToStorage(
        'group_participants_${widget.conversationId}',
        jsonEncode(participants),
      );
    } catch (e) {
      print('Error loading group participants: $e');
      // Try to load from cache if API fails
      await _loadParticipantsFromStorage();
    }
  }

  Future<void> _saveParticipantsToStorage(String key, String data) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(key, data);
    } catch (e) {
      print('Error saving data: $e');
    }
  }

  Future<void> _loadParticipantsFromStorage() async {
    try {
      final groupKey = 'group_participants_${widget.conversationId}';
      final prefs = await SharedPreferences.getInstance();
      final participantsJson = prefs.getString(groupKey);

      if (participantsJson != null && participantsJson.isNotEmpty) {
        final decoded = jsonDecode(participantsJson);

        if (decoded is Map) {
          final Map<int, Map<String, dynamic>> participants = {};
          decoded.forEach((key, value) {
            if (value is Map) {
              final userId = int.tryParse(key) ?? 0;
              if (userId > 0) {
                participants[userId] = Map<String, dynamic>.from(value);
              }
            }
          });

          if (participants.isNotEmpty && mounted) {
            setState(() {
              _groupParticipants = participants;
            });
            print('Loaded ${participants.length} group members from cache');
          }
        }
      }
    } catch (e) {
      print('Error loading data from cache: $e');
    }
  }
}
