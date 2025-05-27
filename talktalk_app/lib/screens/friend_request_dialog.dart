import 'dart:async';
import 'package:flutter/material.dart';
import 'package:talktalk_app/screens/chat/chat.screen.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/utils/snackbar.util.dart';
import '../services/user.service.dart';

class FriendRequestDialog extends StatefulWidget {
  final String? accessToken;
  const FriendRequestDialog({Key? key, this.accessToken}) : super(key: key);

  @override
  State<FriendRequestDialog> createState() => _FriendRequestDialogState();
}

class _FriendRequestDialogState extends State<FriendRequestDialog> {
  final List<dynamic> _requests = [];
  final UserService _userService = UserService();
  final ConversationService _conversationService = ConversationService();
  final AuthService _authService = AuthService();
  late SocketService _socketService;
  
  bool _loading = true;
  Set<int> _processingRequestIds = {};
  
  // Stream subscriptions
  StreamSubscription? _friendRequestSubscription;
  StreamSubscription? _friendAcceptedSubscription;

  @override
  void initState() {
    super.initState();
    _initializeSocket();
    _fetchRequests();
  }

  Future<void> _initializeSocket() async {
    try {
      final token = await _authService.getAccessToken();
      _socketService = SocketService(token: token);
      await _socketService.connect();
      
      // Lắng nghe sự kiện nhận lời mời kết bạn mới
      _friendRequestSubscription = SocketService.friendRequestStream.listen(_handleNewFriendRequest);
      
      // Lắng nghe sự kiện khi lời mời kết bạn được chấp nhận
      _friendAcceptedSubscription = SocketService.friendAcceptedStream.listen(_handleFriendRequestAccepted);
      
      print('Socket initialized for FriendRequestDialog');
    } catch (e) {
      print('Error initializing socket: $e');
    }
  }

  void _handleNewFriendRequest(Map<String, dynamic> data) {
    print('New friend request received: $data');
    _fetchRequests(); // Cập nhật lại toàn bộ danh sách
  }

  void _handleFriendRequestAccepted(Map<String, dynamic> data) {
    print('Friend request accepted: $data');
    // Xóa lời mời đã được chấp nhận khỏi danh sách
    if (data['requestId'] != null) {
      setState(() {
        _requests.removeWhere((request) => request['id'] == data['requestId']);
      });
    }
  }

  Future<void> _fetchRequests() async {
    if (!mounted) return;
    setState(() => _loading = true);
    
    try {
      final requests = await _userService.getFriendRequests();
      if (mounted) {
        setState(() {
          _requests.clear();
          _requests.addAll(requests);
          _loading = false;
        });
      }
    } catch (e) {
      print('Error fetching friend requests: $e');
      if (mounted) {
        setState(() => _loading = false);
        showSnackBar(context, 'Lỗi tải danh sách lời mời: $e', isError: true);
      }
    }
  }

