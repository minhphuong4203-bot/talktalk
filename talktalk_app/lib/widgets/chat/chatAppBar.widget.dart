// widgets/chat/chat_app_bar.dart
import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';

class ChatAppBar extends StatelessWidget implements PreferredSizeWidget {
  final Map<String, dynamic> receiverUser;
  
  const ChatAppBar({
    Key? key,
    required this.receiverUser,
  }) : super(key: key);

  @override
  Size get preferredSize => const Size.fromHeight(60.0);

  @override
  Widget build(BuildContext context) {
    return AppBar(
      elevation: 0,
      scrolledUnderElevation: 1,
      backgroundColor: Theme.of(context).colorScheme.surface,
      titleSpacing: 0,
      leading: IconButton(
        icon: Icon(
          Icons.arrow_back_ios_new_rounded,
          color: Theme.of(context).colorScheme.onSurface,
        ),
        onPressed: () => Navigator.of(context).pop(),
      ),
      title: Row(
        children: [
          _buildAvatar(),
          const SizedBox(width: 12),
          _buildUserInfo(context),
        ],
      ),
      actions: [
        IconButton(
          icon: const Icon(Icons.video_call_rounded),
          onPressed: () {
            // Video call functionality
          },
        ),
        IconButton(
          icon: const Icon(Icons.phone_rounded),
          onPressed: () {
            // Audio call functionality
          },
        ),
        IconButton(
          icon: const Icon(Icons.more_vert_rounded),
          onPressed: () {
            _showOptionsModal(context);
          },
        ),
      ],
    );
  }

  Widget _buildAvatar() {
    return Hero(
      tag: 'avatar-${receiverUser['id']}',
      child: Container(
        width: 40,
        height: 40,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(
            color: Colors.white.withOpacity(0.2),
            width: 1,
          ),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: CachedNetworkImage(
            imageUrl: receiverUser['avatar'] ?? '',
            fit: BoxFit.cover,
            placeholder: (context, url) => Container(
              color: Colors.grey.shade300,
              child: const Icon(Icons.person, color: Colors.grey),
            ),
            errorWidget: (context, url, error) => Container(
              color: Colors.grey.shade300,
              child: const Icon(Icons.person, color: Colors.grey),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildUserInfo(BuildContext context) {
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            receiverUser['name'] ?? 'Người dùng',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w600,
              color: Theme.of(context).colorScheme.onSurface,
            ),
            overflow: TextOverflow.ellipsis,
          ),
          if (receiverUser['isOnline'] == true)
            Text(
              'Đang hoạt động',
              style: TextStyle(
                fontSize: 12,
                color: Theme.of(context).colorScheme.onSurface.withOpacity(0.6),
              ),
            ),
        ],
      ),
    );
  }

  void _showOptionsModal(BuildContext context) {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(20),
        ),
      ),
      builder: (context) => Container(
        padding: const EdgeInsets.symmetric(vertical: 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.search),
              title: const Text('Tìm kiếm trong cuộc trò chuyện'),
              onTap: () {
                Navigator.pop(context);
                // Search functionality
              },
            ),
            ListTile(
              leading: const Icon(Icons.notifications_off_outlined),
              title: const Text('Tắt thông báo'),
              onTap: () {
                Navigator.pop(context);
                // Mute notifications functionality
              },
            ),
            ListTile(
              leading: const Icon(Icons.photo_album_outlined),
              title: const Text('Xem file đã chia sẻ'),
              onTap: () {
                Navigator.pop(context);
                // View shared media functionality
              },
            ),
            ListTile(
              leading: Icon(Icons.block, color: Colors.red.shade600),
              title: Text('Chặn người dùng', 
                style: TextStyle(color: Colors.red.shade600)),
              onTap: () {
                Navigator.pop(context);
                // Block user functionality
              },
            ),
          ],
        ),
      ),
    );
  }
}