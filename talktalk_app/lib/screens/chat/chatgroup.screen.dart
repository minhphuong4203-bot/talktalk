import 'package:flutter/material.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/services/user.service.dart';
import 'package:talktalk_app/screens/chat/chat.screen.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/services/auth_service.dart';

class CreateGroupScreen extends StatefulWidget {
  const CreateGroupScreen({Key? key}) : super(key: key);

  @override
  State<CreateGroupScreen> createState() => _CreateGroupScreenState();
}

class _CreateGroupScreenState extends State<CreateGroupScreen> {
  final TextEditingController _nameController = TextEditingController();
  final ConversationService _conversationService = ConversationService();
  final UserService _userService = UserService();
  final AuthService _authService = AuthService();
  late SocketService _socketService;

  bool _isLoading = false;
  List<Map<String, dynamic>> _friends = [];
  List<Map<String, dynamic>> _selectedFriends = [];
  final Set<int> _existingMemberIds = {};
  bool _isSocketConnected = false;

  @override
  void initState() {
    super.initState();
    _initializeSocket();
    _loadFriends();
  }

  Future<void> _initializeSocket() async {
    final token = await _authService.getAccessToken();
    _socketService = SocketService(token: token);
    await _socketService.connect();
    setState(() {
      _isSocketConnected = _socketService.isConnected;
    });
  }

  Future<void> _loadFriends() async {
    setState(() => _isLoading = true);

    try {
      // Add debug logging
      print('Fetching friends list...');

      final dynamic friendsData = await _userService.getFriends();

      // Check if friendsData is null or not a list
      if (friendsData == null) {
        throw Exception('Friends data is null');
      }

      print(
        'Friends data received: ${friendsData.runtimeType}, length: ${friendsData is List ? friendsData.length : 'not a list'}',
      );

      // Handle both List<dynamic> and direct Map responses
      List<dynamic> friendsList;
      if (friendsData is List) {
        friendsList = friendsData;
      } else if (friendsData is Map &&
          friendsData.containsKey('data') &&
          friendsData['data'] is List) {
        friendsList = friendsData['data'];
      } else {
        throw Exception('Invalid friends data format');
      }

      setState(() {
        _friends =
            friendsList
                .map((friend) => Map<String, dynamic>.from(friend))
                .toList()
                .where((f) => !_existingMemberIds.contains(f['id']))
                .toList();

        print('Processed ${_friends.length} friends');
      });
    } catch (e) {
      print('Error loading friends: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể tải danh sách bạn bè: $e')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  void _toggleFriendSelection(Map<String, dynamic> friend) {
    setState(() {
      if (_selectedFriends.any((f) => f['id'] == friend['id'])) {
        _selectedFriends.removeWhere((f) => f['id'] == friend['id']);
      } else {
        _selectedFriends.add(friend);
      }
    });
  }

  Future<void> _createGroup() async {
    if (_nameController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Vui lòng nhập tên nhóm')),
      );
      return;
    }

    // Kiểm tra phải chọn ít nhất 2 người để tạo nhóm
    if (_selectedFriends.length < 2) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Vui lòng chọn ít nhất hai người để tạo nhóm')),
      );
      return;
    }

    setState(() => _isLoading = true);
    
