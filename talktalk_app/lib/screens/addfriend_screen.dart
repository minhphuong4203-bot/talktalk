import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import '../services/user.service.dart';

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
  Map<String, dynamic>? searchResult;
  bool isSending = false;

  // Adding relationship status enum
  String? relationshipStatus; // Can be: null, 'sent', 'received', 'accepted'
  int? friendRequestId; // Store the request ID when needed

  Future<void> searchFriend() async {
    final phone = _phoneController.text.trim();

    // Ràng buộc: phải là số và có đúng 10 ký tự
    if (!RegExp(r'^\d{10}$').hasMatch(phone)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Số điện thoại phải gồm đúng 10 chữ số')),
      );
      return;
    }

    try {
      final user = await _userService.getUserByPhone(phone);

      // Get friend list to check if searched user is already a friend
      final friendsList = await _userService.getFriends();
      final isAlreadyFriend = friendsList.any(
        (friend) => friend['id'] == user['id'],
      );

      // Check friend requests to determine status
      final requests = await _userService.getFriendRequests();
      String? status;
      int? requestId;

      // If already friends, set status to 'accepted'
      if (isAlreadyFriend) {
        status = 'accepted';
      } else {
        // Look through requests to find any that involve this user
        for (final request in requests) {
          if (request['sender']['id'] == user['id']) {
            // They sent you a request
            status = 'received';
            requestId = request['id'];
            break;
          } else if (request['receiver']['id'] == user['id']) {
            // You sent them a request
            status = 'sent';
            requestId = request['id'];
            break;
          }
        }
      }

      setState(() {
        searchResult = user;
        relationshipStatus = status;
        friendRequestId = requestId;
      });
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không tìm thấy người dùng')));
    }
  }

  Future<void> sendRequest(int friendId) async {
    setState(() {
      isSending = true;
    });
    try {
      await _userService.sendFriendRequest(friendId);
      if (!mounted) return;
      setState(() {
        relationshipStatus = 'sent';
      });
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Đã gửi lời mời kết bạn')));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Lỗi: $e')));
    } finally {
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
      // First, accept the friend request
      await _userService.changeFriendStatus(friendRequestId!, 'ACCEPTED');

      // Then, create a conversation with the new friend
      await _conversationService.createConversation(
        searchResult!['id'],
        searchResult!['name'],
      );

      if (!mounted) return;
      setState(() {
        relationshipStatus = 'accepted';
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã chấp nhận lời mời kết bạn')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Lỗi: $e')));
    } finally {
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
      await _userService.deleteFriendRequest(friendRequestId!);
      if (!mounted) return;
      setState(() {
        relationshipStatus = null;
        friendRequestId = null;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã từ chối lời mời kết bạn')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Lỗi: $e')));
    } finally {
      setState(() {
        isSending = false;
      });
    }
  }

  Widget _buildActionButtons() {
    if (searchResult == null) return const SizedBox.shrink();

    // Case 1: No requests sent by either side
    if (relationshipStatus == null) {
      return ElevatedButton(
        onPressed: isSending ? null : () => sendRequest(searchResult!['id']),
        child: const Text('Kết bạn'),
      );
    }
    // Case 2: You've already sent a request
    else if (relationshipStatus == 'sent') {
      return ElevatedButton(
        onPressed: null,
        style: ElevatedButton.styleFrom(backgroundColor: Colors.grey),
        child: const Text('Đã gửi'),
      );
    }
    // Case 3: They sent you a request
    else if (relationshipStatus == 'received') {
      return Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          ElevatedButton(
            onPressed: isSending ? null : () => acceptRequest(),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
            child: const Text('Chấp nhận'),
          ),
          const SizedBox(width: 8),
          ElevatedButton(
            onPressed: isSending ? null : () => rejectRequest(),
            style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('Từ chối'),
          ),
        ],
      );
    }
    // Case 4: Already friends
    else if (relationshipStatus == 'accepted') {
      return ElevatedButton(
        onPressed: null,
        style: ElevatedButton.styleFrom(backgroundColor: Colors.blue),
        child: const Text('Đã là bạn bè'),
      );
    }

    return const SizedBox.shrink();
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
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton(
                  onPressed: searchFriend,
                  child: const Text('Tìm'),
                ),
              ],
            ),
            const SizedBox(height: 20),
            if (searchResult != null)
              ListTile(
                leading: CircleAvatar(
                  backgroundImage:
                      searchResult!['avatar'] != null
                          ? NetworkImage(searchResult!['avatar'])
                          : null,
                  child:
                      searchResult!['avatar'] == null
                          ? const Icon(Icons.person)
                          : null,
                ),
                title: Text(searchResult!['name']),
                subtitle: Text(searchResult!['phoneNumber']),
                trailing: _buildActionButtons(),
              ),
          ],
        ),
      ),
    );
  }
}
