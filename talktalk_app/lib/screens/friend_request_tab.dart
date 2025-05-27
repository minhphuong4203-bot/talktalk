import 'dart:async';
import 'package:flutter/material.dart';
import 'friend_request_dialog.dart';
import '../services/user.service.dart';
import '../services/socket.service.dart';
import '../screens/addfriend_screen.dart';

class FriendRequestTab extends StatefulWidget {
  const FriendRequestTab({super.key});

  @override
  State<FriendRequestTab> createState() => _FriendRequestTabState();
}

class _FriendRequestTabState extends State<FriendRequestTab> {
  final UserService _userService = UserService();
  int _requestCount = 0;
  bool _isLoading = true;
  StreamSubscription? _friendRequestSubscription;
  StreamSubscription? _friendAcceptedSubscription;

  @override
  void initState() {
    super.initState();
    _fetchRequestCount();

    // Lắng nghe sự kiện lời mời kết bạn mới
    _friendRequestSubscription = SocketService.friendRequestStream.listen((_) {
      _fetchRequestCount();
    });

    // Lắng nghe sự kiện khi lời mời kết bạn được chấp nhận
    _friendAcceptedSubscription = SocketService.friendAcceptedStream.listen((_) {
      _fetchRequestCount();
    });
  }

  @override
  void dispose() {
    _friendRequestSubscription?.cancel();
    _friendAcceptedSubscription?.cancel();
    super.dispose();
  }

  Future<void> _fetchRequestCount() async {
    try {
      final requests = await _userService.getFriendRequests();
      if (mounted) {
        setState(() {
          _requestCount = requests.length;
          _isLoading = false;
        });
      }
    } catch (e) {
      print('Lỗi lấy số lượng lời mời: $e');
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  void _showFriendRequestsDialog(BuildContext context) async {
    await showDialog(
      context: context,
      builder: (context) => const FriendRequestDialog(),
    );

    // Cập nhật số lượng sau khi dialog đóng
    _fetchRequestCount();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          const SizedBox(height: 50),
          Stack(
            alignment: Alignment.center,
            children: [
              ElevatedButton.icon(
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
              if (_requestCount > 0)
                Positioned(
                  right: 10,
                  top: 0,
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      color: Colors.red,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    constraints: const BoxConstraints(
                      minWidth: 22,
                      minHeight: 22,
                    ),
                    child: Text(
                      '$_requestCount',
                      style: const TextStyle(
                        fontSize: 12,
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                      ),
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 30),
          ElevatedButton.icon(
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) => const AddFriendScreen(),
                ),
              );
            },
            icon: const Icon(Icons.search),
            label: const Text("Tìm bạn mới"),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(
                horizontal: 24,
                vertical: 16,
              ),
              textStyle: const TextStyle(fontSize: 18),
            ),
          ),
        ],
      ),
    );
  }
}
