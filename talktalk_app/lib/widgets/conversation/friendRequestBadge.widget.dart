import 'dart:async';
import 'package:flutter/material.dart';
import '../../services/user.service.dart';  
import '../../services/socket.service.dart'; 

class FriendRequestBadge extends StatefulWidget {
  final Widget child;

  const FriendRequestBadge({Key? key, required this.child}) : super(key: key);

  @override
  State<FriendRequestBadge> createState() => _FriendRequestBadgeState();
}

class _FriendRequestBadgeState extends State<FriendRequestBadge> {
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

  @override
  Widget build(BuildContext context) {
    return Stack(
      alignment: Alignment.center,
      children: [
        widget.child,
        if (_requestCount > 0)
          Positioned(
            right: 0,
            top: 0,
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: Colors.red,
                borderRadius: BorderRadius.circular(12),
              ),
              constraints: const BoxConstraints(
                minWidth: 16,
                minHeight: 16,
              ),
              child: Center(
                child: Text(
                  '$_requestCount',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}