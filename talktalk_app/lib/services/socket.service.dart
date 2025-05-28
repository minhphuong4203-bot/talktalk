import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:socket_io_client/socket_io_client.dart' as IO;
import 'dart:async';
import 'dart:convert';

import 'package:talktalk_app/models/message.model.dart';

typedef MessageCallback = void Function(Map<String, dynamic> data);

class SocketService {
  late IO.Socket socket;
  final String? token;
  bool _isConnected = false;
  int? _authenticatedUserId;

  // Stream Controllers
  static final StreamController<Map<String, dynamic>> _messageStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>>
  _messageTypingStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>>
  _messagesReadStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>>
  _friendRequestStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>>
  _friendAcceptedStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>>
  _conversationCreatedStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>>
  _conversationUpdatedStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>>
  _groupCreatedStreamController =
      StreamController<Map<String, dynamic>>.broadcast();

  // Thêm map lưu trữ các stream controller
  static final Map<String, StreamController<Map<String, dynamic>>>
  _messageStreamControllers = {};

  // Stream getters
  static Stream<Map<String, dynamic>> get messageStream =>
      _messageStreamController.stream;
  static Stream<Map<String, dynamic>> get friendRequestStream =>
      _friendRequestStreamController.stream;
  static Stream<Map<String, dynamic>> get friendAcceptedStream =>
      _friendAcceptedStreamController.stream;
  static Stream<Map<String, dynamic>> get conversationCreatedStream =>
      _conversationCreatedStreamController.stream;
  static Stream<Map<String, dynamic>> get conversationUpdatedStream =>
      _conversationUpdatedStreamController.stream;
  static Stream<Map<String, dynamic>> get groupCreatedStream =>
      _groupCreatedStreamController.stream;

  // Thêm getter cho stream tin nhắn bị thu hồi
  static Stream<Map<String, dynamic>> get messageUnsentStream =>
      _messageStreamControllers['message:unsent']?.stream ??
      Stream<Map<String, dynamic>>.empty();

  // Thêm getter cho stream tin nhắn được chuyển tiếp
  static Stream<Map<String, dynamic>> get messageForwardedStream =>
      _messageStreamControllers['message:forwarded']?.stream ??
      Stream<Map<String, dynamic>>.empty();

  // Properties
  bool get isConnected => _isConnected;
  int? get authenticatedUserId => _authenticatedUserId;

  // Singleton pattern
  static SocketService? _instance;
  static SocketService get instance => _instance!;

  SocketService({this.token}) {
    _instance = this;
    _initialize();
  }

  void _initialize() {
    final socketUrl = dotenv.env['SOCKET_BASE_URL'];
    if (socketUrl == null) {
      throw Exception('SOCKET_BASE_URL not set in .env');
    }

    // Create socket with optimized configuration
    socket = IO.io(socketUrl, {
      'transports': ['websocket', 'polling'],
      'autoConnect': false,
      'reconnection': true,
      'reconnectionDelay': 1000,
      'reconnectionAttempts': 10,
      'reconnectionDelayMax': 5000,
      'timeout': 20000,
      'forceNew': true,
      'multiplex': false,
      'extraHeaders': token != null ? {'Authorization': 'Bearer $token'} : {},
    });

    _setupSocketListeners();
  }

  void _setupSocketListeners() {
    // Connection events
    socket.onConnect((_) {
      _isConnected = true;

      if (token != null) {
        socket.emit('authenticate', {'token': token});
      }
    });

    socket.onConnectError((error) {
      _isConnected = false;
      Future.delayed(Duration(seconds: 3), () {
        if (!socket.connected) socket.connect();
      });
    });

    socket.onDisconnect((_) {
      _isConnected = false;
      Future.delayed(Duration(seconds: 2), () {
        if (!socket.connected) socket.connect();
      });
    });

    socket.on('authenticated', (data) {
      if (data is Map && data['userId'] != null) {
        _authenticatedUserId = data['userId'];
      }
    });

    // Message events
    _setupMessageListeners();

    // Friend request events
    _setupFriendRequestListeners();

    // Conversation events
    _setupConversationListeners();
  }