    try {
      print("Bắt đầu tạo nhóm chat...");
      final List<int> participantIds = _selectedFriends.map((friend) => friend['id'] as int).toList();

      print("Gọi API createGroupConversation với ${participantIds.length} người tham gia");
      final response = await _conversationService.createGroupConversation(
        _nameController.text.trim(),
        participantIds,
      );

      print("Kết quả tạo nhóm: $response");
      
      if (!mounted) return;

      // Phát sự kiện socket để thông báo có cuộc trò chuyện nhóm mới
      if (_isSocketConnected) {
        try {
          final currentUserId = await _authService.getCurrentUserId();
          
          // Thêm sự kiện tạo nhóm mới
          _socketService.emitEvent('conversation:created', {
            'conversationId': response['id'],
            'name': response['name'],
            'createdBy': currentUserId,
            'isGroup': true,
            'participants': participantIds,
            'timestamp': DateTime.now().toIso8601String()
          });
          
          // Tham gia vào phòng chat nhóm
          _socketService.joinConversation(response['id']);
          
          print('Đã phát sự kiện socket tạo nhóm: ${response['id']}');
        } catch (e) {
          print('Lỗi khi phát sự kiện socket: $e');
        }
      }

      // Navigate to the new group chat
      Navigator.of(context).pop(); // Close group creation screen

      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (context) => ChatScreen(
            conversationId: response['id'],
            receiverUser: {
              'id': 0, 
              'name': response['name'],
              'avatar': response['avatar']
            },
            isGroup: true,
          ),
        ),
      );

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Nhóm đã được tạo thành công')),
      );
    } catch (e) {
      if (!mounted) return;
      print('Chi tiết lỗi tạo nhóm: $e');
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Không thể tạo nhóm: $e')),
      );
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Tạo nhóm chat mới'),
        actions: [
          TextButton(
            onPressed: _selectedFriends.length >= 2 ? _createGroup : null,
            child: Text(
              'Tạo',
              style: TextStyle(
                color: _selectedFriends.length >= 2
                    ? Theme.of(context).primaryColor
                    : Colors.grey,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SafeArea( // Thêm SafeArea để tránh tràn
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: TextField(
                      controller: _nameController,
                      decoration: const InputDecoration(
                        labelText: 'Tên nhóm',
                        border: OutlineInputBorder(),
                      ),
                    ),
                  ),
                  
                  // Hiển thị thông báo yêu cầu chọn ít nhất 2 người
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16.0),
                    child: Text(
                      'Chọn ít nhất 2 người bạn để tạo nhóm',
                      style: TextStyle(
                        color: _selectedFriends.length < 2 ? Colors.red : Colors.green,
                        fontStyle: FontStyle.italic,
                      ),
                    ),
                  ),
                  
                  if (_selectedFriends.isNotEmpty) ...[
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
                      child: Text(
                        'Đã chọn ${_selectedFriends.length} người',
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          color: _selectedFriends.length >= 2 ? Colors.green : Colors.orange
                        ),
                      ),
                    ),
                    SizedBox(
                      height: 90,
                      child: ListView.builder(
                        scrollDirection: Axis.horizontal,
                        itemCount: _selectedFriends.length,
                        padding: const EdgeInsets.symmetric(horizontal: 8.0),
                        itemBuilder: (context, index) {
                          final friend = _selectedFriends[index];
                          return Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 4.0),
                            child: Column(
                              mainAxisSize: MainAxisSize.min, // Thêm để tránh tràn
                              children: [
                                Stack(
                                  children: [
                                    CircleAvatar(
                                      radius: 30,
                                      backgroundImage:
                                          friend['avatar'] != null
                                              ? NetworkImage(friend['avatar'])
                                              : null,
                                      child:
                                          friend['avatar'] == null
                                              ? Text((friend['name'] ?? 'U').substring(0, 1).toUpperCase())
                                              : null,
                                    ),
                                    Positioned(
                                      right: 0,
                                      top: 0,
                                      child: GestureDetector(
                                        onTap: () => _toggleFriendSelection(friend),
                                        child: Container(
                                          padding: const EdgeInsets.all(2),
                                          decoration: const BoxDecoration(
                                            color: Colors.white,
                                            shape: BoxShape.circle,
                                          ),
                                          child: const Icon(
                                            Icons.close,
                                            size: 16,
                                            color: Colors.red,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  friend['name'].toString().length > 8
                                      ? '${friend['name'].toString().substring(0, 8)}...'
                                      : friend['name'].toString(),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    ),
                  ],
                  const Divider(),
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16.0,
                      vertical: 8.0,
                    ),
                    child: Text(
                      'Bạn bè',
                      style: const TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                      ),
                    ),
                  ),
                  Expanded(
                    child: _friends.isEmpty
                        ? const Center(child: Text('Chưa có bạn bè nào'))
                        : ListView.builder(
                            itemCount: _friends.length,
                            itemBuilder: (context, index) {
                              final friend = _friends[index];
                              final bool isSelected = _selectedFriends.any(
                                (f) => f['id'] == friend['id'],
                              );

                              return ListTile(
                                leading: CircleAvatar(
                                  backgroundImage:
                                      friend['avatar'] != null
                                          ? NetworkImage(friend['avatar'])
                                          : null,
                                  child:
                                      friend['avatar'] == null
                                          ? Text((friend['name'] ?? 'U').substring(0, 1).toUpperCase())
                                          : null,
                                ),
                                title: Text(friend['name'] ?? 'Unknown'),
                                trailing: Checkbox(
                                  value: isSelected,
                                  onChanged: (_) => _toggleFriendSelection(friend),
                                ),
                                onTap: () => _toggleFriendSelection(friend),
                              );
                            },
                          ),
                  ),
                ],
              ),
            ),
    );
  }

  @override
  void dispose() {
    _nameController.dispose();
    super.dispose();
  }
}
