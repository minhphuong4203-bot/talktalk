import 'package:flutter/material.dart';
<<<<<<< Updated upstream
import '../services/user.service.dart'; // Dịch vụ UserService của bạn
// import 'chat_screen.dart';
import '../models/user.model.dart'; // Model của bạn (UserModel)
=======
import 'package:shared_preferences/shared_preferences.dart';
import 'package:talktalk_app/screens/chat/chat.screen.dart';
import 'package:talktalk_app/screens/chat/chatgroup.screen.dart'; // This contains the CreateGroupScreen class
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:intl/intl.dart';
import '../services/user.service.dart';
import '../models/user.model.dart';
>>>>>>> Stashed changes

class ConversationsScreen extends StatefulWidget {
  const ConversationsScreen({super.key});

  @override
  State<ConversationsScreen> createState() => _ConversationsScreenState();
}

<<<<<<< Updated upstream
class _ConversationsScreenState extends State<ConversationsScreen> {
  final _userService = UserService();
=======
class ConversationsScreenState extends State<ConversationsScreen>
    with WidgetsBindingObserver, RouteAware {
  final _authService = AuthService();
  final _conversationService = ConversationService();
  late SocketService _socketService;
>>>>>>> Stashed changes
  List<dynamic> _conversations = [];
  bool _isLoading = true;
  UserModel? user;

  @override
  void initState() {
    super.initState();
    fetchUserInfo(); // Lấy thông tin người dùng hiện tại khi màn hình khởi tạo
    _fetchConversations();
  }

<<<<<<< Updated upstream
  // Lấy thông tin người dùng và danh sách cuộc trò chuyện
=======
  void _initializeSocket() async {
    final token = await _authService.getAccessToken();
    _socketService = SocketService(token: token);
    await _socketService.connect();

    _socketService.onMessageReceived((data) {
      if (!mounted) return;
      print('ConversationScreen: Nhận tin nhắn mới, cập nhật danh sách');
      _fetchConversations();
    });

    _socketService.onMessageSent((data) {
      if (!mounted) return;
      print('ConversationScreen: Tin nhắn gửi thành công, cập nhật danh sách');
      _fetchConversations();
    });
  }

  void _filterConversations() {
    final query = _searchController.text.toLowerCase();
    if (query.isEmpty) {
      setState(() {
        _filteredConversations = _conversations;
        _isSearching = false;
      });
      return;
    }

    setState(() {
      _isSearching = true;
      _filteredConversations =
          _conversations.where((conv) {
            // Get display name using helper method
            final displayName = _getConversationDisplayName(conv).toLowerCase();
            return displayName.contains(query);
          }).toList();
    });
  }

>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
=======
  void didChangeDependencies() {
    super.didChangeDependencies();
    _routeObserver.subscribe(
      this as RouteAware,
      ModalRoute.of(context) as PageRoute,
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _searchController.removeListener(_filterConversations);
    _searchController.dispose();
    _socketService.disconnect();
    _messageSubscription?.cancel();
    super.dispose();
  }

  @override
  void didPopNext() {
    // Khi quay lại từ một màn hình khác, cập nhật danh sách
    _fetchConversations();
    // Call the parent implementation of didPopNext from RouteAware
    _routeObserver.subscribe(this, ModalRoute.of(context) as PageRoute);
  }

  void _onSelectFriend(Map friend) async {
    try {
      final myId = await _authService.getCurrentUserId();
      final friendId = friend['id'];

      print("=== SELECTING FRIEND ===");
      print("Friend info: $friend");
      print("Current user: $myId, Friend: $friendId");

      if (myId == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Lỗi xác thực người dùng')),
        );
        return;
      }

      if (myId == friendId) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Không thể chat với chính mình')),
        );
        return;
      }

      setState(() => _isLoading = true);

      // Find existing conversation
      print("Tìm cuộc trò chuyện hiện có giữa $myId và $friendId");
      await _fetchConversations();

      Map<String, dynamic>? existingConversation;
      for (var conv in _conversations) {
        if (conv['participants'] == null || !(conv['participants'] is List))
          continue;

        final participantIds =
            (conv['participants'] as List).map((p) => p['id']).toList();

        if (participantIds.contains(myId) &&
            participantIds.contains(friendId) &&
            participantIds.length == 2) {
          existingConversation = Map<String, dynamic>.from(conv);
          print("Tìm thấy cuộc trò chuyện hiện có: ${conv['id']}");
          break;
        }
      }

      // Create new conversation if none exists
      if (existingConversation == null) {
        print("Không tìm thấy cuộc trò chuyện hiện có, đang tạo mới...");
        final newConversation = await _conversationService.createConversation(
          friendId,
        );

        if (newConversation == null) {
          throw Exception("Không thể tạo cuộc trò chuyện mới");
        }

        existingConversation = newConversation;
        print(
          "Đã tạo cuộc trò chuyện mới với ID: ${existingConversation['id']}",
        );
      }

      setState(() => _isLoading = false);

      if (mounted && existingConversation != null) {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder:
                (_) => ChatScreen(
                  conversationId: existingConversation?['id'],
                  receiverUser: friend.cast<String, dynamic>(),
                ),
          ),
        ).then((_) {
          _fetchConversations();
        });
      }
    } catch (e) {
      setState(() => _isLoading = false);
      print("Error selecting friend: $e");
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Lỗi: $e')));
    }
  }

  String timeAgo(String isoDate) {
    if (isoDate.isEmpty) return '';

    try {
      final date = DateTime.parse(isoDate);
      final now = DateTime.now();
      final difference = now.difference(date);

      if (difference.inDays > 0) {
        if (difference.inDays == 1) return 'Hôm qua';

        if (difference.inDays < 7) {
          return DateFormat('EEEE').format(date);
        }

        return DateFormat('dd/MM/yyyy').format(date);
      } else if (difference.inHours > 0) {
        return '${difference.inHours} giờ trước';
      } else if (difference.inMinutes > 0) {
        return '${difference.inMinutes} phút trước';
      } else {
        return 'Vừa xong';
      }
    } catch (e) {
      return '';
    }
  }

  String _getConversationDisplayName(Map<String, dynamic> conversation) {
    // First check if this is a group with a name
    if (conversation['isGroup'] == true &&
        conversation['name'] != null &&
        conversation['name'].toString().isNotEmpty) {
      return conversation['name'].toString();
    }

    // If it's not a named group, look for other participant
    final participants = conversation['participants'] as List?;
    if (participants == null || participants.isEmpty) {
      return 'Chưa có tên';
    }

    // Try to find other participant (not current user)
    final currentUserId = user?.id;
    if (currentUserId != null) {
      for (final participant in participants) {
        if (participant['id'] != currentUserId && participant['name'] != null) {
          return participant['name'].toString();
        }
      }
    }

    // Fallback: use first participant's name or default
    return participants.first['name'] ?? 'Chưa có tên';
  }

  Map<String, dynamic> _getOtherParticipant(
    List participants,
    int? currentUserId,
  ) {
    if (participants.isEmpty) {
      return {'id': -1, 'name': 'Unknown User'};
    }

    for (final participant in participants) {
      final user = participant['user'];
      if (user != null && user['id'] != currentUserId && user['name'] != null) {
        return Map<String, dynamic>.from(user);
      }
    }

    // fallback nếu không tìm thấy
    final fallbackUser = participants.first['user'];
    return fallbackUser != null
        ? Map<String, dynamic>.from(fallbackUser)
        : {'id': -1, 'name': 'Unknown User'};
  }

  @override