  void _setupMessageListeners() {
    // Message received event
    socket.on('message:received', (data) {
      try {
        Map<String, dynamic> messageData = _parseData(data);
        _messageStreamController.add(messageData);
      } catch (e) {
        print('Lỗi xử lý message:received: $e');
      }
    });

    // Message sent event
    socket.on('message:sent', (data) {
      try {
        Map<String, dynamic> messageData = _parseData(data);
        _messageStreamController.add(messageData);

        _conversationUpdatedStreamController.add({
          'conversationId': messageData['conversationId'],
          'lastMessage': messageData,
          'type': 'message_sent',
        });
      } catch (e) {
        print('Lỗi xử lý message:sent: $e');
      }
    });

    // Typing event
    socket.on('typing', (data) {
      try {
        Map<String, dynamic> typingData = _parseData(data);
        _messageTypingStreamController.add(typingData);
      } catch (e) {
        print('Lỗi xử lý typing: $e');
      }
    });

    // Messages read event
    socket.on('messages:read', (data) {
      try {
        Map<String, dynamic> readData = _parseData(data);
        _messagesReadStreamController.add(readData);
      } catch (e) {
        print('Lỗi xử lý messages:read: $e');
      }
    });

    // Message unsent event
    socket.on('message:unsent', (data) {
      try {
        Map<String, dynamic> unsendData = _parseData(data);

        // Tạo stream controller cho sự kiện tin nhắn bị thu hồi nếu chưa có
        if (!_messageStreamControllers.containsKey('message:unsent')) {
          _messageStreamControllers['message:unsent'] =
              StreamController<Map<String, dynamic>>.broadcast();
        }

        // Phát sự kiện qua stream
        _messageStreamControllers['message:unsent']?.add(unsendData);

        // Thông báo chung cho stream message
        _messageStreamController.add({...unsendData, 'type': 'message:unsent'});
      } catch (e) {
        print('Lỗi xử lý message:unsent: $e');
      }
    });

    // Thêm listener cho sự kiện tin nhắn chuyển tiếp
    socket.on('message:forwarded', (data) {
      try {
        Map<String, dynamic> forwardData = _parseData(data);

        // Tạo stream controller cho sự kiện tin nhắn được chuyển tiếp nếu chưa có
        if (!_messageStreamControllers.containsKey('message:forwarded')) {
          _messageStreamControllers['message:forwarded'] =
              StreamController<Map<String, dynamic>>.broadcast();
        }

        // Phát sự kiện qua stream
        _messageStreamControllers['message:forwarded']?.add(forwardData);

        // Thông báo chung cho stream message
        _messageStreamController.add({
          ...forwardData,
          'type': 'message:forwarded',
        });
      } catch (e) {
        print('Lỗi xử lý message:forwarded: $e');
      }
    });

    // Thêm nữa cho sự kiện tương tự
    final forwardEvents = ['global:message:forward', 'message:forward'];
    for (final event in forwardEvents) {
      socket.on(event, (data) {
        try {
          Map<String, dynamic> forwardData = _parseData(data);

          // Tạo stream controller cho sự kiện tin nhắn được chuyển tiếp nếu chưa có
          if (!_messageStreamControllers.containsKey('message:forwarded')) {
            _messageStreamControllers['message:forwarded'] =
                StreamController<Map<String, dynamic>>.broadcast();
          }

          // Phát sự kiện qua stream
          _messageStreamControllers['message:forwarded']?.add(forwardData);

          // Thông báo chung cho stream message
          _messageStreamController.add({
            ...forwardData,
            'type': 'message:forwarded',
          });
        } catch (e) {
          print('Lỗi xử lý $event: $e');
        }
      });
    }
  }

  void _setupFriendRequestListeners() {
    socket.on('friend:request', (data) {
      try {
        Map<String, dynamic> requestData = _parseData(data);
        _friendRequestStreamController.add(requestData);
      } catch (e) {
        print('Lỗi xử lý friend:request: $e');
      }
    });

    socket.on('friend:request:accepted', (data) {
      try {
        Map<String, dynamic> acceptedData = _parseData(data);
        _friendAcceptedStreamController.add(acceptedData);
      } catch (e) {
        print('Lỗi xử lý friend:request:accepted: $e');
      }
    });
  }

