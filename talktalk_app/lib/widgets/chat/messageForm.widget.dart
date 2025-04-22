import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/services/message.service.dart';
import 'package:emoji_picker_flutter/emoji_picker_flutter.dart';
import 'dart:async';
import 'dart:io';

class MessageForm extends StatefulWidget {
  final int conversationId;
  final int receiverId;
  final SocketService socketService;
  final Function(Map<String, dynamic>) onMessageSent;
  final Function(bool) onTyping; // Add this parameter

  const MessageForm({
    Key? key,
    required this.conversationId,
    required this.receiverId,
    required this.socketService,
    required this.onMessageSent,
    required this.onTyping, // Make it required
  }) : super(key: key);

  @override
  _MessageFormState createState() => _MessageFormState();
}

class _MessageFormState extends State<MessageForm> {
  final TextEditingController _textController = TextEditingController();
  bool _isComposing = false;
  Timer? _typingTimer;
  final MessageService _messageService = MessageService();
  final SocketService _socketService = SocketService();
  final AuthService _authService = AuthService();
  bool _isSending = false;
  bool _showEmojiPicker = false;
  final FocusNode _focusNode = FocusNode();
  final List<String> commonEmojis = [
    '😀',
    '😁',
    '😂',
    '🤣',
    '😃',
    '😄',
    '😅',
    '😆',
    '😉',
    '😊',
    '😋',
    '😎',
    '😍',
    '😘',
    '😗',
    '😙',
    '😚',
    '☺',
    '🙂',
    '🤗',
    '🤩',
    '🤔',
    '🤨',
    '😐',
    '😑',
    '😶',
    '🙄',
    '😏',
    '😣',
    '😥',
    '😮',
    '🤐',
    '😀',
    '😃',
    '😄',
    '😁',
    '😆',
    '😅',
    '😂',
    '🤣',
    '😊',
    '😇',
    '🙂',
    '🙃',
    '😍',
    '😘',
    '😋',
    '😜',
    '😎',
    '😴',
    '🥺',
    '😢',
    '😭',
    '😤',
    '😠',
    '😡',
    '👍',
    '👎',
    '👏',
    '🙌',
    '🤝',
    '👊',
    '✌️',
    '🤞',
    '❤️',
    '🧡',
    '💛',
    '💚',
    '💙',
    '💜',
    '🖤',
    '💔',
    '🐶',
    '🐱',
    '🐭',
    '🐹',
    '🐰',
    '🦊',
    '🐻',
    '🐼',
    '🍎',
    '🍐',
    '🍊',
    '🍋',
    '🍌',
    '🍉',
    '🍇',
    '🍓',
  ];

  @override
  void initState() {
    super.initState();
    _focusNode.addListener(() {
      if (_focusNode.hasFocus) {
        setState(() {
          _showEmojiPicker = false;
        });
      }
    });
    _textController.addListener(_handleTextChange);
  }

  void _handleTextChange() {
    final bool isNowComposing = _textController.text.isNotEmpty;

    if (isNowComposing != _isComposing) {
      setState(() {
        _isComposing = isNowComposing;
      });

      // Notify parent about typing status change
      widget.onTyping(_isComposing);

      // Reset timer if already running
      _typingTimer?.cancel();

      // If user is typing, set a timer to auto-reset typing status after some time
      if (_isComposing) {
        _typingTimer = Timer(const Duration(seconds: 5), () {
          if (_isComposing) {
            widget.onTyping(false);
          }
        });
      }
    }
  }

  @override
  void dispose() {
    _textController.removeListener(_handleTextChange);
    _textController.dispose();
    _typingTimer?.cancel();
    _focusNode.dispose();
    super.dispose();
  }

  void _toggleEmojiPicker() {
    setState(() {
      _showEmojiPicker = !_showEmojiPicker;
      if (_showEmojiPicker) {
        _focusNode.unfocus();
      } else {
        _focusNode.requestFocus();
      }
    });
  }

