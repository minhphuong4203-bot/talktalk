import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:socket_io_client/socket_io_client.dart' as IO;

class SocketService {
  late IO.Socket socket;
  final String? token;
  int? _activeConversationId;

  SocketService({this.token}) {
    _initialize();
  }

  void _initialize() {
    final socketUrl = dotenv.env['SOCKET_BASE_URL'];
    if (socketUrl == null) {
      throw Exception('SOCKET_BASE_URL not set in .env');
    }

    socket = IO.io(socketUrl, {
      'transports': ['websocket'],
      'autoConnect': false,
      'reconnection': true,
      'reconnectionDelay': 1000,
      'reconnectionAttempts': 5,
    });

    // Thiết lập các listener mặc định
    socket.onConnect((_) => print('Socket kết nối thành công'));
    socket.onConnectError((error) => print('Lỗi kết nối socket: $error'));
    socket.onDisconnect((_) => print('Socket ngắt kết nối'));
    socket.onError((error) => print('Socket gặp lỗi: $error'));
  }

  Future<void> connect() async {
    socket.connect();
    return Future.value(
      socket.onConnect((_) {
        print('Socket connected');
        if (token != null) {
          socket.emit('authenticate', token);
        }
      }),
    );
  }

  void disconnect() {
    socket.disconnect();
  }

  void setActiveConversation(int conversationId) {
    _activeConversationId = conversationId;
  }

  void sendMessage({
    required int receiverId,
    required String content,
    required int conversationId,
  }) {
    final data = {
      'receiverId': receiverId,
      'content': content,
      'conversationId': conversationId,
    };
    
    socket.emit('send_message', data);
  }

  // Event listeners - chỉ giữ các listener cần thiết
  void onAuthenticated(Function(dynamic) callback) {
    socket.on('authenticated', callback);
  }

  void onMessageSent(Function(dynamic) callback) {
    socket.on('message_sent', callback);
  }
  
  void onMessageReceived(Function(dynamic) callback) {
    socket.on('new_message', callback);
  }

  void onError(Function(dynamic) callback) {
    socket.on('error', (data) => callback(data));
  }
}