  void _setupConversationListeners() {
    socket.on('conversation:updated', (data) {
      try {
        Map<String, dynamic> convData = _parseData(data);
        _conversationUpdatedStreamController.add(convData);
      } catch (e) {
        print('Lỗi xử lý conversation:updated: $e');
      }
    });

    socket.on('conversation:created', (data) {
      try {
        Map<String, dynamic> convData = _parseData(data);
        _conversationCreatedStreamController.add(convData);
      } catch (e) {
        print('Lỗi xử lý conversation:created: $e');
      }
    });

    // Thêm listener cho các sự kiện tạo nhóm mới
    final groupEvents = ['group:created', 'global:conversation:created'];
    for (final event in groupEvents) {
      socket.on(event, (data) {
        try {
          Map<String, dynamic> groupData = _parseData(data);
          _groupCreatedStreamController.add(groupData);

          // Cũng thêm vào conversation created stream để đảm bảo các listener khác nhận được
          _conversationCreatedStreamController.add(groupData);
        } catch (e) {
          print('Lỗi xử lý $event: $e');
        }
      });
    }
  }

  // Helper method to parse socket data
  Map<String, dynamic> _parseData(dynamic data) {
    if (data is Map) {
      return Map<String, dynamic>.from(data);
    } else if (data is String) {
      try {
        return jsonDecode(data);
      } catch (e) {
        print('Lỗi parse dữ liệu socket: $e');
        throw e;
      }
    }
    print('Dữ liệu không hợp lệ: $data');
    throw FormatException('Dữ liệu socket không hợp lệ');
  }

  // Connection methods
  Future<bool> connect() async {
    if (!socket.connected) {
      try {
        socket.connect();

        final completer = Completer<bool>();

        socket.once('connect', (_) {
          _isConnected = true;

          if (token != null && token!.isNotEmpty) {
            socket.emit('authenticate', {'token': token});
          }

          if (!completer.isCompleted) completer.complete(true);
        });

        socket.once('connect_error', (error) {
          if (!completer.isCompleted) completer.complete(false);
        });

        Timer(Duration(seconds: 10), () {
          if (!completer.isCompleted) completer.complete(false);
        });

        return await completer.future;
      } catch (e) {
        print('Lỗi kết nối socket: $e');
        return false;
      }
    }
    return true;
  }

  void disconnect() {
    if (socket.connected) {
      socket.disconnect();
      _isConnected = false;
    }
  }

  // Message methods
  Future<void> sendMessage({
    required int receiverId,
    required String content,
    required int conversationId,
  }) async {
    await ensureConnection();

    if (socket.connected) {
      try {
        socket.emit('message:send', {
          'receiverId': receiverId,
          'content': content,
          'conversationId': conversationId,
        });

        // Cập nhật cuộc trò chuyện
        socket.emit('conversation:updated', {
          'conversationId': conversationId,
          'lastMessage': {
            'content': content,
            'senderId': _authenticatedUserId,
            'createdAt': DateTime.now().toIso8601String(),
          },
        });
      } catch (e) {
        print('Lỗi gửi tin nhắn qua socket: $e');
      }
    }
  }

  void sendReadStatus(int conversationId) {
    if (!socket.connected) socket.connect();
    socket.emit('messages:read', {'conversationId': conversationId});
  }

  void sendTypingStatus({
    required int conversationId,
    required int receiverId,
    required bool isTyping,
  }) {
    if (!socket.connected) return;

    socket.emit('typing', {
      'conversationId': conversationId,
      'receiverId': receiverId,
      'isTyping': isTyping,
    });
  }

  void joinConversation(int conversationId) {
    if (!socket.connected) socket.connect();

    // Tham gia cuộc trò chuyện với nhiều định dạng khác nhau để tương thích
    socket.emit('conversation:join', {'conversationId': conversationId});
    socket.emit('join', {'room': 'conversation:$conversationId'});
    socket.emit('join', 'conversation:$conversationId');
    socket.emit('join:room', conversationId.toString());
  }

  // Friend request methods
  void sendFriendRequest(int receiverId) {
    if (!socket.connected) socket.connect();
    socket.emit('friend:request:send', {'receiverId': receiverId});
  }

  void acceptFriendRequest(int requestId) {
    if (!socket.connected) socket.connect();
    socket.emit('friend:request:accept', {
      'requestId': requestId,
      'status': 'ACCEPTED',
    });
  }

  void rejectFriendRequest(int requestId) {
    if (!socket.connected) socket.connect();
    socket.emit('friend:request:reject', {
      'requestId': requestId,
      'status': 'REJECTED',
    });
  }

  void cancelFriendRequest(int requestId) {
    if (!socket.connected) socket.connect();
    socket.emit('friend:request:cancel', {'requestId': requestId});
  }

  void unfriend(int friendId) {
    if (!socket.connected) socket.connect();
    socket.emit('friend:unfriend', {'friendId': friendId});
  }

