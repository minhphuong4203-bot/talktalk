import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';

class PinnedMessageBanner extends StatelessWidget {
  final MessageModel pinnedMessage;
  final Function() onDismiss;
  final Function() onTap;
  final bool canUnpin;

  const PinnedMessageBanner({
    Key? key,
    required this.pinnedMessage,
    required this.onDismiss,
    required this.onTap,
    this.canUnpin = false,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.primary.withOpacity(0.1),
          border: Border(
            left: BorderSide(
              color: Theme.of(context).colorScheme.primary,
              width: 4,
            ),
          ),
        ),
        child: Row(
          children: [
            Icon(
              Icons.push_pin,
              size: 18,
              color: Theme.of(context).colorScheme.primary,
            ),
            SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'Tin nhắn ghim bởi ${pinnedMessage.pinnedBy?.name}',
                    style: TextStyle(fontSize: 12, color: Colors.grey[600]),
                  ),
                  SizedBox(height: 2),
                  Text(
                    pinnedMessage.content,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 14),
                  ),
                ],
              ),
            ),
            if (canUnpin)
              IconButton(
                icon: Icon(Icons.close, size: 18),
                onPressed: onDismiss,
                padding: EdgeInsets.zero,
                constraints: BoxConstraints(),
                splashRadius: 18,
              ),
          ],
        ),
      ),
    );
  }
}
