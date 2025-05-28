import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:socket_io_client/socket_io_client.dart' as IO;
import 'package:talktalk_app/services/auth_service.dart';
import 'message.service.dart';
import 'dart:async';
import 'dart:convert';

typedef MessageCallback = void Function(Map<String, dynamic> data);

class SocketService {
  late IO.Socket socket;
  final String? token;
  bool _isConnected = false;
  int? _authenticatedUserId;

  // Thêm các StreamController cho các sự kiện khác nhau
  static final StreamController<Map<String, dynamic>> _messageStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>> _messageTypingStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>> _messagesReadStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>> _friendRequestStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>> _friendAcceptedStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>> _conversationCreatedStreamController =
      StreamController<Map<String, dynamic>>.broadcast();
  static final StreamController<Map<String, dynamic>> _conversationUpdatedStreamController =
      StreamController<Map<String, dynamic>>.broadcast();

  // Getter cho các stream
  static Stream<Map<String, dynamic>> get messageStream => _messageStreamController.stream;
  static Stream<Map<String, dynamic>> get friendRequestStream => _friendRequestStreamController.stream;
  static Stream<Map<String, dynamic>> get friendAcceptedStream => _friendAcceptedStreamController.stream;
  static Stream<Map<String, dynamic>> get conversationCreatedStream => _conversationCreatedStreamController.stream;
  static Stream<Map<String, dynamic>> get conversationUpdatedStream => _conversationUpdatedStreamController.stream;

  bool get isConnected => _isConnected;
  int? get authenticatedUserId => _authenticatedUserId;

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

    print('Initializing socket connection to $socketUrl');

    // Thêm tham số logging khi khởi tạo socket
    socket = IO.io(socketUrl, {
      'transports': ['websocket'],
      'autoConnect': false,
      'reconnection': true,
      'reconnectionDelay': 1000,
      'reconnectionDelayMax': 5000,
      'reconnectionAttempts': 10,
      'timeout': 20000,
      'forceNew': true,   // Đảm bảo luôn tạo kết nối mới
      'multiplex': false, // Tránh chia sẻ kết nối với các instance khác
      'extraHeaders': token != null ? {'Authorization': 'Bearer $token'} : {},
    });

    // Bật log chi tiết
    socket.on('connecting', (_) => print('Socket đang kết nối...'));
    socket.on('reconnect_failed', (_) => print('Socket không thể kết nối lại sau nhiều lần thử'));
    socket.on('reconnect_attempt', (attempt) => print('Socket đang thử kết nối lại lần $attempt'));

    // Thêm sự kiện gỡ lỗi
    socket.on('error', (error) => print('Socket error: $error'));
    socket.on('exception', (exception) => print('Socket exception: $exception'));

