import 'package:flutter/material.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/socket.service.dart';

class ChatScreen extends StatefulWidget {
  final int conversationId;
  final Map<String, dynamic> receiverUser;

  const ChatScreen({
    Key? key,
    required this.conversationId,
    required this.receiverUser,
  }) : super(key: key);

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final AuthService _authService = AuthService();
  late SocketService _socketService;

  @override
  void initState() {
    super.initState();
    _initializeSocket();
  }

  void _initializeSocket() async {
    final token = await _authService.getAccessToken();
    _socketService = SocketService(token: token);
    await _socketService.connect();
  }

  @override
  void dispose() {
    _socketService.disconnect();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.receiverUser['name'] ?? 'Chat'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              'Conversation ID: ${widget.conversationId}',
              style: TextStyle(fontSize: 16),
            ),
            const SizedBox(height: 20),
            Text(
              'This is a simplified chat screen for demo purposes.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 14, color: Colors.grey),
            ),
            const SizedBox(height: 40),
            ElevatedButton(
              onPressed: () => Navigator.pop(context),
              child: Text('Return to conversations'),
            ),
          ],
        ),
      ),
    );
  }
}