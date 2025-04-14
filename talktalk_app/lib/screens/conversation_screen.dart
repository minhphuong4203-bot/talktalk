import 'package:flutter/material.dart';
import '../services/user.service.dart'; // Dịch vụ UserService của bạn
// import 'chat_screen.dart';
import '../models/user.model.dart'; // Model của bạn (UserModel)

class ConversationsScreen extends StatefulWidget {
  const ConversationsScreen({super.key});

  @override
  State<ConversationsScreen> createState() => _ConversationsScreenState();
}

class _ConversationsScreenState extends State<ConversationsScreen> {
  final _userService = UserService();
  List<dynamic> _conversations = [];
  bool _isLoading = true;
  UserModel? user;

  @override
  void initState() {
    super.initState();
    fetchUserInfo(); // Lấy thông tin người dùng hiện tại khi màn hình khởi tạo
    _fetchConversations();
  }

  // Lấy thông tin người dùng và danh sách cuộc trò chuyện
  Future<void> fetchUserInfo() async {
    try {
      final fetchedUser = await UserService().getMyProfile();
      setState(() {
        user = fetchedUser;
        _isLoading = false;
      });
    } catch (e) {
      print('Lỗi lấy thông tin người dùng: $e');
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _fetchConversations() async {
    try {
      // Giả sử bạn có dịch vụ getConversations() lấy danh sách cuộc trò chuyện
      final data = await _userService.getConversations();
      setState(() {
        _conversations = data;
        _isLoading = false;
      });
    } catch (e) {
      setState(() => _isLoading = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Lỗi khi tải danh sách trò chuyện')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Tin nhắn')),
      body:
          _isLoading
              ? const Center(child: CircularProgressIndicator())
              : ListView.builder(
                itemCount: _conversations.length,
                itemBuilder: (context, index) {
                  final conv = _conversations[index];

                  // Lọc người bạn trong cuộc trò chuyện
                  final otherUser = (conv['participants'] as List<dynamic>)
                      .firstWhere(
                        (u) => u['id'] != user?.id,
                        orElse: () => null,
                      );

                  return ListTile(
                    leading: CircleAvatar(
                      backgroundImage:
                          otherUser['avatar'] != null
                              ? NetworkImage(otherUser['avatar'])
                              : null,
                      child:
                          otherUser['avatar'] == null
                              ? const Icon(Icons.person)
                              : null,
                    ),
                    title: Text(otherUser['name'] ?? 'Chưa có tên'),
                    subtitle: Text(
                      conv['lastMessage']?['content'] ?? 'Chưa có tin nhắn',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    trailing:
                        conv['lastMessage']?['createdAt'] != null
                            ? Text(
                              timeAgo(conv['lastMessage']['createdAt']),
                              style: const TextStyle(fontSize: 12),
                            )
                            : null,
                    onTap: () {
                      // // Chuyển hướng đến màn hình chat với conversationId
                      // Navigator.push(
                      //   context,
                      //   MaterialPageRoute(
                      //     builder:
                      //         (_) => ChatScreen(conversationId: conv['id']),
                      //   ),
                      // );
                    },
                  );
                },
              ),
    );
  }

  String timeAgo(String isoDate) {
    final date = DateTime.parse(isoDate);
    final diff = DateTime.now().difference(date);
    if (diff.inMinutes < 60) return '${diff.inMinutes} phút trước';
    if (diff.inHours < 24) return '${diff.inHours} giờ trước';
    return '${diff.inDays} ngày trước';
  }
}
