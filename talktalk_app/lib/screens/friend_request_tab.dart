import 'package:flutter/material.dart';
import 'friend_request_dialog.dart';

class FriendRequestTab extends StatelessWidget {
  const FriendRequestTab({super.key});

  void _showFriendRequestsDialog(BuildContext context) async {
    showDialog(
      context: context,
      builder: (context) => const FriendRequestDialog(),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16.0), // Thêm khoảng cách xung quanh
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          SizedBox(height: 50),
          Align(
            alignment: Alignment.center, // Căn giữa nút theo chiều ngang
            child: ElevatedButton.icon(
              onPressed: () => _showFriendRequestsDialog(context),
              icon: const Icon(Icons.person_add),
              label: const Text("Xem lời mời kết bạn"),
              style: ElevatedButton.styleFrom(
                padding: const EdgeInsets.symmetric(
                  horizontal: 24,
                  vertical: 16,
                ),
                textStyle: const TextStyle(fontSize: 18),
              ),
            ),
          ),
          // Thêm các widget khác ở dưới nếu cần
        ],
      ),
    );
  }
}
