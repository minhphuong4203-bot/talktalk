import 'package:flutter/material.dart';
import 'friend_request_dialog.dart';
import 'package:talktalk_app/screens/chat/chat.screen.dart';
import 'package:talktalk_app/services/user.service.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';

class FriendRequestTab extends StatefulWidget {
  const FriendRequestTab({super.key});

  @override
  State<FriendRequestTab> createState() => _FriendRequestTabState();
}

class _FriendRequestTabState extends State<FriendRequestTab> {
  final UserService _userService = UserService();
  final ConversationService _conversationService = ConversationService();
  List<Map<String, dynamic>> _friends = [];
  Map<int, int> _friendToConversationMap =
      {}; // Maps friendId -> conversationId
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadFriendsAndConversations();
  }

  Future<void> _loadFriendsAndConversations() async {
    setState(() {
      _isLoading = true;
    });

    try {
      // Get friends list with better error handling
      List<Map<String, dynamic>> friends = [];
      try {
        friends = await _userService.getFriends();
        // Sort friends alphabetically by name
        friends.sort(
          (a, b) => a['name'].toString().compareTo(b['name'].toString()),
        );
      } catch (e) {
        print('Error loading friends: $e');
        // Use empty list if friends can't be loaded
        friends = [];
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Không thể tải danh sách bạn bè: $e')),
          );
        }
      }

      // Get all conversations with better error handling
      List<dynamic> conversations = [];
      try {
        conversations = await _conversationService.getMyConversations();
      } catch (e) {
        print('Error loading conversations: $e');
        // Continue with empty conversations list
      }

      // Create a map of friendId -> conversationId
      Map<int, int> friendToConversationMap = {};

      // Loop through conversations and map them to friends
      for (var conversation in conversations) {
        // For a 1-1 conversation, check isGroup == false
        if (conversation['isGroup'] == false) {
          final participants = conversation['participants'];
          for (var participant in participants) {
            // Skip if it's the current user
            if (participant['user']['isCurrentUser'] != true) {
              try {
                final userId = participant['user']['id'];
                if (userId != null) {
                  friendToConversationMap[userId] = conversation['id'];
                }
              } catch (e) {
                print('Error processing participant: $e');
                // Skip this participant if there's an error
              }
            }
          }
        }
      }

      if (mounted) {
        setState(() {
          _friends = friends;
          _friendToConversationMap = friendToConversationMap;
          _isLoading = false;
        });
      }
    } catch (e) {
      print('Unexpected error in _loadFriendsAndConversations: $e');
      if (mounted) {
        setState(() {
          _isLoading = false;
          _friends = []; // Set empty friends list on error
        });
      }
    }
  }

  void _showFriendRequestsDialog(BuildContext context) async {
    await showDialog(
      context: context,
      builder: (context) => const FriendRequestDialog(),
    );
    // Refresh friends list after checking requests
    _loadFriendsAndConversations();
  }

  void _openConversation(Map<String, dynamic> friend) async {
    final friendId = friend['id'];
    int? conversationId = _friendToConversationMap[friendId];

    print('Friend ID: $friendId, Type: ${friendId.runtimeType}');
    print('FriendToConversationMap: $_friendToConversationMap');

    try {
      // Show loading indicator
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (context) => const Center(child: CircularProgressIndicator()),
      );

      if (conversationId == null) {
        try {
          print('Tìm cuộc trò chuyện hiện có với friendId: $friendId');

          // Tải lại danh sách cuộc trò chuyện
          final conversations = await _conversationService.getMyConversations();
          print('Conversations count: ${conversations.length}');

          // Debug: In ra tất cả cuộc trò chuyện để kiểm tra
          for (var conversation in conversations) {
            print(
              'Conversation ID: ${conversation['id']}, IsGroup: ${conversation['isGroup']}',
            );

            if (conversation['isGroup'] == false) {
              final participants = conversation['participants'];
              print('Participants count: ${participants.length}');

              for (var participant in participants) {
                try {
                  final userId = participant['user']['id'];
                  final isCurrentUser =
                      participant['user']['isCurrentUser'] ?? false;
                  print(
                    'User ID in conversation: $userId, Type: ${userId.runtimeType}, isCurrentUser: $isCurrentUser',
                  );
                } catch (e) {
                  print('Error getting participant info: $e');
                }
              }
            }
          }

          // Tìm kiếm cuộc trò chuyện (sử dụng == thay vì === để so sánh giá trị)
          for (var conversation in conversations) {
            if (conversation['isGroup'] == false) {
              final participants = conversation['participants'];
              for (var participant in participants) {
                try {
                  final userId = participant['user']['id'];
                  // Chuyển đổi cả hai về cùng kiểu dữ liệu (string) để so sánh
                  if (userId.toString() == friendId.toString()) {
                    conversationId = conversation['id'];
                    print('Tìm thấy ID cuộc trò chuyện: $conversationId');
                    break;
                  }
                } catch (e) {
                  print('Error checking participant: $e');
                }
              }
            }
            if (conversationId != null) break;
          }

          // Nếu không tìm thấy cuộc trò chuyện
          if (conversationId == null) {
            // Đóng loading dialog
            Navigator.pop(context);

            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Không tìm thấy cuộc trò chuyện với người này'),
              ),
            );
            return;
          }
        } catch (e) {
          print('Lỗi khi tìm kiếm cuộc trò chuyện: $e');
          // Đóng loading dialog trước khi hiển thị lỗi
          Navigator.pop(context);

          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Không thể tìm kiếm cuộc trò chuyện: $e')),
          );
          return;
        }
      }

      // Đóng loading dialog
      Navigator.pop(context);

      // Chuyển đến màn hình chat với thông tin cuộc trò chuyện
      print('Chuyển đến chat với conversationId: $conversationId');
      Navigator.of(context).push(
        MaterialPageRoute(
          builder:
              (context) => ChatScreen(
                receiverUser: friend,
                isGroup: false,
                conversationId: conversationId!,
              ),
        ),
      );
    } catch (e) {
      // Đảm bảo dialog loading được đóng khi có lỗi
      if (Navigator.canPop(context)) {
        Navigator.pop(context);
      }
      print('Lỗi không xác định trong _openConversation: $e');
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Lỗi khi mở cuộc trò chuyện: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16.0), // Thêm khoảng cách xung quanh
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          const SizedBox(height: 50),
          Align(
            alignment: Alignment.center,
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
          const SizedBox(height: 24),

          // Friend list section
          const Align(
            alignment: Alignment.centerLeft,
            child: Text(
              "Danh sách bạn bè",
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
          ),
          const SizedBox(height: 12),

          // Friend list
          _isLoading
              ? const Center(child: CircularProgressIndicator())
              : _friends.isEmpty
              ? const Center(
                child: Padding(
                  padding: EdgeInsets.all(24.0),
                  child: Text(
                    "Bạn chưa có người bạn nào",
                    style: TextStyle(
                      fontSize: 16,
                      fontStyle: FontStyle.italic,
                      color: Colors.grey,
                    ),
                  ),
                ),
              )
              : Expanded(
                child: RefreshIndicator(
                  onRefresh: _loadFriendsAndConversations,
                  child: ListView.builder(
                    itemCount: _friends.length,
                    itemBuilder: (context, index) {
                      final friend = _friends[index];
                      return InkWell(
                        onTap: () => _openConversation(friend),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 8.0),
                          child: ListTile(
                            leading: CircleAvatar(
                              backgroundImage:
                                  friend['avatar'] != null
                                      ? NetworkImage(friend['avatar'])
                                      : null,
                              child:
                                  friend['avatar'] == null
                                      ? const Icon(Icons.person)
                                      : null,
                            ),
                            title: Text(friend['name'] ?? 'Không tên'),
                            trailing: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                IconButton(
                                  icon: const Icon(
                                    Icons.call,
                                    color: Colors.green,
                                  ),
                                  tooltip: 'Gọi điện',
                                  onPressed: () {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: Text(
                                          'Gọi cho ${friend['name']}',
                                        ),
                                      ),
                                    );
                                  },
                                ),
                                IconButton(
                                  icon: const Icon(
                                    Icons.videocam,
                                    color: Colors.blue,
                                  ),
                                  tooltip: 'Gọi video',
                                  onPressed: () {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      SnackBar(
                                        content: Text(
                                          'Gọi video với ${friend['name']}',
                                        ),
                                      ),
                                    );
                                  },
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ),
          // Thêm các widget khác ở dưới nếu cần
        ],
      ),
    );
  }
}
