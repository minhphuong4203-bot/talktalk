import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import '../services/user.service.dart';
import '../models/user.model.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:talktalk_app/screens/chat/chat.screen.dart';
import 'package:talktalk_app/screens/chat/chatgroup.screen.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/widgets/conversation/friendRequestBadge.widget.dart';
import '../screens/friend_request_dialog.dart';

class ConversationsScreen extends StatefulWidget {
  const ConversationsScreen({super.key});

  @override
  State<ConversationsScreen> createState() => ConversationsScreenState();
}

class ConversationsScreenState extends State<ConversationsScreen>
    with WidgetsBindingObserver, RouteAware {
  // final _userService = UserService();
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
  StreamSubscription? _friendAcceptedSubscription;
  StreamSubscription? _conversationCreatedSubscription;
  StreamSubscription? _conversationUpdatedSubscription;
  final RouteObserver<PageRoute> _routeObserver = RouteObserver();
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    fetchUserInfo();
    _fetchConversations();
    _searchController.addListener(_filterConversations);
    _initializeSocket();
    
    // Lắng nghe các sự kiện tin nhắn mới
    _messageSubscription = SocketService.messageStream.listen((data) {
      if (mounted) {
        print('ConversationScreen: Stream nhận được sự kiện tin nhắn mới');
        
        // Tìm conversation trong danh sách và cập nhật
        final conversationId = data['conversationId'];
        final conversationIndex = _conversations.indexWhere((conv) => conv['id'] == conversationId);
        
        if (conversationIndex >= 0) {
          // Cập nhật lastMessage của conversation này
          setState(() {
            final updatedConversation = Map<String, dynamic>.from(_conversations[conversationIndex]);
            updatedConversation['lastMessage'] = data;
            
            // Xử lý unreadCount
            final currentUserId = user?.id;
            if (data['senderId'] != currentUserId) {
              updatedConversation['unreadCount'] = (updatedConversation['unreadCount'] ?? 0) + 1;
            }
            
            // Thay thế conversation cũ
            _conversations.removeAt(conversationIndex);
            _conversations.insert(0, updatedConversation); // Di chuyển lên đầu danh sách
            
            // Cập nhật các cuộc trò chuyện được lọc nếu cần
            if (_isSearching) {
              _filterConversations();
            } else {
              _filteredConversations = _conversations;
            }
          });
        } else {
          // Nếu không tìm thấy conversation, có thể là conversation mới
          _fetchConversations();
        }
      }
    });

    // Lắng nghe sự kiện conversation đã được cập nhật
    _conversationUpdatedSubscription = SocketService.conversationUpdatedStream.listen((data) {
      if (mounted) {
        print('ConversationScreen: Stream nhận được sự kiện cập nhật conversation: $data');
        _updateConversationFromEvent(data);
      }
    });

    // Lắng nghe sự kiện conversation mới được tạo
    _conversationCreatedSubscription = SocketService.conversationCreatedStream.listen((data) {
      if (mounted) {
        print('ConversationScreen: Stream nhận được sự kiện conversation mới: $data');
        _handleNewConversation(data);
      }
    });

    // Lắng nghe sự kiện chấp nhận lời mời kết bạn
    _friendAcceptedSubscription = SocketService.friendAcceptedStream.listen((data) {
      if (mounted) {
        print('ConversationScreen: Stream nhận được sự kiện chấp nhận lời mời kết bạn: $data');
        // Chờ một khoảng thời gian ngắn rồi tải lại danh sách
        Future.delayed(Duration(milliseconds: 500), () {
          if (mounted) _fetchConversations();
        });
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

  // Lấy thông tin người dùng và danh sách cuộc trò chuyện

  Future<void> _handleNewConversation(Map<String, dynamic> data) async {
    print('Handling new conversation: $data');

    try {
      final currentUserId = await _authService.getCurrentUserId();

      // Kiểm tra xem người dùng hiện tại có nằm trong danh sách người tham gia không
      List<dynamic> participants = [];
      
      if (data['participants'] != null) {
        // Xử lý khi participants là mảng ID
        participants = data['participants'];
      } else if (data['participantIds'] != null) {
        // Xử lý khi có field participantIds
        participants = data['participantIds'];
      } else if (data['members'] != null) {
        // Xử lý cho trường hợp field members
        participants = data['members'];
      }
      
      bool isParticipant = false;
      
      // Kiểm tra nếu currentUser là thành viên
      if (participants.isNotEmpty) {
        if (participants.contains(currentUserId)) {
          isParticipant = true;
        } else {
          // Kiểm tra nếu participants là một mảng các object
          for (var participant in participants) {
            if (participant is Map && participant['id'] == currentUserId) {
              isParticipant = true;
              break;
            }
          }
        }
      }

      if (isParticipant || data['createdBy'] == currentUserId) {
        // Kiểm tra xem conversation này đã tồn tại chưa
        final conversationId = data['conversationId'] ?? data['id'];
        if (conversationId == null) {
          print('Không tìm thấy ID cuộc trò chuyện trong dữ liệu');
          return;
        }
        
        bool conversationExists = _conversations.any((conv) => conv['id'] == conversationId);

        if (!conversationExists) {
          // Nếu là conversation mới, làm mới danh sách
          await _fetchConversations();

          // Hiển thị thông báo
          if (mounted) {
            final isGroup = data['isGroup'] == true;
            final name = data['name'] ?? 'Cuộc trò chuyện mới';
            
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(isGroup 
                  ? 'Bạn đã được thêm vào nhóm "$name"' 
                  : 'Có cuộc trò chuyện mới được tạo'),
                action: SnackBarAction(
                  label: 'Xem',
                  onPressed: () {
                    // Tìm conversation đã tạo trong danh sách đã tải về
                    final newConversation = _conversations.firstWhere(
                      (conv) => conv['id'] == conversationId,
                      orElse: () => <String, dynamic>{},
                    );
                    
                    if (newConversation.isNotEmpty) {
                      // Lấy thông tin người nhận cho chat 1:1
                      Map<String, dynamic> receiverUser;
                      if (isGroup) {
                        receiverUser = {
                          'id': 0, 
                          'name': newConversation['name'] ?? name,
                          'avatar': newConversation['avatar']
                        };
                      } else {
                        // Logic lấy người nhận cho chat 1:1
                        final otherParticipant = (newConversation['participants'] as List)
                          .firstWhere((p) => p['user']['id'] != currentUserId, 
                                      orElse: () => {'user': {'id': 0, 'name': 'Unknown'}});
                        receiverUser = otherParticipant['user'];
                      }
                      
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => ChatScreen(
                            conversationId: conversationId,
                            receiverUser: receiverUser,
                            isGroup: isGroup,
                          ),
                        ),
                      ).then((_) => _fetchConversations());
                    }
                  },
                ),
              ),
            );
          }
        }
      }
    } catch (e) {
      print('Lỗi xử lý conversation mới: $e');
    }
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

    // Thêm xử lý sự kiện conversation mới được tạo
    _socketService.onConversationCreated((data) {
      if (!mounted) return;
      print('ConversationScreen: Có conversation mới được tạo, xử lý...');
      _handleNewConversation(data);
    });

    // Lắng nghe thêm các sự kiện tạo nhóm
    final groupEventNames = [
      'global:conversation:created',
      'conversation:new',
      'group:created'
    ];
    
    for (final event in groupEventNames) {
      _socketService.socket.on(event, (data) {
        if (!mounted) return;
        print('ConversationScreen: Nhận sự kiện $event');
        _handleNewConversation(data);
      });
    }

    // Lắng nghe sự kiện khi lời mời kết bạn được chấp nhận
    _socketService.socket.on('friend:request:accepted', (data) async {
      print('ConversationScreen: Lời mời kết bạn được chấp nhận: $data');

      try {
        Map<String, dynamic> acceptedData;
        if (data is Map) {
          acceptedData = Map<String, dynamic>.from(data);
        } else {
          acceptedData = jsonDecode(data.toString());
        }

        final currentUserId = await _authService.getCurrentUserId();
        // Nếu người dùng hiện tại là người gửi lời mời kết bán
        if (currentUserId == acceptedData['senderId']) {
          // Chờ một chút để đảm bảo backend đã tạo conversation
          await Future.delayed(Duration(milliseconds: 500));
          // Sau đó tải lại danh sách conversation
          _fetchConversations();
        }
      } catch (e) {
        print('Lỗi xử lý sự kiện chấp nhận kết bạn: $e');
      }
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
    _messageSubscription?.cancel();
    _conversationCreatedSubscription?.cancel();
    _conversationUpdatedSubscription?.cancel();
    _friendAcceptedSubscription?.cancel();
    _socketService.disconnect();
    _routeObserver.unsubscribe(this);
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
      final friendName = friend['name'];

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

      // Create new conversation if none exists

      // Nếu không tìm thấy, tạo cuộc trò chuyện mới

      if (existingConversation == null) {
        print("Không tìm thấy cuộc trò chuyện hiện có, đang tạo mới...");
        final newConversation = await _conversationService.createConversation(
          friendId,
          friendName,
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
    final date = DateTime.parse(isoDate);
    final diff = DateTime.now().difference(date);
    if (diff.inMinutes < 60) return '${diff.inMinutes} phút trước';
    if (diff.inHours < 24) return '${diff.inHours} giờ trước';
    return '${diff.inDays} ngày trước';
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
          FriendRequestBadge(
            child: IconButton(
              icon: Icon(Icons.person_add, color: colorScheme.primary),
              onPressed: () async {
                final prefs = await SharedPreferences.getInstance();
                final token = prefs.getString('token');
                if (token != null && mounted) {
                  // Hiển thị dialog lời mời kết bạn
                  showDialog(
                    context: context,
                    builder: (context) => const FriendRequestDialog(),
                  ).then((_) => _fetchConversations());
                }
              },
            ),
          ),
        ],
      ),
      body:
          _isLoading
              ? const Center(child: CircularProgressIndicator())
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

          // Kiểm tra xem có phải là nhóm không
          final bool isGroup = conv['isGroup'] == true;

          Widget leadingWidget;
          String title;
          Map<String, dynamic> receiverUser;

          if (isGroup) {
            // Trường hợp đây là nhóm chat
            title = conv['name'] ?? 'Nhóm chưa có tên';
            leadingWidget = CircleAvatar(
              backgroundImage:
                  conv['avatar'] != null ? NetworkImage(conv['avatar']) : null,
              child: conv['avatar'] == null ? Icon(Icons.group) : null,
            );
            receiverUser = {'id': -1, 'name': title, 'avatar': conv['avatar']};
          } else {
            // Trường hợp chat 1:1 - tìm người dùng khác
            Map<String, dynamic>? otherUser;

            for (var participant in (conv['participants'] as List)) {
              if (participant['user']['id'] != user?.id) {
                otherUser = participant['user'];
                break;
              }
            }

            otherUser ??=
                (conv['participants'] as List).isNotEmpty
                    ? (conv['participants'] as List).first['user']
                    : {'id': -1, 'name': 'Người dùng không xác định'};

            title = otherUser?['name'] ?? 'Chưa có tên';
            leadingWidget = CircleAvatar(
              backgroundImage:
                  otherUser?['avatar'] != null
                      ? NetworkImage(otherUser?['avatar'])
                      : null,
              child:
                  otherUser?['avatar'] == null
                      ? Text(
                        (otherUser?['name'] ?? 'U')
                            .substring(0, 1)
                            .toUpperCase(),
                      )
                      : null,
            );
            receiverUser = otherUser!;
          }

          // Lấy nội dung tin nhắn cuối cùng
          final lastMessage = conv['lastMessage'];
          String lastMessageText = 'Chưa có tin nhắn';
          String lastMessageTime = '';

          if (lastMessage != null) {
            if (lastMessage['isDeleted'] == true) {
              lastMessageText = 'Tin nhắn đã bị xóa';
            } else if ((lastMessage['mediaAttachments'] as List?)?.isNotEmpty ==
                true) {
              lastMessageText = '[Hình ảnh]';
            } else {
              lastMessageText = lastMessage['content'] ?? '';
            }

            // Hiển thị thời gian tin nhắn cuối cùng
            if (lastMessage['createdAt'] != null) {
              lastMessageTime = timeAgo(lastMessage['createdAt']);
            }
          }

          return ListTile(
            leading: leadingWidget,
            title: Text(title),
            subtitle: Text(
              lastMessageText,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontWeight:
                    conv['unreadCount'] != null && conv['unreadCount'] > 0
                        ? FontWeight.bold
                        : FontWeight.normal,
                color:
                    conv['unreadCount'] != null && conv['unreadCount'] > 0
                        ? colorScheme.primary
                        : colorScheme.onSurface.withOpacity(0.6),
              ),
            ),
            trailing:
                lastMessageTime.isNotEmpty
                    ? Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          lastMessageTime,
                          style: TextStyle(
                            fontSize: 12,
                            color: colorScheme.onSurface.withOpacity(0.5),
                          ),
                        ),
                        if (conv['unreadCount'] != null &&
                            conv['unreadCount'] > 0)
                          Container(
                            margin: const EdgeInsets.only(top: 4),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: colorScheme.primary,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              '${conv['unreadCount']}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                      ],
                    )
                    : null,
            onTap: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder:
                      (_) => ChatScreen(
                        conversationId: conv['id'],
                        receiverUser: receiverUser,
                        isGroup: isGroup,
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
  }

  // Thêm phương thức mới để cập nhật một conversation từ sự kiện
  void _updateConversationFromEvent(Map<String, dynamic> data) {
    final conversationId = data['conversationId'];
    if (conversationId == null) return;
    
    final index = _conversations.indexWhere((conv) => conv['id'] == conversationId);
    if (index >= 0) {
      setState(() {
        // Tạo bản sao của cuộc trò chuyện hiện tại
        final updatedConv = Map<String, dynamic>.from(_conversations[index]);
        
        // Cập nhật lastMessage nếu có
        if (data['lastMessage'] != null) {
          updatedConv['lastMessage'] = data['lastMessage'];
          
          // Xử lý unreadCount
          final currentUserId = user?.id;
          final senderId = data['lastMessage']['senderId'];
          if (senderId != null && senderId != currentUserId) {
            updatedConv['unreadCount'] = (updatedConv['unreadCount'] ?? 0) + 1;
          }
        }
        
        // Cập nhật các trường khác nếu có
        if (data['name'] != null) updatedConv['name'] = data['name'];
        if (data['avatar'] != null) updatedConv['avatar'] = data['avatar'];
        if (data['isGroup'] != null) updatedConv['isGroup'] = data['isGroup'];
        if (data['unreadCount'] != null) updatedConv['unreadCount'] = data['unreadCount'];
        
        // Loại bỏ conversation cũ
        _conversations.removeAt(index);
        
        // Thêm conversation đã cập nhật vào đầu danh sách
        _conversations.insert(0, updatedConv);
        
        // Cập nhật danh sách đã lọc nếu cần
        if (_isSearching) {
          _filterConversations();
        } else {
          _filteredConversations = _conversations;
        }
      });
    } else {
      // Nếu conversation không tìm thấy trong danh sách, tải lại từ server
      _fetchConversations();
    }
  }
}
