import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/services/auth_service.dart';
import '../services/user.service.dart';
import '../utils/snackbar.util.dart';

class AddFriendScreen extends StatefulWidget {
  final String? accessToken;
  const AddFriendScreen({Key? key, this.accessToken}) : super(key: key);

  @override
  State<AddFriendScreen> createState() => _AddFriendScreenState();
}

class _AddFriendScreenState extends State<AddFriendScreen> {
  final TextEditingController _phoneController = TextEditingController();
  final ConversationService _conversationService = ConversationService();
  final UserService _userService = UserService();
  final AuthService _authService = AuthService();
  late SocketService _socketService;
  
  Map<String, dynamic>? searchResult;
  bool isLoading = false;
  bool isSending = false;
  
  // Friend relationship status
  String? relationshipStatus; // null, 'sent', 'received', 'accepted'
  int? friendRequestId;
  int? currentUserId;
  
  Function(dynamic)? _friendRequestHandler;
  Function(dynamic)? _friendAcceptedHandler;

  @override
  void initState() {
    super.initState();
    _initializeSocket();
    _getCurrentUserId();
  }

  Future<void> _getCurrentUserId() async {
    currentUserId = await _authService.getCurrentUserId();
  }

  // Phương thức debug
  void _debugRelationshipStatus() {
    print('DEBUG: searchResult: ${searchResult != null}');
    print('DEBUG: relationshipStatus: $relationshipStatus');
    print('DEBUG: friendRequestId: $friendRequestId');
    print('DEBUG: isSending: $isSending');
  }

  // Phương thức khởi tạo socket
  Future<void> _initializeSocket() async {
    try {
      final token = await _authService.getAccessToken();
      _socketService = SocketService(token: token);
      await _socketService.connect();
      
      // Khai báo với kiểu Function(dynamic) rõ ràng
      _friendRequestHandler = (dynamic data) {
        print('Friend request received: $data');
        _handleFriendRequest(data);
      };
      
      _friendAcceptedHandler = (dynamic data) {
        print('Friend request accepted: $data');
        _handleFriendRequestAccepted(data);
      };
      
      // Đăng ký lắng nghe sự kiện với callback cụ thể
      _socketService.socket.on('friend:request', _friendRequestHandler as dynamic Function(dynamic));
      _socketService.socket.on('friend:request:accepted', _friendAcceptedHandler as dynamic Function(dynamic));
      
      // Lắng nghe sự kiện conversation được tạo
      _socketService.onConversationCreated((data) {
        if (mounted) {
          print('AddFriendScreen: Conversation mới được tạo: $data');
          final participantIds = data['participants'] ?? [];
          
          if (currentUserId != null && participantIds.contains(currentUserId) && searchResult != null) {
            final otherParticipants = participantIds.where((id) => id != currentUserId).toList();
            
            // Nếu conversation này liên quan đến người đang tìm kiếm
            if (otherParticipants.contains(searchResult!['id'])) {
              setState(() {
                relationshipStatus = 'accepted'; // Cập nhật trạng thái UI
              });
            }
          }
        }
      });
      
      print('Socket initialized for AddFriendScreen');
    } catch (e) {
      print('Error initializing socket: $e');
    }
  }

  // Cập nhật phương thức xử lý nhận lời mời kết bạn
  void _handleFriendRequest(dynamic data) {
    if (data == null) return;
    
    Map<String, dynamic> requestData;
    if (data is Map) {
      requestData = Map<String, dynamic>.from(data);
    } else {
      try {
        requestData = jsonDecode(data.toString());
      } catch (e) {
        print('Error parsing friend request data: $e');
        return;
      }
    }
    
    print('Friend request received data: $requestData');
    
    // Kiểm tra xem lời mời kết bạn có phải từ người đang tìm kiếm không
    if (searchResult != null && 
        requestData['sender'] != null && 
        requestData['sender']['id'].toString() == searchResult!['id'].toString()) {
      setState(() {
        relationshipStatus = 'received';
        friendRequestId = requestData['id'];
      });
    }
  }