  void _sendMessage() async {
    final content = _textController.text.trim();
    if (content.isEmpty) return;

    setState(() => _isSending = true);

    try {
      // Lấy ID người dùng
      final currentUserId = await _authService.getCurrentUserId();
      final socketUserId = await _socketService.getAuthenticatedUserId();

      print('=== SENDING MESSAGE ===');
      print('- App userId: $currentUserId');
      print('- Socket userId: $socketUserId');
      print('- receiverId: ${widget.receiverId}');
      print('- content: $content');

      // Giải quyết vấn đề ID cho user 63
      final actualSenderId = currentUserId == 63 ? 62 : currentUserId;

      _textController.clear();

      // Tạo tin nhắn tạm thời cho UI
      final tempId = DateTime.now().millisecondsSinceEpoch;
      final tempMessage = {
        'id': tempId,
        'content': content,
        'senderId': actualSenderId,
        'receiverId': widget.receiverId,
        'conversationId': widget.conversationId,
        'isRead': false,
        'isDeleted': false,
        'createdAt': DateTime.now().toIso8601String(),
        'updatedAt': DateTime.now().toIso8601String(),
        'tempMessage': true,
      };

      // Hiển thị tin nhắn tạm thời
      widget.onMessageSent(tempMessage);

      if (SocketService.messageStreamController.hasListener) {
        SocketService.messageStreamController.add({
          'type': 'temp_message',
          'content': content,
          'senderId': actualSenderId,
          'receiverId': widget.receiverId,
          'conversationId': widget.conversationId,
        });
      }

      // Gửi tin nhắn qua REST API
      try {
        final result = await _messageService.sendMessage(
          content: content,
          receiverId: widget.receiverId,
          conversationId: widget.conversationId,
        );

        if (result != null) {
          widget.onMessageSent({...result, 'replaceTemp': tempId});
        }
      } catch (apiError) {
        print('Lỗi gửi tin nhắn qua API: $apiError');
      }

      // Cũng gửi qua socket để các thiết bị khác nhận được
      widget.socketService.sendMessage(
        receiverId: widget.receiverId,
        content: content,
        conversationId: widget.conversationId,
      );
    } catch (e) {
      print('Lỗi gửi tin nhắn: $e');

      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Không thể gửi tin nhắn: $e')));
      }
    } finally {
      if (mounted) {
        setState(() => _isSending = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          padding: EdgeInsets.symmetric(horizontal: 8.0, vertical: 4.0),
          color: Theme.of(context).scaffoldBackgroundColor,
          child: Row(
            children: [
              // Emoji button
              IconButton(
                icon: Icon(Icons.emoji_emotions),
                onPressed: _toggleEmojiPicker,
              ),

              // Attachment button
              IconButton(
                icon: Icon(Icons.attach_file),
                onPressed: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text('Tính năng đính kèm đang phát triển'),
                    ),
                  );
                },
              ),

              // Message input field
              Expanded(
                child: TextField(
                  controller: _textController,
                  focusNode: _focusNode,
                  decoration: InputDecoration(
                    hintText: 'Nhập tin nhắn...',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(24.0),
                      borderSide: BorderSide.none,
                    ),
                    filled: true,
                    fillColor: Theme.of(context).cardColor,
                    contentPadding: EdgeInsets.symmetric(
                      horizontal: 16.0,
                      vertical: 8.0,
                    ),
                  ),
                  textInputAction: TextInputAction.send,
                  onSubmitted: (_) => _sendMessage(),
                ),
              ),

              // Send button
              IconButton(
                icon:
                    _isSending
                        ? SizedBox(
                          width: 24,
                          height: 24,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                        : Icon(
                          Icons.send,
                          color: Theme.of(context).primaryColor,
                        ),
                onPressed: _isSending ? null : _sendMessage,
              ),
            ],
          ),
        ),

        // Emoji picker
        Offstage(
          offstage: !_showEmojiPicker,
          child: SizedBox(
            height: 250,
            child: Container(
              width: MediaQuery.of(context).size.width,
              height: 250,
              color: Theme.of(context).scaffoldBackgroundColor,
              child: GridView.builder(
                padding: EdgeInsets.all(8),
                gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 8,
                  childAspectRatio: 1.0,
                ),
                itemCount: commonEmojis.length,
                itemBuilder: (context, index) {
                  return InkWell(
                    onTap: () {
                      _textController.text += commonEmojis[index];
                      _textController.selection = TextSelection.fromPosition(
                        TextPosition(offset: _textController.text.length),
                      );
                    },
                    child: Center(
                      child: Text(
                        commonEmojis[index],
                        style: TextStyle(fontSize: 24),
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
      ],
    );
  }
}