    _setupSocketListeners();
  }

  void _setupSocketListeners() {
    socket.onConnect((_) {
      print('Socket kết nối thành công: ${socket.id}');
      _isConnected = true;
      
      if (token != null) {
        socket.emit('authenticate', {'token': token});
        print('Đã gửi xác thực đến server với token');
      } else {
        print('WARNING: No token available for socket authentication');
      }
    });

    socket.onConnectError((error) {
      print('Lỗi kết nối socket: $error');
      _isConnected = false;
      Future.delayed(Duration(seconds: 3), () {
        if (!socket.connected) {
          print('Thử kết nối lại sau lỗi');
          socket.connect();
        }
      });
    });

    socket.onDisconnect((_) {
      print('Socket ngắt kết nối');
      _isConnected = false;
      Future.delayed(Duration(seconds: 2), () {
        if (!socket.connected) {
          print('Thử kết nối lại sau khi bị ngắt');
          socket.connect();
        }
      });
    });

    socket.on('authenticated', (data) {
      print('Socket authenticated with user ID: ${data['userId']}');
      _authenticatedUserId = data['userId'];
    });

    // Nhận tin nhắn mới từ server
    socket.on('message:received', (data) {
      print('Nhận được tin nhắn mới: $data');
      Map<String, dynamic> messageData;
      if (data is Map) {
        messageData = Map<String, dynamic>.from(data);
      } else {
        try {
          messageData = jsonDecode(data.toString());
        } catch (e) {
          print('Lỗi phân tích dữ liệu message:received: $e');
          return;
        }
      }
      
      // Phát tin nhắn qua stream để các màn hình khác nhau có thể lắng nghe
      _messageStreamController.add(messageData);
    });

    // Xử lý sự kiện tin nhắn đã gửi
    socket.on('message:sent', (data) {
      print('Tin nhắn đã được gửi thành công: $data');
      Map<String, dynamic> messageData;
      if (data is Map) {
        messageData = Map<String, dynamic>.from(data);
      } else {
        try {
          messageData = jsonDecode(data.toString());
        } catch (e) {
          print('Lỗi phân tích dữ liệu message:sent: $e');
          return;
        }
      }
      
      // Phát sự kiện tin nhắn đã gửi qua stream
      _messageStreamController.add(messageData);
      
      // Cũng phát sự kiện cập nhật conversation
      _conversationUpdatedStreamController.add({
        'conversationId': messageData['conversationId'],
        'lastMessage': messageData,
        'type': 'message_sent'
      });
    });

    // Xử lý sự kiện đang nhập tin nhắn
    socket.on('typing', (data) {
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
      
      _messageTypingStreamController.add(typingData);
    });

    // Xử lý sự kiện đã đọc tin nhắn
    socket.on('messages:read', (data) {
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
      
      _messagesReadStreamController.add(readData);
    });
    
    // Xử lý các sự kiện liên quan đến lời mời kết bạn
    _setupFriendRequestListeners();
    
    // Thêm xử lý cho sự kiện conversation được cập nhật
    socket.on('conversation:updated', (data) {
      print('Conversation được cập nhật: $data');
      Map<String, dynamic> convData;
      if (data is Map) {
        convData = Map<String, dynamic>.from(data);
      } else {
        try {
          convData = jsonDecode(data.toString());
        } catch (e) {
          print('Lỗi phân tích dữ liệu conversation:updated: $e');
          return;
        }
      }
      
      _conversationUpdatedStreamController.add(convData);
    });
    
    // Thêm listener cho sự kiện conversation mới được tạo
    socket.on('conversation:created', (data) {
      print('Conversation mới được tạo: $data');
      Map<String, dynamic> convData;
      if (data is Map) {
        convData = Map<String, dynamic>.from(data);
      } else {
        try {
          convData = jsonDecode(data.toString());
        } catch (e) {
          print('Lỗi phân tích dữ liệu conversation:created: $e');
          return;
        }
      }
      
      _conversationCreatedStreamController.add(convData);
    });
  }
  
  void _setupFriendRequestListeners() {
    // Nhận lời mời kết bạn
    socket.on('friend:request', (data) {
      print('Nhận được lời mời kết bạn: $data');
      if (data is Map<String, dynamic>) {
        _friendRequestStreamController.add(data);
      } else if (data is String) {
        try {
          final Map<String, dynamic> parsedData = jsonDecode(data);
          _friendRequestStreamController.add(parsedData);
        } catch (e) {
          print('Lỗi phân tích dữ liệu lời mời kết bạn: $e');
        }
      }
    });
    
    // Chấp nhận lời mời kết bạn
    socket.on('friend:request:accepted', (data) {
      print('Lời mời kết bạn được chấp nhận: $data');
      Map<String, dynamic> acceptedData;
      if (data is Map) {
        acceptedData = Map<String, dynamic>.from(data);
      } else if (data is String) {
        try {
          acceptedData = jsonDecode(data);
        } catch (e) {
          print('Lỗi phân tích dữ liệu chấp nhận lời mời: $e');
          return;
        }
      } else {
        print('Không thể xử lý dữ liệu chấp nhận lời mời: ${data.runtimeType}');
        return;
      }
      
      _friendAcceptedStreamController.add(acceptedData);
    });
  }

  // Connect to socket server
  Future<bool> connect() async {
    if (!socket.connected) {
      try {
        print('Đang kết nối socket...');
        socket.connect();
        
        // Đợi kết nối với timeout
        final completer = Completer<bool>();
        
        // Lắng nghe sự kiện kết nối thành công
        socket.once('connect', (_) {
          print('Socket kết nối thành công với ID: ${socket.id}');
          _isConnected = true;
          
          // Xác thực ngay sau khi kết nối
          if (token != null && token!.isNotEmpty) {
            socket.emit('authenticate', {'token': token});
            print('Đã gửi token xác thực đến server');
          }
          
          if (!completer.isCompleted) completer.complete(true);
        });
        
        // Lắng nghe sự kiện lỗi kết nối
        socket.once('connect_error', (error) {
          print('Lỗi kết nối socket: $error');
          if (!completer.isCompleted) completer.complete(false);
        });
        
        // Đặt timeout
        Timer(Duration(seconds: 10), () {
          if (!completer.isCompleted) {
            print('Kết nối socket timeout sau 10 giây');
            completer.complete(false);
          }
        });
        
        return await completer.future;
      } catch (e) {
        print('Lỗi không xác định khi kết nối socket: $e');
        return false;
      }
    }
    return true;
  }

  // Disconnect from socket server
  void disconnect() {
    if (socket.connected) {
      socket.disconnect();
      print('Socket disconnected');
    }
  }

  // Methods for message-related socket events
  Future<void> sendMessage({
    required int receiverId,
    required String content,
    required int conversationId,
  }) async {
    // Đảm bảo kết nối
    await ensureConnection();
    
    if (socket.connected) {
      print('Gửi tin nhắn qua socket: receiverId=$receiverId, content=$content, conversationId=$conversationId');
      
      try {
        // Đầu tiên gửi qua socket để nhanh hơn
        socket.emit('message:send', {
          'receiverId': receiverId,
          'content': content,
          'conversationId': conversationId,
        });
        
        // Đồng thời gửi thêm sự kiện conversation:updated để cập nhật danh sách cuộc trò chuyện
        socket.emit('conversation:updated', {
          'conversationId': conversationId,
          'lastMessage': {
            'content': content,
            'senderId': _authenticatedUserId,
            'createdAt': DateTime.now().toIso8601String()
          }
        });
        
        print('Đã gửi tin nhắn qua socket thành công');
      } catch (e) {
        print('Lỗi khi gửi tin nhắn qua socket: $e');
      }
    } else {
      print('CẢNH BÁO: Socket không kết nối, chỉ gửi qua API!');
    }
  }
  
  void sendReadStatus(int conversationId) {
    if (!socket.connected) {
      print('Socket not connected when marking messages as read');
      socket.connect();
    }
    
    print('Đánh dấu tin nhắn đã đọc: conversationId=$conversationId');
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
  
  // Tham gia một cuộc trò chuyện
  void joinConversation(int conversationId) {
    if (!socket.connected) {
      print('Socket not connected when joining conversation');
      socket.connect();
    }
    
    print('Tham gia cuộc trò chuyện: $conversationId');
    socket.emit('conversation:join', {'conversationId': conversationId});
  }
  
  // Ping để kiểm tra kết nối
  void ping() {
    if (!socket.connected) {
      print('Socket không kết nối, thử kết nối lại...');
      socket.connect();
    } else {
      socket.emit('ping', {'timestamp': DateTime.now().millisecondsSinceEpoch});
    }
  }
  
  // Lấy ID người dùng hiện tại
  Future<int?> getAuthenticatedUserId() async {
    if (_authenticatedUserId != null) {
      return _authenticatedUserId;
    }
    
    // Nếu chưa có, đợi sự kiện authenticated
    final completer = Completer<int?>();
    
    // Đặt timeout để tránh đợi quá lâu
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
    
    // Gửi yêu cầu xác thực lại nếu cần
    if (socket.connected && token != null) {
      socket.emit('authenticate', {'token': token});
    }
    
    return completer.future;
  }
  
  // Callbacks for various socket events
  void onMessageReceived(Function(Map<String, dynamic>) callback) {
    socket.on('message:received', (data) {
      print('Message received event: $data');
      try {
        Map<String, dynamic> messageData;
        if (data is Map) {
          messageData = Map<String, dynamic>.from(data);
        } else {
          messageData = jsonDecode(data.toString());
        }
        callback(messageData);
      } catch (e) {
        print('Error parsing message data: $e');
      }
    });
  }
  
  void onMessageSent(Function(Map<String, dynamic>) callback) {
    socket.on('message:sent', (data) {
      print('Message sent event: $data');
      try {
        Map<String, dynamic> messageData;
        if (data is Map) {
          messageData = Map<String, dynamic>.from(data);
        } else {
          messageData = jsonDecode(data.toString());
        }
        callback(messageData);
      } catch (e) {
        print('Error parsing message data: $e');
      }
    });
  }
  
  void onTypingEvent(Function(Map<String, dynamic>) callback) {
    socket.on('typing', (data) {
      try {
        Map<String, dynamic> typingData;
        if (data is Map) {
          typingData = Map<String, dynamic>.from(data);
        } else {
          typingData = jsonDecode(data.toString());
        }
        callback(typingData);
      } catch (e) {
        print('Error parsing typing data: $e');
      }
    });
  }
  
  void onMessagesRead(Function(Map<String, dynamic>) callback) {
    socket.on('messages:read', (data) {
      try {
        Map<String, dynamic> readData;
        if (data is Map) {
          readData = Map<String, dynamic>.from(data);
        } else {
          readData = jsonDecode(data.toString());
        }
        callback(readData);
      } catch (e) {
        print('Error parsing read messages data: $e');
      }
    });
  }
  
  void onConversationCreated(Function(Map<String, dynamic>) callback) {
    socket.on('conversation:created', (data) {
      try {
        Map<String, dynamic> convData;
        if (data is Map) {
          convData = Map<String, dynamic>.from(data);
        } else {
          convData = jsonDecode(data.toString());
        }
        callback(convData);
      } catch (e) {
        print('Error parsing conversation created data: $e');
      }
    });
  }
  
  void onConversationUpdated(Function(Map<String, dynamic>) callback) {
    socket.on('conversation:updated', (data) {
      try {
        Map<String, dynamic> convData;
        if (data is Map) {
          convData = Map<String, dynamic>.from(data);
        } else {
          convData = jsonDecode(data.toString());
        }
        callback(convData);
      } catch (e) {
        print('Error parsing conversation updated data: $e');
      }
    });
  }

  // Gửi lời mời kết bạn qua socket
  void sendFriendRequest(int receiverId) {
    if (!socket.connected) {
      print('Socket not connected when sending friend request');
      socket.connect();
    }
    
    print('Gửi lời mời kết bạn đến: $receiverId');
    socket.emit('friend:request:send', {
      'receiverId': receiverId,
    });
  }

  // Chấp nhận lời mời kết bạn qua socket
  void acceptFriendRequest(int requestId) {
    if (!socket.connected) {
      print('Socket not connected when accepting friend request');
      socket.connect();
    }
    
    print('Chấp nhận lời mời kết bạn: $requestId');
    socket.emit('friend:request:accept', {
      'requestId': requestId,
      'status': 'ACCEPTED',
    });
  }

  // Từ chối lời mời kết bạn qua socket
  void rejectFriendRequest(int requestId) {
    if (!socket.connected) {
      print('Socket not connected when rejecting friend request');
      socket.connect();
    }
    
    print('Từ chối lời mời kết bạn: $requestId');
    socket.emit('friend:request:reject', {
      'requestId': requestId,
      'status': 'REJECTED',
    });
  }

  // Hủy lời mời kết bạn đã gửi
  void cancelFriendRequest(int requestId) {
    if (!socket.connected) {
      print('Socket not connected when canceling friend request');
      socket.connect();
    }
    
    print('Hủy lời mời kết bạn: $requestId');
    socket.emit('friend:request:cancel', {
      'requestId': requestId,
    });
  }

  // Hủy kết bạn với người dùng
  void unfriend(int friendId) {
    if (!socket.connected) {
      print('Socket not connected when unfriending');
      socket.connect();
    }
    
    print('Hủy kết bạn với: $friendId');
    socket.emit('friend:unfriend', {
      'friendId': friendId,
    });
  }

  // Thêm phương thức này trong SocketService
  Future<bool> ensureConnection() async {
    if (!socket.connected) {
      print('Socket không kết nối, đang kết nối lại...');
      try {
        socket.connect();
        // Đợi kết nối thành công
        int attempts = 0;
        while (!socket.connected && attempts < 10) {
          await Future.delayed(Duration(milliseconds: 300));
          attempts++;
        }
        
        if (socket.connected) {
          print('Socket đã kết nối lại thành công!');
          
          // Xác thực lại nếu có token
          if (token != null) {
            socket.emit('authenticate', {'token': token});
            print('Đã gửi xác thực đến server với token');
            
            // Đợi xác thực thành công
            await Future.delayed(Duration(milliseconds: 300));
          }
          
          return true;
        } else {
          print('Socket không kết nối được sau nhiều lần thử');
          return false;
        }
      } catch (e) {
        print('Lỗi khi cố gắng kết nối socket: $e');
        return false;
      }
    }
    return true;
  }
  
  // Thêm phương thức này để lắng nghe sự kiện bất kỳ
  void listenToEvent(String eventName, Function(dynamic) callback) {
    print('Đăng ký lắng nghe sự kiện: $eventName');
    socket.on(eventName, (data) {
      print('Nhận được sự kiện $eventName: $data');
      callback(data);
    });
  }

  // Thêm phương thức này để phát sự kiện bất kỳ
  void emitEvent(String eventName, Map<String, dynamic> data) {
    if (!socket.connected) {
      print('Socket không kết nối, đang kết nối lại trước khi gửi sự kiện $eventName');
      socket.connect();
    }
    
    print('Phát sự kiện $eventName: $data');
    socket.emit(eventName, data);
  }

  // Thêm phương thức để đảm bảo luôn có một kết nối socket
  Future<void> keepAlive() async {
    if (!socket.connected) {
      await connect();
      return;
    }

    // Ping để giữ kết nối
    socket.emit('ping', {'timestamp': DateTime.now().millisecondsSinceEpoch});
    print('Đã gửi ping để giữ kết nối socket');
  }

  // Thêm phương thức này vào SocketService
  void broadcastNewMessage(Map<String, dynamic> messageData) {
    try {
      if (!socket.connected) {
        print('Socket không kết nối, không thể phát sự kiện global:message:new');
        return;
      }
      
      print('Phát sự kiện global:message:new: $messageData');
      socket.emit('global:message:new', messageData);
    } catch (e) {
      print('Lỗi khi phát sự kiện global:message:new: $e');
    }
  }
}
