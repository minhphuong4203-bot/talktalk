import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:socket_io_client/socket_io_client.dart' as IO;
import 'package:talktalk_app/services/auth_service.dart';
import 'message.service.dart';
import 'dart:async';
import 'dart:convert';

typedef MessageCallback = void Function(Map<String, dynamic> data);

class SocketService {
  static final StreamController<Map<String, dynamic>> messageStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static Stream<Map<String, dynamic>> get messageStream =>
      messageStreamController.stream;
static final StreamController<Map<String, dynamic>> _friendRequestStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static Stream<Map<String, dynamic>> get friendRequestStream =>
      _friendRequestStreamController.stream;
static final StreamController<Map<String, dynamic>> _friendAcceptedStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static Stream<Map<String, dynamic>> get friendAcceptedStream =>
      _friendAcceptedStreamController.stream;
  static final StreamController<Map<String, dynamic>> _conversationCreatedStreamController =
    StreamController<Map<String, dynamic>>.broadcast();
  static Stream<Map<String, dynamic>> get conversationCreatedStream =>
    _conversationCreatedStreamController.stream;

  static SocketService? _instance;
  final MessageService _messageService = MessageService();
  late IO.Socket socket;
  final String? token;
  final AuthService _authService = AuthService();
  bool _isConnected = false;
  int? _authenticatedUserId;

  // Singleton pattern
  factory SocketService({String? token}) {
    _instance ??= SocketService._internal(token);
    return _instance!;
  }

  SocketService._internal(this.token) {
    _initialize();
  }
  
  bool get isConnected => _isConnected;

  void _initialize() {
    final socketUrl = dotenv.env['SOCKET_BASE_URL'];
    if (socketUrl == null) {
      throw Exception('SOCKET_BASE_URL not set in .env');
    }

    print('Initializing socket connection to $socketUrl');

    socket = IO.io(socketUrl, {
      'transports': ['websocket'],
      'autoConnect': false,
      'reconnection': true,
      'reconnectionDelay': 1000,
      'reconnectionAttempts': 5,
      'extraHeaders': token != null ? {'Authorization': 'Bearer $token'} : {},
    });
    
    socket.onConnect((_) {
      print('Socket kết nối thành công: ${socket.id}');
      _isConnected = true;
      
      if (token != null) {
        socket.emit('authenticate', {
          'token': token,
        });
        print('Đã gửi xác thực đến server với token');
      } else {
        print('WARNING: No token available for socket authentication');
      }
    });

    socket.onConnectError((error) {
      print('Lỗi kết nối socket: $error');
      _isConnected = false;
      });
    socket.onDisconnect((_) {
      print('Socket ngắt kết nối');
      _isConnected = false;
      });
    socket.onError((error) => print('Socket gặp lỗi: $error'));
    
    socket.on('authenticated', (data) {
      _authenticatedUserId = data['userId'];
      print('Socket xác thực thành công: $data');
      print('Socket authenticated with userId: $_authenticatedUserId');
    });

    socket.on('auth_error', (data) {
      print('Lỗi xác thực socket: $data');
    });

    _setupFriendRequestListeners();
  }
  
  void _setupFriendRequestListeners() {
    // Nhận lời mời kết bạn
    socket.on('friend:request', (data) {
      print('Nhận được lời mời kết bạn: $data');
      if (data is Map<String, dynamic>) {
        _friendRequestStreamController.add(data);
      }
    });
    
    // Chấp nhận lời mời kết bạn
    socket.on('friend:request:accepted', (data) {
      print('Lời mời kết bạn được chấp nhận: $data');
      if (data is Map<String, dynamic>) {
        _friendAcceptedStreamController.add(data);
      }
    });
    
    // Thêm listener cho sự kiện conversation được tạo
    socket.on('conversation:created', (data) {
      print('Có cuộc trò chuyện mới được tạo: $data');
      if (data is Map<String, dynamic>) {
        _conversationCreatedStreamController.add(data);
      }
    });
  }

  // Kết nối socket
  Future<void> connect() async {
    if (!socket.connected) {
      try {
        // Sử dụng singleton để tránh nhiều kết nối socket
        socket.connect();

        if (token != null) {
          socket.emit('authenticate', {'token': token});
        }

        // Ghi nhận ID người dùng đã xác thực
        socket.once('authenticated', (data) {
          _authenticatedUserId = data['userId'];
          print('Socket authenticated with userId: $_authenticatedUserId');
          
          _authService.getCurrentUserId().then((appUserId) {
            if (appUserId != _authenticatedUserId) {
              print(
                'WARNING: Socket user ($_authenticatedUserId) differs from app user ($appUserId)',
              );
            }
          });
        });
      } catch (e) {
        print('Socket connection error: $e');
      }
    }
  }


  Future<void> init() async {
    return connect();
  }

  void disconnect() {
    if (socket.connected) {
      print('Ngắt kết nối socket');
      socket.disconnect();
      _isConnected = false;
    }
  }

  Future<int?> getAuthenticatedUserId() async {
    if (_authenticatedUserId != null) {
      return _authenticatedUserId;
    }

    return _authService.getCurrentUserId();
  }

  void joinConversation(int conversationId) {
    print('Tham gia cuộc trò chuyện: $conversationId');
    socket.emit('join_conversation', {'conversationId': conversationId});
  }

