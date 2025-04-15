// chat_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/message.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/widgets/chat/chatAppBar.widget.dart';
import 'package:talktalk_app/widgets/chat/chatInput.widget.dart';
import 'package:talktalk_app/widgets/chat/chatMessageList.widget.dart';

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
  final MessageService _messageService = MessageService();
  late SocketService _socketService;
  List<MessageModel> messages = [];
  bool isLoading = true;
  bool isSending = false;

  @override
  void initState() {
    super.initState();
    _initializeChat();
  }

  Future<void> _initializeChat() async {
    await _fetchMessages();
    _initializeSocket();
  }

  Future<void> _fetchMessages() async {
    try {
      setState(() => isLoading = true);
      final rawMessages = await _messageService.fetchMessages(
        widget.conversationId,
      );

      // Assuming MessageModel can be constructed from raw message data
      setState(() {
        messages = rawMessages.map((m) => MessageModel.fromMap(m)).toList();
        isLoading = false;
      });
    } catch (e) {
      setState(() => isLoading = false);
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể tải tin nhắn: $e')));
    }
  }

  void _initializeSocket() async {
    final token = await _authService.getAccessToken();
    _socketService = SocketService(token: token);

    await _socketService.connect();
    _socketService.onMessageReceived((data) {
      if (!mounted) return;
      setState(() {
        messages.add(MessageModel.fromMap(data));
      });
    });

    _socketService.onMessageSent((data) {
      if (!mounted) return;
      setState(() {
        messages.add(MessageModel.fromMap(data));
        isSending = false;
      });
    });
  }

  void _sendMessage(String text) {
    if (text.isEmpty) return;

    setState(() => isSending = true);
    _socketService.sendMessage(
      receiverId: widget.receiverUser['id'],
      content: text,
      conversationId: widget.conversationId,
    );
  }

  @override
  void dispose() {
    _socketService.disconnect();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.background,
      appBar: ChatAppBar(receiverUser: widget.receiverUser),
      body: Column(
        children: [
          Expanded(
            child: ChatMessageList(
              messages: messages,
              isLoading: isLoading,
              onRefresh: _fetchMessages,
            ),
          ),
          ChatInputBar(onSendMessage: _sendMessage, isSending: isSending),
        ],
      ),
    );
  }
}