>>>>>>> Stashed changes
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Tin nhắn')),
      body:
          _isLoading
              ? const Center(child: CircularProgressIndicator())
<<<<<<< Updated upstream
              : ListView.builder(
                itemCount: _conversations.length,
                itemBuilder: (context, index) {
                  final conv = _conversations[index];
=======
              : _buildConversationsList(),
      floatingActionButton: FloatingActionButton(
        onPressed: () {
          Navigator.push(
            context,
            MaterialPageRoute(builder: (context) => const CreateGroupScreen()),
          ).then((_) => _fetchConversations());
        },
        backgroundColor: colorScheme.primary,
        child: const Icon(Icons.group_add, color: Colors.white),
        tooltip: 'Tạo nhóm trò chuyện mới',
      ),
      floatingActionButtonLocation: FloatingActionButtonLocation.startFloat,
    );
  }
>>>>>>> Stashed changes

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
<<<<<<< Updated upstream
    );
  }

  String timeAgo(String isoDate) {
    final date = DateTime.parse(isoDate);
    final diff = DateTime.now().difference(date);
    if (diff.inMinutes < 60) return '${diff.inMinutes} phút trước';
    if (diff.inHours < 24) return '${diff.inHours} giờ trước';
    return '${diff.inDays} ngày trước';
=======
            ],
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _fetchConversations,
      child: ListView.separated(
        itemCount: displayList.length,
        separatorBuilder:
            (context, index) => const Divider(height: 1, indent: 72),
        itemBuilder: (context, index) {
          final conv = displayList[index];

          // Check if this is a group conversation (use isGroup flag if available)
          final bool isGroup =
              conv['isGroup'] == true ||
              (conv['participants'] as List).length > 2;

          // Use conversation name if available, otherwise get the other participant's name
          String displayName;
          Widget avatarWidget;

          if ((conv['isGroup'] == true) ||
              (isGroup &&
                  conv['name'] != null &&
                  conv['name'].toString().isNotEmpty)) {
            // For group chats with a name
            displayName = conv['name']?.toString() ?? 'Nhóm chat';
            avatarWidget = CircleAvatar(
              backgroundColor: colorScheme.primary.withOpacity(0.1),
              backgroundImage:
                  conv['avatar'] != null ? NetworkImage(conv['avatar']) : null,
              child:
                  conv['avatar'] == null
                      ? Icon(Icons.group, color: colorScheme.primary)
                      : null,
            );
          } else {
            // For 1:1 chats
            final otherUser = _getOtherParticipant(
              conv['participants'] as List,
              user?.id,
            );

            displayName = otherUser['name'] ?? 'Chưa có tên';
            avatarWidget = CircleAvatar(
              backgroundImage:
                  otherUser['avatar'] != null
                      ? NetworkImage(otherUser['avatar'])
                      : null,
              child:
                  otherUser['avatar'] == null
                      ? Text(
                        (otherUser['name'] ?? 'U')
                            .substring(0, 1)
                            .toUpperCase(),
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.bold,
                          color: colorScheme.primary,
                        ),
                      )
                      : null,
            );
          }

          final messageContent = _getMessageContent(conv);
          final hasUnread = _hasUnreadMessages(conv);

          return ListTile(
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 16,
              vertical: 8,
            ),
            leading: avatarWidget,
            title: Text(
              displayName,
              style: TextStyle(
                fontWeight: hasUnread ? FontWeight.bold : FontWeight.normal,
                fontSize: 16,
              ),
            ),
            subtitle: Row(
              children: [
                Expanded(
                  child: Text(
                    messageContent,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color:
                          hasUnread
                              ? colorScheme.onSurface
                              : colorScheme.onSurface.withOpacity(0.6),
                      fontWeight:
                          hasUnread ? FontWeight.w500 : FontWeight.normal,
                      fontStyle:
                          conv['lastMessage']?['isDeleted'] == true
                              ? FontStyle.italic
                              : FontStyle.normal,
                    ),
                  ),
                ),
                if (hasUnread)
                  Container(
                    margin: const EdgeInsets.only(left: 4),
                    width: 8,
                    height: 8,
                    decoration: BoxDecoration(
                      color: colorScheme.primary,
                      shape: BoxShape.circle,
                    ),
                  ),
              ],
            ),
            trailing: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  timeAgo(conv['lastMessage']?['createdAt'] ?? ''),
                  style: TextStyle(
                    fontSize: 12,
                    color: colorScheme.onSurface.withOpacity(0.5),
                  ),
                ),
                const SizedBox(height: 4),
                if (hasUnread)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: colorScheme.primary,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      '${conv['unreadCount']}',
                      style: TextStyle(
                        color: colorScheme.onPrimary,
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
              ],
            ),
            onTap: () {
              Map<String, dynamic> receiverUser;

              if (isGroup) {
                // For group chats, create a placeholder receiverUser with the group name
                receiverUser = {
                  'id': -1,
                  'name': displayName, // Use the already determined displayName
                  'isGroup': true,
                };
              } else {
                // For 1:1 chats, find the other participant
                receiverUser = _getOtherParticipant(
                  conv['participants'] as List,
                  user?.id,
                );
              }

              Navigator.push(
                context,
                MaterialPageRoute(
                  builder:
                      (_) => ChatScreen(
                        conversationId: conv['id'],
                        receiverUser: receiverUser,
                        isGroup:
                            conv['isGroup'] ==
                            true, // Use the flag from backend
                      ),
                ),
              ).then((_) => _fetchConversations());
            },
          );
        },
      ),
    );
  }

  String _getMessageContent(Map conversation) {
    final lastMessage = conversation['lastMessage'];
    if (lastMessage == null) {
      return 'Chưa có tin nhắn';
    }

    if (lastMessage['isDeleted'] == true) {
      return 'Tin nhắn đã bị xóa';
    }

    if ((lastMessage['mediaAttachments'] as List?)?.isNotEmpty == true) {
      return '[Tệp đính kèm]';
    }

    return lastMessage['content'] ?? '';
  }

  bool _hasUnreadMessages(Map conversation) {
    final unreadCount = conversation['unreadCount'] ?? 0;
    return unreadCount > 0;
  }

  Widget _buildSearchSheet(BuildContext context) {
    return DraggableScrollableSheet(
      initialChildSize: 0.9,
      minChildSize: 0.5,
      maxChildSize: 0.95,
      builder: (context, scrollController) {
        return Container(
          decoration: BoxDecoration(
            color: Theme.of(context).scaffoldBackgroundColor,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Column(
            children: [
              Container(
                width: 40,
                height: 4,
                margin: const EdgeInsets.only(bottom: 16),
                decoration: BoxDecoration(
                  color: Colors.grey.withOpacity(0.3),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              TextField(
                controller: _searchController,
                autofocus: true,
                decoration: InputDecoration(
                  hintText: 'Tìm kiếm cuộc trò chuyện',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon:
                      _searchController.text.isNotEmpty
                          ? IconButton(
                            icon: const Icon(Icons.clear),
                            onPressed: () {
                              _searchController.clear();
                            },
                          )
                          : null,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(30),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Expanded(
                child:
                    _filteredConversations.isEmpty
                        ? Center(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.search_off,
                                size: 64,
                                color: Colors.grey.withOpacity(0.5),
                              ),
                              const SizedBox(height: 16),
                              Text(
                                'Không tìm thấy kết quả',
                                style: TextStyle(
                                  fontSize: 16,
                                  color: Theme.of(
                                    context,
                                  ).colorScheme.onSurface.withOpacity(0.7),
                                ),
                              ),
                            ],
                          ),
                        )
                        : ListView.builder(
                          controller: scrollController,
                          itemCount: _filteredConversations.length,
                          itemBuilder: (context, index) {
                            final conv = _filteredConversations[index];

                            // Check if this is a group conversation (use isGroup flag if available)
                            final bool isGroup =
                                conv['isGroup'] == true ||
                                (conv['participants'] as List).length > 2;

                            // Use conversation name if available, otherwise get the other participant's name
                            String displayName;
                            Widget avatarWidget;
                            Map<String, dynamic> receiverUser;

                            if (isGroup &&
                                conv['name'] != null &&
                                conv['name'].isNotEmpty) {
                              // For group chats with a name
                              displayName = conv['name'];
                              avatarWidget = CircleAvatar(
                                backgroundColor: Theme.of(
                                  context,
                                ).colorScheme.primary.withOpacity(0.1),
                                child: Icon(
                                  Icons.group,
                                  color: Theme.of(context).colorScheme.primary,
                                ),
                              );
                              receiverUser = {
                                'id': -1,
                                'name': displayName,
                              }; // Placeholder for group
                            } else {
                              // For 1:1 chats or unnamed groups, get the other participant
                              final otherUser = _getOtherParticipant(
                                conv['participants'] as List,
                                user?.id,
                              );

                              displayName = otherUser['name'] ?? 'Chưa có tên';
                              avatarWidget = CircleAvatar(
                                backgroundImage:
                                    otherUser['avatar'] != null
                                        ? NetworkImage(otherUser['avatar'])
                                        : null,
                                child:
                                    otherUser['avatar'] == null
                                        ? Text(
                                          (otherUser['name'] ?? 'U')
                                              .substring(0, 1)
                                              .toUpperCase(),
                                        )
                                        : null,
                              );
                              receiverUser = Map<String, dynamic>.from(
                                otherUser,
                              );
                            }

                            return ListTile(
                              leading: avatarWidget,
                              title: Text(displayName),
                              onTap: () {
                                Navigator.pop(context); // Đóng sheet tìm kiếm

                                if (isGroup) {
                                  // Navigate to group chat
                                  Navigator.push(
                                    context,
                                    MaterialPageRoute(
                                      builder:
                                          (_) => ChatScreen(
                                            conversationId: conv['id'],
                                            receiverUser: receiverUser,
                                            isGroup:
                                                conv['isGroup'] ==
                                                true, // Use the flag from backend
                                          ),
                                    ),
                                  ).then((_) => _fetchConversations());
                                } else {
                                  // Navigate to 1:1 chat
                                  Navigator.push(
                                    context,
                                    MaterialPageRoute(
                                      builder:
                                          (_) => ChatScreen(
                                            conversationId: conv['id'],
                                            receiverUser: receiverUser,
                                            isGroup:
                                                conv['isGroup'] ==
                                                true, // Use the flag from backend
                                          ),
                                    ),
                                  ).then((_) => _fetchConversations());
                                }
                              },
                            );
                          },
                        ),
              ),
            ],
          ),
        );
      },
    );
>>>>>>> Stashed changes
  }
}