  Future<void> _accept(int requestId, int senderId, Map<String, dynamic> sender) async {
    if (_processingRequestIds.contains(requestId)) return;
    
    setState(() => _processingRequestIds.add(requestId));
    try {
      // Chấp nhận lời mời kết bạn
      await _userService.changeFriendStatus(requestId, 'ACCEPTED');
      
      // Thông báo qua socket với đầy đủ thông tin
      final currentUserId = await _authService.getCurrentUserId();
      final currentUser = await _authService.getCurrentUserInfo(); // Lấy thông tin người dùng hiện tại
      
      _socketService.socket.emit('friend:request:accepted', {
        'requestId': requestId,
        'status': 'ACCEPTED',
        'senderId': senderId,
        'receiverId': currentUserId,
        // Thêm thông tin chi tiết về người chấp nhận
        'acceptedBy': {
          'id': currentUserId,
          'name': currentUser?['name'] ?? 'Unknown User',
        }
      });
      
      // Tạo cuộc trò chuyện mới - QUAN TRỌNG: truyền tên của người gửi lời mời (sender) chứ không phải người chấp nhận
      final newConversation = await _conversationService.createConversation(
        senderId, 
        sender['name'] ?? 'Unknown User' // Sử dụng tên của sender, không phải người hiện tại
      );
      
      // Phát sự kiện socket để thông báo conversation mới được tạo
      if (newConversation != null) {
        _socketService.socket.emit('conversation:created', {
          'conversationId': newConversation['id'],
          'participants': [currentUserId, senderId],
          'isGroup': false,
          'createdByAcceptingFriend': true,
          'name': sender['name'] ?? 'Unknown User', // Sử dụng tên của sender
          'creator': {
            'id': currentUserId,
            'name': currentUser?['name'] ?? 'Unknown User'
          }
        });
      }

      if (!context.mounted) return;
      showSnackBar(context, 'Đã chấp nhận kết bạn');
      
      setState(() {
        _requests.removeWhere((r) => r['id'] == requestId);
        _processingRequestIds.remove(requestId);
      });
      
      // Nếu đây là lời mời cuối cùng, đóng dialog
      if (_requests.isEmpty) {
        Navigator.of(context).pop();
      }

      // Chuyển hướng đến cuộc trò chuyện mới
      if (newConversation != null) {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (_) => ChatScreen(
              conversationId: newConversation['id'],
              receiverUser: sender,
            ),
          ),
        );
      }
    } catch (e) {
      print('Lỗi khi chấp nhận lời mời: $e');
      if (mounted) {
        setState(() => _processingRequestIds.remove(requestId));
        showSnackBar(context, 'Không thể chấp nhận lời mời: $e', isError: true);
      }
    }
  }

  Future<void> _reject(int requestId) async {
    if (_processingRequestIds.contains(requestId)) return;
    
    setState(() => _processingRequestIds.add(requestId));
    try {
      await _userService.changeFriendStatus(requestId, 'REJECTED');
      await _userService.deleteFriendRequest(requestId);
      
      // Thông báo qua socket
      _socketService.rejectFriendRequest(requestId);
      
      if (!context.mounted) return;
      showSnackBar(context, 'Đã từ chối lời mời kết bạn');
      
      setState(() {
        _requests.removeWhere((r) => r['id'] == requestId);
      });
      
      // Nếu đây là lời mời cuối cùng, đóng dialog
      if (_requests.isEmpty) {
        Navigator.of(context).pop();
      }
    } catch (e) {
      print('Lỗi khi từ chối lời mời: $e');
      if (mounted) {
        showSnackBar(context, 'Không thể từ chối lời mời: $e', isError: true);
      }
    } finally {
      if (mounted) {
        setState(() => _processingRequestIds.remove(requestId));
      }
    }
  }

  @override
  void dispose() {
    _friendRequestSubscription?.cancel();
    _friendAcceptedSubscription?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          const Text("Lời mời kết bạn"),
          if (_loading)
            const SizedBox(
              width: 20,
              height: 20,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
        ],
      ),
      content: SizedBox(
        width: double.maxFinite,
        height: 300,
        child: _requests.isEmpty && !_loading
            ? const Center(child: Padding(
                padding: EdgeInsets.all(16.0),
                child: Text("Không có lời mời nào.", 
                  textAlign: TextAlign.center,
                  style: TextStyle(color: Colors.grey),
                ),
              ))
            : ListView.builder(
                shrinkWrap: true,
                itemCount: _requests.length,
                itemBuilder: (context, index) {
                  final request = _requests[index];
                  final sender = request['sender'];
                  final requestId = request['id'];
                  final isProcessing = _processingRequestIds.contains(requestId);

                  return Card(
                    margin: const EdgeInsets.symmetric(vertical: 4),
                    child: Padding(
                      padding: const EdgeInsets.all(8.0),
                      child: Row(
                        children: [
                          CircleAvatar(
                            radius: 25,
                            backgroundImage: sender['avatar'] != null
                                ? NetworkImage(sender['avatar'])
                                : null,
                            child: sender['avatar'] == null
                                ? Text(sender['name'][0].toUpperCase())
                                : null,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  sender['name'],
                                  style: const TextStyle(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 16,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  sender['phoneNumber'] ?? '',
                                  style: TextStyle(
                                    color: Colors.grey[600],
                                    fontSize: 14,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          isProcessing
                              ? const SizedBox(
                                width: 24,
                                height: 24,
                                child: CircularProgressIndicator(strokeWidth: 2),
                              )
                              : Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  IconButton(
                                    icon: const Icon(
                                      Icons.check_circle,
                                      color: Colors.green,
                                      size: 30,
                                    ),
                                    onPressed: () => _accept(
                                      requestId,
                                      sender['id'],
                                      sender,
                                    ),
                                  ),
                                  IconButton(
                                    icon: const Icon(
                                      Icons.cancel,
                                      color: Colors.red,
                                      size: 30,
                                    ),
                                    onPressed: () => showDialog<bool>(
                                      context: context,
                                      builder: (context) => AlertDialog(
                                        title: const Text("Xác nhận"),
                                        content: const Text(
                                          "Bạn có chắc muốn từ chối lời mời này?",
                                        ),
                                        actions: [
                                          TextButton(
                                            onPressed: () =>
                                                Navigator.pop(context, false),
                                            child: const Text("Hủy"),
                                          ),
                                          TextButton(
                                            onPressed: () =>
                                                Navigator.pop(context, true),
                                            child: const Text("Từ chối"),
                                          ),
                                        ],
                                      ),
                                    ).then((confirm) {
                                      if (confirm == true) {
                                        _reject(requestId);
                                      }
                                    }),
                                  ),
                                ],
                              ),
                        ],
                      ),
                    ),
                  );
                },
              ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text("Đóng"),
        ),
        TextButton(
          onPressed: _fetchRequests,
          child: const Text("Làm mới"),
        ),
      ],
    );
  }
}