  // Connection helpers
  Future<bool> ensureConnection() async {
    if (!socket.connected) {
      try {
        socket.connect();
        int attempts = 0;
        while (!socket.connected && attempts < 10) {
          await Future.delayed(Duration(milliseconds: 300));
          attempts++;
        }

        if (socket.connected) {
          if (token != null) {
            socket.emit('authenticate', {'token': token});
            await Future.delayed(Duration(milliseconds: 300));
          }
          return true;
        } else {
          return false;
        }
      } catch (e) {
        print('Lỗi kết nối socket: $e');
        return false;
      }
    }
    return true;
  }

  // Event emitters and listeners
  void listenToEvent(String eventName, Function(dynamic) callback) {
    socket.on(eventName, (data) {
      callback(data);
    });
  }

  void emitEvent(String eventName, Map<String, dynamic> data) {
    if (!socket.connected) socket.connect();
    socket.emit(eventName, data);
  }

  Future<void> keepAlive() async {
    if (!socket.connected) {
      await connect();
      return;
    }
    socket.emit('ping', {'timestamp': DateTime.now().millisecondsSinceEpoch});
  }

  void broadcastNewMessage(Map<String, dynamic> messageData) {
    if (!socket.connected) return;
    socket.emit('global:message:new', messageData);
  }

  // Callback registration methods
  void onMessageReceived(MessageCallback callback) {
    socket.on('message:received', (data) {
      try {
        callback(_parseData(data));
      } catch (e) {
        print('Lỗi xử lý callback message:received: $e');
      }
    });
  }

  void onMessageSent(MessageCallback callback) {
    socket.on('message:sent', (data) {
      try {
        callback(_parseData(data));
      } catch (e) {
        print('Lỗi xử lý callback message:sent: $e');
      }
    });
  }

  void onTypingEvent(MessageCallback callback) {
    socket.on('typing', (data) {
      try {
        callback(_parseData(data));
      } catch (e) {
        print('Lỗi xử lý callback typing: $e');
      }
    });
  }

  void onMessagesRead(MessageCallback callback) {
    socket.on('messages:read', (data) {
      try {
        callback(_parseData(data));
      } catch (e) {
        print('Lỗi xử lý callback messages:read: $e');
      }
    });
  }

  void onConversationCreated(MessageCallback callback) {
    socket.on('conversation:created', (data) {
      try {
        callback(_parseData(data));
      } catch (e) {
        print('Lỗi xử lý callback conversation:created: $e');
      }
    });
  }

  void onConversationUpdated(MessageCallback callback) {
    socket.on('conversation:updated', (data) {
      try {
        callback(_parseData(data));
      } catch (e) {
        print('Lỗi xử lý callback conversation:updated: $e');
      }
    });
  }

  void onMessageUnsent(MessageCallback callback) {
    socket.on('message:unsent', (data) {
      try {
        callback(_parseData(data));
      } catch (e) {
        print('Lỗi xử lý callback message:unsent: $e');
      }
    });
  }

  void onMessageForwarded(MessageCallback callback) {
    final forwardEvents = [
      'message:forwarded',
      'message:forward',
      'global:message:forward',
      'global:message:forwarded',
    ];

    for (final event in forwardEvents) {
      socket.on(event, (data) {
        try {
          callback(_parseData(data));
        } catch (e) {
          print('Lỗi xử lý callback $event: $e');
        }
      });
    }
  }

  // Lấy ID người dùng hiện tại
  Future<int?> getAuthenticatedUserId() async {
    if (_authenticatedUserId != null) {
      return _authenticatedUserId;
    }

    final completer = Completer<int?>();

    Timer(Duration(seconds: 3), () {
      if (!completer.isCompleted) {
        completer.complete(null);
      }
    });

    socket.once('authenticated', (data) {
      if (data is Map && data['userId'] != null) {
        _authenticatedUserId = data['userId'];
        if (!completer.isCompleted) {
          completer.complete(_authenticatedUserId);
        }
      }
    });

    if (socket.connected && token != null) {
      socket.emit('authenticate', {'token': token});
    }

    return completer.future;
  }

  // Thêm phương thức để phát sự kiện thu hồi tin nhắn
  Future<void> unsendMessage(int messageId, int conversationId) async {
    await ensureConnection();

    if (socket.connected) {
      try {
        socket.emit('message:unsend', {
          'messageId': messageId,
          'conversationId': conversationId,
        });
      } catch (e) {
        print('Lỗi phát sự kiện thu hồi tin nhắn: $e');
      }
    }
  }

