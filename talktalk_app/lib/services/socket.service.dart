// services/socket_service.dart
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:socket_io_client/socket_io_client.dart' as IO;

class SocketService {
  late IO.Socket socket;
  final String? token;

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
    });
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

  void sendMessage({
    required int receiverId,
    required String content,
    required int conversationId,
  }) {
    socket.emit('send_message', {'receiverId': receiverId, 'content': content});
  }

  void onAuthenticated(Function(dynamic) callback) {
    socket.on('authenticated', callback);
  }

  void onMessageSent(Function(dynamic) callback) {
    socket.on('message_sent', callback);
  }
  void onMessageReceived(Function(dynamic) callback) {
    socket.on('new_message', callback); 
  }

  void onTyping(Function(dynamic) callback) {
    socket.on('typing', callback);
  }

  void onStopTyping(Function(dynamic) callback) {
    socket.on('stop_typing', callback);
  }

  void sendTypingStatus(int receiverId) {
    socket.emit('typing', {'receiverId': receiverId});
  }

  void sendStopTypingStatus(int receiverId) {
    socket.emit('stop_typing', {'receiverId': receiverId});
  }
}
