import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:talktalk_app/services/message.service.dart';
import 'package:intl/intl.dart';

class PinnedMessagesScreen extends StatefulWidget {
  final int conversationId;

  const PinnedMessagesScreen({Key? key, required this.conversationId})
    : super(key: key);

  @override
  _PinnedMessagesScreenState createState() => _PinnedMessagesScreenState();
}

class _PinnedMessagesScreenState extends State<PinnedMessagesScreen> {
  final MessageService _messageService = MessageService();
  List<MessageModel> _pinnedMessages = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadPinnedMessages();
  }

  Future<void> _loadPinnedMessages() async {
    setState(() {
      _isLoading = true;
    });

    try {
      final messages = await _messageService.getPinnedMessages(
        widget.conversationId,
      );
      setState(() {
        _pinnedMessages = messages;
      });
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Không thể tải tin nhắn ghim: $e')),
      );
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _unpinMessage(MessageModel message) async {
    try {
      final success = await _messageService.unpinMessage(messageId: message.id);

      if (success) {
        setState(() {
          _pinnedMessages.removeWhere((msg) => msg.id == message.id);
        });

        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Đã hủy ghim tin nhắn')));
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Không thể hủy ghim tin nhắn: $e')),
      );
    }
  }

  // Hàm định dạng ngày giờ
  String _formatDateTime(DateTime dateTime) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final yesterday = DateTime(now.year, now.month, now.day - 1);
    final dateToCheck = DateTime(dateTime.year, dateTime.month, dateTime.day);

    if (dateToCheck == today) {
      return 'Hôm nay, ${DateFormat('HH:mm').format(dateTime)}';
    } else if (dateToCheck == yesterday) {
      return 'Hôm qua, ${DateFormat('HH:mm').format(dateTime)}';
    } else {
      return '${DateFormat('dd/MM/yyyy').format(dateTime)}, ${DateFormat('HH:mm').format(dateTime)}';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Tin nhắn đã ghim')),
      body:
          _isLoading
              ? Center(child: CircularProgressIndicator())
              : _pinnedMessages.isEmpty
              ? Center(child: Text('Không có tin nhắn ghim nào'))
              : ListView.separated(
                itemCount: _pinnedMessages.length,
                separatorBuilder: (context, index) => Divider(),
                itemBuilder: (context, index) {
                  final pinnedMessage = _pinnedMessages[index];
                  return ListTile(
                    leading: CircleAvatar(
                      backgroundImage:
                          pinnedMessage.sender != null
                              ? NetworkImage(
                                pinnedMessage.sender!['avatarUrl'] ?? '',
                              )
                              : null,
                      child:
                          pinnedMessage.sender == null ||
                                  pinnedMessage.sender!['avatarUrl'] == null
                              ? Text(
                                (pinnedMessage.sender?['name'] ?? 'U')
                                    .substring(0, 1)
                                    .toUpperCase(),
                              )
                              : null,
                    ),
                    title: Text(pinnedMessage.sender?['name'] ?? 'Unknown'),
                    subtitle: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(pinnedMessage.content),
                        SizedBox(height: 4),
                        Text(
                          'Ghim bởi ${pinnedMessage.pinnedBy?.name ?? "Unknown"} • ${pinnedMessage.pinnedAt != null ? _formatDateTime(pinnedMessage.pinnedAt!) : ""}',
                          style: TextStyle(
                            fontSize: 12,
                            color: Colors.grey[600],
                          ),
                        ),
                      ],
                    ),
                    trailing: IconButton(
                      icon: Icon(Icons.push_pin_outlined),
                      onPressed: () => _unpinMessage(pinnedMessage),
                    ),
                  );
                },
              ),
    );
  }
}
