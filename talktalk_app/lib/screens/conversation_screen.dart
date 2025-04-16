import 'dart:async';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:talktalk_app/screens/chat/chat.screen.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:intl/intl.dart';
import '../services/user.service.dart';
import '../models/user.model.dart';

class ConversationsScreen extends StatefulWidget {
  const ConversationsScreen({super.key});

  @override
  State<ConversationsScreen> createState() => ConversationsScreenState();
}

class ConversationsScreenState extends State<ConversationsScreen>
    with WidgetsBindingObserver, RouteAware {
  final _userService = UserService();
  final _authService = AuthService();
  final _conversationService = ConversationService();
  late SocketService _socketService;
  List<dynamic> _conversations = [];
  bool _isLoading = true;
  UserModel? user;
  final TextEditingController _searchController = TextEditingController();
  bool _isSearching = false;
  List<dynamic> _filteredConversations = [];
  StreamSubscription? _messageSubscription;
  final RouteObserver<PageRoute> _routeObserver = RouteObserver();
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    fetchUserInfo();
    _fetchConversations();
    _searchController.addListener(_filterConversations);
    _initializeSocket();

    _messageSubscription = SocketService.messageStream.listen((data) {
      if (mounted) {
        print('ConversationScreen: Stream nhận được sự kiện tin nhắn mới');
        _fetchConversations();
      }
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Khi ứng dụng được mở lại, cập nhật danh sách trò chuyện
    if (state == AppLifecycleState.resumed) {
      _fetchConversations();
    }
  }

  void reloadConversations() {
    _fetchConversations();
  }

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
            final otherUser = (conv['participants'] as List).firstWhere(
              (u) => u['id'] != user?.id,
              orElse: () => null,
            );
            if (otherUser == null) return false;
            final name = otherUser['name']?.toLowerCase() ?? '';
            return name.contains(query);
          }).toList();
    });
  }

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

  Timer? _debounceTimer;
  int _lastFetch = 0;
  Future<void> _fetchConversations() async {
    final now = DateTime.now().millisecondsSinceEpoch;
    if (now - _lastFetch < 1000) {
      _debounceTimer?.cancel();

      _debounceTimer = Timer(Duration(seconds: 1), () {
        _fetchConversationsActual();
      });
      return;
    }

    _fetchConversationsActual();
  }

  Future<void> _fetchConversationsActual() async {
    try {
      setState(() => _isLoading = true);
      final data = await _conversationService.getMyConversations();

      data.sort((a, b) {
        final aLastTime = a['lastMessage']?['createdAt'] ?? '';
        final bLastTime = b['lastMessage']?['createdAt'] ?? '';
        if (aLastTime.isEmpty) return 1;
        if (bLastTime.isEmpty) return -1;
        return DateTime.parse(bLastTime).compareTo(DateTime.parse(aLastTime));
      });

      setState(() {
        _conversations = data;
        _filteredConversations = data;
        _isLoading = false;
        _lastFetch = DateTime.now().millisecondsSinceEpoch;
      });
    } catch (e) {
      setState(() => _isLoading = false);
      _lastFetch = DateTime.now().millisecondsSinceEpoch;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Lỗi khi tải danh sách trò chuyện: $e')),
      );
    }
  }

  @override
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

      // Tìm cuộc trò chuyện hiện có
      print("Tìm cuộc trò chuyện hiện có giữa $myId và $friendId");

      // Tải lại danh sách cuộc trò chuyện
      await _fetchConversations();

      // Tìm trong danh sách hiện có
      Map<String, dynamic>? existingConversation;

      for (var conv in _conversations) {
        if (conv['participants'] == null || !(conv['participants'] is List))
          continue;

        final participantIds =
            (conv['participants'] as List).map((p) => p['id']).toList();

        // Kiểm tra nếu cuộc trò chuyện này có đúng 2 thành viên: tôi và bạn bè
        if (participantIds.contains(myId) &&
            participantIds.contains(friendId) &&
            participantIds.length == 2) {
          existingConversation = Map<String, dynamic>.from(conv);
          print("Tìm thấy cuộc trò chuyện hiện có: ${conv['id']}");
          break;
        }
      }

      // Nếu không tìm thấy, tạo cuộc trò chuyện mới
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

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'TalkTalk',
          style: TextStyle(fontWeight: FontWeight.bold),
        ),
        centerTitle: false,
        actions: [
          IconButton(
            icon: Icon(Icons.search, color: colorScheme.primary),
            onPressed: () {
              showModalBottomSheet(
                context: context,
                isScrollControlled: true,
                backgroundColor: Colors.transparent,
                builder: (context) => _buildSearchSheet(context),
              );
            },
          ),
          IconButton(
            icon: Icon(Icons.person_add, color: colorScheme.primary),
            onPressed: () async {
              final prefs = await SharedPreferences.getInstance();
              final token = prefs.getString('token');
              if (token != null && mounted) {
                Navigator.pushNamed(
                  context,
                  '/add-friend',
                  arguments: {'accessToken': token},
                ).then((_) => _fetchConversations());
              }
            },
          ),
        ],
      ),
      body:
          _isLoading
              ? const Center(child: CircularProgressIndicator())
              : _buildConversationsList(),
    );
  }

  Widget _buildConversationsList() {
    final colorScheme = Theme.of(context).colorScheme;
    final displayList = _isSearching ? _filteredConversations : _conversations;

    if (displayList.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              _isSearching ? Icons.search_off : Icons.chat_bubble_outline,
              size: 72,
              color: colorScheme.primary.withOpacity(0.5),
            ),
            const SizedBox(height: 16),
            Text(
              _isSearching
                  ? 'Không tìm thấy kết quả'
                  : 'Chưa có cuộc trò chuyện nào',
              style: TextStyle(
                fontSize: 18,
                color: colorScheme.onSurface.withOpacity(0.7),
              ),
            ),
            if (!_isSearching) ...[
              const SizedBox(height: 24),
              ElevatedButton.icon(
                onPressed: () async {
                  final prefs = await SharedPreferences.getInstance();
                  final token = prefs.getString('token');
                  if (token != null && mounted) {
                    Navigator.pushNamed(
                      context,
                      '/add-friend',
                      arguments: {'accessToken': token},
                    ).then((_) => _fetchConversations());
                  }
                },
                icon: const Icon(Icons.person_add),
                label: const Text('Thêm bạn mới'),
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 24,
                    vertical: 12,
                  ),
                ),
              ),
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
          final otherUser = (conv['participants'] as List).firstWhere(
            (u) => u['id'] != user?.id,
            orElse: () => null,
          );

          if (otherUser == null) {
            return Container(); // Skip if no other user found
          }

          final messageContent = _getMessageContent(conv);
          final hasUnread = _hasUnreadMessages(conv);

          return ListTile(
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 16,
              vertical: 8,
            ),
            leading: CircleAvatar(
              backgroundColor: colorScheme.primary.withOpacity(0.1),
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
            ),
            title: Text(
              otherUser['name'] ?? 'Chưa có tên',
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
              final receiverUser = Map<String, dynamic>.from(otherUser);

              Navigator.push(
                context,
                MaterialPageRoute(
                  builder:
                      (_) => ChatScreen(
                        conversationId: conv['id'],
                        receiverUser: receiverUser,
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
                            final otherUser = (conv['participants'] as List)
                                .firstWhere(
                                  (u) => u['id'] != user?.id,
                                  orElse: () => <String, dynamic>{},
                                );

                            return ListTile(
                              leading: CircleAvatar(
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
                              ),
                              title: Text(otherUser['name'] ?? 'Chưa có tên'),
                              onTap: () {
                                Navigator.pop(context); // Đóng sheet tìm kiếm
                                Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder:
                                        (_) => ChatScreen(
                                          conversationId: conv['id'],
                                          receiverUser: otherUser,
                                        ),
                                  ),
                                ).then((_) => _fetchConversations());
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
  }
}