  Future<void> forwardMessage({
    required int messageId,
    required int sourceConversationId,
    required int targetConversationId,
    Map<String, dynamic>? messageData,
  }) async {
    await ensureConnection();

    if (socket.connected) {
      try {
        final data = {
          'messageId': messageId,
          'sourceConversationId': sourceConversationId,
          'targetConversationId': targetConversationId,
          'timestamp': DateTime.now().toIso8601String(),
        };

        if (messageData != null) {
          data['message'] = messageData;
        }

        socket.emit('message:forward', data);
        socket.emit('global:message:forward', data);
      } catch (e) {
        print('Lỗi phát sự kiện chuyển tiếp tin nhắn: $e');
      }
    }
  }

  // Thêm phương thức để phát sự kiện tạo nhóm
  Future<void> createGroupEvent(Map<String, dynamic> groupData) async {
    await ensureConnection();

    if (socket.connected) {
      try {
        socket.emit('group:created', groupData);
        socket.emit('global:conversation:created', groupData);
      } catch (e) {
        print('Lỗi phát sự kiện tạo nhóm: $e');
      }
    }
  }

  // Callback registration methods
  void onGroupCreated(MessageCallback callback) {
    final events = ['group:created', 'global:conversation:created'];
    for (final event in events) {
      socket.on(event, (data) {
        try {
          callback(_parseData(data));
        } catch (e) {
          print('Lỗi xử lý callback $event: $e');
        }
      });
    }
  }

  // Đăng ký lắng nghe sự kiện tin nhắn ghim mới
  void listenToPinnedMessageEvents(
    Function(Map<String, dynamic>) onPinned,
    Function(Map<String, dynamic>) onUnpinned,
  ) {
    // Lắng nghe nhiều event khác nhau vì hệ thống có thể sử dụng nhiều tên sự kiện
    final pinEvents = [
      'message:pin',
      'message:pinned',
      'message_pinned',
      'pin:message',
    ];
    final unpinEvents = [
      'message:unpin',
      'message:unpinned',
      'message_unpinned',
      'unpin:message',
    ];

    // Đăng ký lắng nghe nhiều event pin
    for (final event in pinEvents) {
      socket.on(event, (data) {
        try {
          final Map<String, dynamic> pinnedData = _parseData(data);
          print('DEBUG: Nhận sự kiện pin tin nhắn: $event - $pinnedData');
          onPinned(pinnedData);
        } catch (e) {
          print('Lỗi xử lý sự kiện $event: $e');
        }
      });
    }

    // Đăng ký lắng nghe nhiều event unpin
    for (final event in unpinEvents) {
      socket.on(event, (data) {
        try {
          final Map<String, dynamic> unpinnedData = _parseData(data);
          print('DEBUG: Nhận sự kiện unpin tin nhắn: $event - $unpinnedData');
          onUnpinned(unpinnedData);
        } catch (e) {
          print('Lỗi xử lý sự kiện $event: $e');
        }
      });
    }
  }

  // Hủy đăng ký lắng nghe sự kiện tin nhắn ghim
  void stopListeningToPinnedMessageEvents() {
    final pinEvents = [
      'message:pin',
      'message:pinned',
      'message_pinned',
      'pin:message',
    ];
    final unpinEvents = [
      'message:unpin',
      'message:unpinned',
      'message_unpinned',
      'unpin:message',
    ];

    for (final event in [...pinEvents, ...unpinEvents]) {
      socket.off(event);
    }
  }

  // Thêm phương thức để gửi sự kiện pin message
  void sendPinMessageEvent(int messageId, int conversationId) {
    if (!socket.connected) socket.connect();
    socket.emit('message:pin', {
      'messageId': messageId,
      'conversationId': conversationId,
      'pinnedAt': DateTime.now().toIso8601String(),
      'pinnedById': _authenticatedUserId,
    });
  }

  // Thêm phương thức để gửi sự kiện unpin message
  void sendUnpinMessageEvent(int messageId, int conversationId) {
    if (!socket.connected) socket.connect();
    socket.emit('message:unpin', {
      'messageId': messageId,
      'conversationId': conversationId,
      'unpinnedAt': DateTime.now().toIso8601String(),
      'unpinnedById': _authenticatedUserId,
    });
  }
}