  // Cập nhật phương thức xử lý lời mời kết bạn được chấp nhận
  void _handleFriendRequestAccepted(dynamic data) {
    if (data == null) return;
    
    Map<String, dynamic> acceptData;
    if (data is Map) {
      acceptData = Map<String, dynamic>.from(data);
    } else {
      try {
        acceptData = jsonDecode(data.toString());
      } catch (e) {
        print('Error parsing friend accept data: $e');
        return;
      }
    }
    
    print('Friend request accepted data: $acceptData');
    
    // Cập nhật UI nếu người chấp nhận là người đang tìm kiếm
    if (searchResult != null && 
        acceptData['receiverId'] != null && 
        acceptData['receiverId'].toString() == searchResult!['id'].toString()) {
      setState(() {
        relationshipStatus = 'accepted';
      });
    }
  }

  @override
  void dispose() {
    _phoneController.dispose();
    
    // Hủy đăng ký các sự kiện socket với cast kiểu dữ liệu
    if (_friendRequestHandler != null) {
      _socketService.socket.off('friend:request', _friendRequestHandler as dynamic Function(dynamic));
    }
    
    if (_friendAcceptedHandler != null) {
      _socketService.socket.off('friend:request:accepted', _friendAcceptedHandler as dynamic Function(dynamic));
    }
    
    super.dispose();
  }

  Future<void> searchFriend() async {
    final phone = _phoneController.text.trim();

    // Validate phone number
    if (!RegExp(r'^\d{10}$').hasMatch(phone)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Số điện thoại phải gồm đúng 10 chữ số')),
      );
      return;
    }

    setState(() {
      isLoading = true;
      searchResult = null;
      relationshipStatus = null;
      friendRequestId = null;
    });

    try {
      final user = await _userService.getUserByPhone(phone);
      
      if (user == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Không tìm thấy người dùng')),
        );
        setState(() {
          isLoading = false;
        });
        return;
      }
      