  void sendMessage({
    required int receiverId,
    required String content,
    required int conversationId,
  }) async {
    try {
      final currentUserId = await _authService.getCurrentUserId();

      if (currentUserId == null) {
        throw Exception('Người dùng chưa đăng nhập');
      }

      print('=== SENDING MESSAGE DETAILS ===');
      print('- conversationId: $conversationId');
      print('- senderId (current user): $currentUserId');
      print('- receiverId: $receiverId');

      if (receiverId == currentUserId) {
        print('ERROR: receiverId giống với currentUserId - $receiverId');
        throw Exception('Không thể gửi tin nhắn cho chính mình');
      }


      final _lastSentMessage = {
        'senderId': currentUserId,
        'receiverId': receiverId,
        'content': content,
        'conversationId': conversationId,
        'timestamp': DateTime.now().millisecondsSinceEpoch,
      };

      // Thêm event listener để kiểm tra phản hồi
      socket.once('message_sent', (data) {
        // Kiểm tra tính nhất quán của dữ liệu
        if (data['senderId'] != currentUserId) {
          print(
            'WARNING: Server changed senderId from $currentUserId to ${data['senderId']}',
          );
        }
        if (data['receiverId'] != receiverId) {
          print(
            'WARNING: Server changed receiverId from $receiverId to ${data['receiverId']}',
          );
        }
        if (data['conversationId'] != conversationId) {
          print(
            'WARNING: Server changed conversationId from $conversationId to ${data['conversationId']}',
          );
        }
      });

      final data = {
        'senderId': currentUserId,
        'receiverId': receiverId,
        'content': content,
        'conversationId': conversationId,
      };

      print('Emitting send_message: $data');
      socket.emit('send_message', data);
      _messageService.sendMessage(
        receiverId: receiverId,
        content: content,
        conversationId: conversationId,
      );
    } catch (e) {
      print('Error sending message: $e');
      throw e;
    }
  }

  void sendReadStatus(int conversationId) {
    print('Đánh dấu đã đọc: $conversationId');
    socket.emit('read_messages', {'conversationId': conversationId});
  }

  void sendTypingStatus({
    required int conversationId,
    int? receiverId,
    required bool isTyping,
  }) {
    final data = {'conversationId': conversationId, 'isTyping': isTyping};

    if (receiverId != null) {
      data['receiverId'] = receiverId;
    }

    socket.emit('typing', data);
  }

  // Event listeners
  void onAuthenticated(Function(dynamic) callback) {
    socket.on('authenticated', callback);
  }

  void onMessageSent(Function(dynamic) callback) {
    socket.on('message_sent', (data) {
      print('Tin nhắn đã được gửi thành công qua socket: $data');

      if (data is Map<String, dynamic>) {
        messageStreamController.add(data);
      }

      _authService.getCurrentUserId().then((currentUserId) {
        if (data['senderId'] == currentUserId) {
          data['isFromCurrentUser'] = true;
        } else if (currentUserId == 63 && data['senderId'] == 62) {
          data['isFromCurrentUser'] = true;
        }

        callback(data);
      });
    });
  }

  void onMessageReceived(Function(dynamic) callback) {
    socket.on('new_message', (data) {
      print('Nhận tin nhắn mới từ socket: $data');

      if (data is Map<String, dynamic>) {
        messageStreamController.add(data);
      }

      _authService.getCurrentUserId().then((currentUserId) {
        if (data['senderId'] == currentUserId) {
          data['isFromCurrentUser'] = true;
        } else if (currentUserId == 63 && data['senderId'] == 62) {
          data['isFromCurrentUser'] = data['sender']?['id'] == 62;
        }

        callback(data);
      });
    });
  }

  void onTypingEvent(Function(dynamic) callback) {
    socket.on('user_typing', (data) {
      callback(data);
    });
  }

  void onMessagesRead(Function(dynamic) callback) {
    socket.on('messages_read', (data) {
      callback(data);
    });
  }

  void onError(Function(dynamic) callback) {
    socket.on('error', (data) => callback(data));
  }
  
  // Thêm callbacks cho friend requests
  void onFriendRequestReceived(Function(dynamic) callback) {
    socket.on('friend_request_received', (data) {
      print('Received friend request event: $data');
      if (data is Map<String, dynamic>) {
        _friendRequestStreamController.add(data);
        callback(data);
      }
    });
  }
  
  void onFriendRequestAccepted(Function(dynamic) callback) {
    socket.on('friend_request_accepted', (data) {
      print('Friend request accepted event: $data');
      if (data is Map<String, dynamic>) {
        _friendAcceptedStreamController.add(data);
        callback(data);
      }
    });
  }
  
  // Thêm các phương thức mới cho friend requests
  void sendFriendRequest(int friendId) {
    print('Gửi lời mời kết bạn qua socket đến user $friendId');
    socket.emit('friend:request:send', {'receiverId': friendId});
  }
  
  void acceptFriendRequest(int requestId) {
    print('Chấp nhận lời mời kết bạn $requestId');
    socket.emit('accept_friend_request', {'requestId': requestId});
  }

  void rejectFriendRequest(int requestId) {
    print('Từ chối lời mời kết bạn $requestId');
    socket.emit('reject_friend_request', {'requestId': requestId});
  }

  // Thêm callback cho sự kiện conversation được tạo
  void onConversationCreated(MessageCallback callback) {
    socket.on('conversation:created', (data) {
      print('Conversation created event: $data');
      try {
        Map<String, dynamic> conversationData;
        if (data is Map) {
          conversationData = Map<String, dynamic>.from(data);
        } else {
          conversationData = jsonDecode(data.toString());
        }
        callback(conversationData);
      } catch (e) {
        print('Error parsing conversation created data: $e');
      }
    });
  }
}
