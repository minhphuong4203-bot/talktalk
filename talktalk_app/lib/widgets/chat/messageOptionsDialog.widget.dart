import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';

class MessageOptionsDialog extends StatelessWidget {
  final MessageModel message;
  final bool isFromCurrentUser;
  final Function() onDelete;
  final Function() onUnsend;
  final Function() onForward;
  final Function() onCopy;
  final Function() onPin;

  const MessageOptionsDialog({
    Key? key,
    required this.message,
    required this.isFromCurrentUser,
    required this.onDelete,
    required this.onUnsend,
    required this.onForward,
    required this.onCopy,
    required this.onPin,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text('Tùy chọn tin nhắn'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Copy tin nhắn - luôn có
          ListTile(
            leading: Icon(Icons.copy, color: Colors.blue),
            title: Text('Sao chép'),
            onTap: () {
              Navigator.of(context).pop();
              onCopy();
            },
          ),

          // Chuyển tiếp tin nhắn - luôn có
          ListTile(
            leading: Icon(Icons.forward, color: Colors.green),
            title: Text('Chuyển tiếp'),
            onTap: () {
              Navigator.of(context).pop();
              onForward();
            },
          ),

          // Xóa tin nhắn - luôn có
          ListTile(
            leading: Icon(Icons.delete, color: Colors.red),
            title: Text('Xóa đối với tôi'),
            onTap: () {
              Navigator.of(context).pop();
              onDelete();
            },
          ),

          // Thu hồi tin nhắn - chỉ hiển thị với tin nhắn của mình và chưa bị xóa
          if (isFromCurrentUser && !message.isDeleted)
            ListTile(
              leading: Icon(Icons.delete_forever, color: Colors.red[700]),
              title: Text('Thu hồi tin nhắn'),
              subtitle: Text('Xóa đối với mọi người'),
              onTap: () {
                Navigator.of(context).pop();
                onUnsend();
              },
            ),
          ListTile(
            leading: Icon(Icons.pin, color: Colors.green),
            title: Text('Ghim tin nhắn'),
            onTap: () {
              Navigator.of(context).pop();
              onPin();
            },
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text('Đóng'),
        ),
      ],
    );
  }
}