      // Không thể kết bạn với chính mình
      if (currentUserId != null && user['id'] == currentUserId) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Không thể kết bạn với chính mình')),
        );
        setState(() {
          isLoading = false;
        });
        return;
      }

      // Check friend request status
      final status = await _userService.checkFriendStatus(user['id']);
      print('Friend status result: $status');
      
      setState(() {
        searchResult = user;
        relationshipStatus = status['status'];
        friendRequestId = status['requestId'];
        isLoading = false;
      });
      
      // Debug sau khi setState
      _debugRelationshipStatus();
    } catch (e) {
      print('Error searching friend: $e');
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Lỗi: $e')),
      );
      setState(() {
        isLoading = false;
      });
    }
  }

  Future<void> sendRequest() async {
    if (searchResult == null) return;
    
    setState(() {
      isSending = true;
    });
    
    try {
      print('Gửi lời mời kết bạn tới: ${searchResult!['id']}');
      
      // Gọi API để gửi lời mời kết bạn
      final int? requestId = await _userService.sendFriendRequest(searchResult!['id']);
      print('Kết quả gửi lời mời kết bạn: $requestId');
      
      // Gửi sự kiện socket để thông báo cho người nhận nếu online
      _socketService.sendFriendRequest(searchResult!['id']);
      
      // Ngay khi gửi thành công, cập nhật UI
      setState(() {
        friendRequestId = requestId;
        relationshipStatus = 'sent'; // Đánh dấu là đã gửi lời mời
        isSending = false;
      });
      
      // Debug log
      _debugRelationshipStatus();
      
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã gửi lời mời kết bạn')),
      );
    } catch (e) {
      print('Error sending friend request: $e');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Lỗi gửi lời mời: $e')),
      );
      setState(() {
        isSending = false;
      });
    }
  }

  Future<void> acceptRequest() async {
    if (friendRequestId == null || searchResult == null) return;

    setState(() {
      isSending = true;
    });
    
    try {
      // Chấp nhận lời mời kết bạn qua API
      await _userService.changeFriendStatus(friendRequestId!, 'ACCEPTED');
      
      // Gửi sự kiện socket để thông báo cho người gửi lời mời
      _socketService.acceptFriendRequest(friendRequestId!);

      // Tạo cuộc trò chuyện mới với người bạn mới
      await _conversationService.createConversation(
        searchResult!['id'],
        searchResult!['name'],
      );

      if (!mounted) return;
      setState(() {
        relationshipStatus = 'accepted';
        isSending = false;
      });
      
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã chấp nhận lời mời kết bạn')),
      );
    } catch (e) {
      print('Error accepting friend request: $e');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Lỗi: $e')),
      );
      setState(() {
        isSending = false;
      });
    }
  }

  Future<void> rejectRequest() async {
    if (friendRequestId == null) return;

    setState(() {
      isSending = true;
    });
    
    try {
      await _userService.changeFriendStatus(friendRequestId!, 'REJECTED');
      await _userService.deleteFriendRequest(friendRequestId!);
      
      // Thông báo qua socket
      _socketService.rejectFriendRequest(friendRequestId!);
      
      if (!mounted) return;
      setState(() {
        relationshipStatus = null;
        friendRequestId = null;
        isSending = false;
      });
      
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã từ chối lời mời kết bạn')),
      );
    } catch (e) {
      print('Error rejecting friend request: $e');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Lỗi: $e')),
      );
      setState(() {
        isSending = false;
      });
    }
  }

  Widget _buildActionButtons() {
    // Debug để xem các giá trị
    _debugRelationshipStatus();

    // Nếu không có kết quả tìm kiếm, không hiển thị nút
    if (searchResult == null) {
      print('No search result, not showing button');
      return const SizedBox.shrink();
    }

    // Nếu đang gửi yêu cầu, hiển thị loading
    if (isSending) {
      return const SizedBox(
        width: 24, 
        height: 24, 
        child: CircularProgressIndicator(strokeWidth: 2)
      );
    }

    print('Building action button with status: $relationshipStatus');
    
    // Xử lý hiển thị nút dựa trên trạng thái mối quan hệ
    if (relationshipStatus == 'accepted') {
      return ElevatedButton(
        onPressed: null,
        style: ElevatedButton.styleFrom(backgroundColor: Colors.blue),
        child: const Text('Đã là bạn bè'),
      );
    } else if (relationshipStatus == 'sent') {
      return ElevatedButton(
        onPressed: null,
        style: ElevatedButton.styleFrom(backgroundColor: Colors.grey),
        child: const Text('Đã gửi lời mời'),
      );
    } else if (relationshipStatus == 'received') {
      return Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          ElevatedButton(
            onPressed: acceptRequest,
            style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
            child: const Text('Chấp nhận'),
          ),
          const SizedBox(width: 8),
          ElevatedButton(
            onPressed: rejectRequest,
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('Từ chối'),
          ),
        ],
      );
    } else {
      // Trường hợp mặc định: Không có mối quan hệ nào
      return ElevatedButton(
        onPressed: sendRequest,
        child: const Text('Kết bạn'),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Thêm bạn')),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          children: [
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _phoneController,
                    keyboardType: TextInputType.phone,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    decoration: const InputDecoration(
                      labelText: 'Số điện thoại (10 số)',
                      hintText: 'Nhập số điện thoại để tìm bạn',
                    ),
                    onSubmitted: (_) => searchFriend(),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton(
                  onPressed: isLoading ? null : searchFriend,
                  child: isLoading 
                    ? const SizedBox(
                        width: 20, 
                        height: 20, 
                        child: CircularProgressIndicator(strokeWidth: 2)
                      )
                    : const Text('Tìm'),
                ),
              ],
            ),
            const SizedBox(height: 20),
            if (searchResult != null)
              Card(
                elevation: 2,
                margin: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 30,
                        backgroundColor: Colors.grey[200],
                        backgroundImage:
                            searchResult!['avatar'] != null
                                ? NetworkImage(searchResult!['avatar'])
                                : null,
                        child:
                            searchResult!['avatar'] == null
                                ? Text(
                                    searchResult!['name'].toString().isNotEmpty
                                        ? searchResult!['name'][0].toUpperCase()
                                        : '?',
                                    style: const TextStyle(
                                        fontSize: 24, fontWeight: FontWeight.bold),
                                  )
                                : null,
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              searchResult!['name'] ?? 'Không có tên',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 18,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              searchResult!['phoneNumber'] ?? '',
                              style: TextStyle(
                                color: Colors.grey[600],
                                fontSize: 14,
                              ),
                            ),
                          ],
                        ),
                      ),
                      _buildActionButtons(),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
