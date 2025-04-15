// conversation_screen.dart
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:talktalk_app/screens/chat/chat.screen.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import '../services/user.service.dart';
import '../models/user.model.dart';

class ConversationsScreen extends StatefulWidget {
  const ConversationsScreen({super.key});

  @override
  State<ConversationsScreen> createState() => ConversationsScreenState();
}

class ConversationsScreenState extends State<ConversationsScreen> {
  final _userService = UserService();
  List<dynamic> _conversations = [];
  bool _isLoading = true;
  UserModel? user;
  final TextEditingController _searchController = TextEditingController();
  bool _isSearching = false;
  List<dynamic> _filteredConversations = [];

  Future<void> reloadConversations() async {
    await _fetchConversations();
  }

  @override
  void initState() {
    super.initState();
    fetchUserInfo();
    _fetchConversations();
    _searchController.addListener(_filterConversations);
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
            final name = otherUser['name']?.toLowerCase() ?? '';
            return name.contains(query);
          }).toList();
    });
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
      final data = await _userService.getConversations();
      setState(() {
        _conversations = data;
        _filteredConversations = data;
        _isLoading = false;
      });
    } catch (e) {
      setState(() => _isLoading = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Lỗi khi tải danh sách trò chuyện'),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  @override
  void dispose() {
    _searchController.removeListener(_filterConversations);
    _searchController.dispose();
    super.dispose();
  }

  void _onSelectFriend(Map friend) async {
    final myId = user?.id;
    final friendId = friend['id'];

    final conversations = await ConversationService().getMyConversations();

    Map? conversation = conversations.firstWhere(
      (conv) =>
          (conv['participants'] as List).any((u) => u['id'] == myId) &&
          (conv['participants'] as List).any((u) => u['id'] == friendId),
      orElse: () => null,
    );

    int conversationId;
    if (conversation != null) {
      conversationId = conversation['id'];
    } else {
      final newConv = await ConversationService().createConversation(friendId);
      conversationId = newConv!['id'];
      await _fetchConversations();
    }

    Navigator.push(
      context,
      MaterialPageRoute(
        builder:
            (_) => ChatScreen(
              conversationId: conversationId,
              receiverUser: Map<String, dynamic>.from(friend),
            ),
      ),
    );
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
        elevation: 0,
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
                    );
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
            return const SizedBox.shrink();
          }

          final hasUnread =
              conv['unreadCount'] != null && conv['unreadCount'] > 0;

          return ListTile(
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 16,
              vertical: 8,
            ),
            leading: Hero(
              tag: 'avatar_${otherUser['id']}',
              child: CircleAvatar(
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
                    conv['lastMessage']?['content'] ?? 'Chưa có tin nhắn',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color:
                          hasUnread
                              ? colorScheme.onSurface
                              : colorScheme.onSurface.withOpacity(0.6),
                      fontWeight:
                          hasUnread ? FontWeight.w500 : FontWeight.normal,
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
              );
            },
          );
        },
      ),
    );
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
                  suffixIcon: IconButton(
                    icon: const Icon(Icons.clear),
                    onPressed: () {
                      _searchController.clear();
                    },
                  ),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                    borderSide: BorderSide.none,
                  ),
                  filled: true,
                  fillColor: Colors.grey.withOpacity(0.1),
                ),
              ),
              const SizedBox(height: 16),
              Expanded(
                child:
                    _filteredConversations.isEmpty
                        ? Center(
                          child: Text(
                            'Không tìm thấy kết quả',
                            style: TextStyle(fontSize: 16, color: Colors.grey),
                          ),
                        )
                        : ListView.builder(
                          controller: scrollController,
                          itemCount: _filteredConversations.length,
                          itemBuilder: (context, index) {
                            final conv = _filteredConversations[index];
                            final otherUser = Map<String, dynamic>.from(
                              (conv['participants'] as List).firstWhere(
                                (u) => u['id'] != user?.id,
                                orElse: () => <String, dynamic>{},
                              ),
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
                                );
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

  String timeAgo(String isoDate) {
    if (isoDate.isEmpty) return '';

    try {
      final date = DateTime.parse(isoDate);
      final now = DateTime.now();
      final diff = now.difference(date);

      if (diff.inMinutes < 1) return 'Vừa xong';
      if (diff.inMinutes < 60) return '${diff.inMinutes} phút trước';
      if (diff.inHours < 24) return '${diff.inHours} giờ trước';
      if (diff.inDays < 7) return '${diff.inDays} ngày trước';

      return '${date.day}/${date.month}/${date.year}';
    } catch (e) {
      return '';
    }
  }
}
