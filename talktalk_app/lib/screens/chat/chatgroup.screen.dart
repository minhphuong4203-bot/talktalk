import 'package:flutter/material.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/services/user.service.dart';
import 'package:talktalk_app/screens/chat/chat.screen.dart';

class CreateGroupScreen extends StatefulWidget {
  const CreateGroupScreen({Key? key}) : super(key: key);

  @override
  State<CreateGroupScreen> createState() => _CreateGroupScreenState();
}

class _CreateGroupScreenState extends State<CreateGroupScreen> {
  final TextEditingController _nameController = TextEditingController();
  final ConversationService _conversationService = ConversationService();
  final UserService _userService = UserService();

  bool _isLoading = false;
  List<Map<String, dynamic>> _friends = [];
  List<Map<String, dynamic>> _selectedFriends = [];
  final Set<int> _existingMemberIds = {};

  @override
  void initState() {
    super.initState();
    _loadFriends();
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
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Vui lòng nhập tên nhóm')));
      return;
    }

    if (_selectedFriends.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Vui lòng chọn ít nhất một người bạn')),
      );
      return;
    }

    setState(() => _isLoading = true);
    try {
      final List<int> participantIds =
          _selectedFriends.map((friend) => friend['id'] as int).toList();

      final response = await _conversationService.createGroupConversation(
        _nameController.text.trim(),
        participantIds,
      );

      if (!mounted) return;

      // Navigate to the new group chat
      Navigator.of(context).pop(); // Close group creation screen

      Navigator.of(context).push(
        MaterialPageRoute(
          builder:
              (context) => ChatScreen(
                conversationId: response['id'],
                receiverUser: {'id': 0, 'name': response['name']},
              ),
        ),
      );

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Nhóm đã được tạo thành công')),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể tạo nhóm: $e')));
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Tạo nhóm chat mới'),
        actions: [
          TextButton(
            onPressed: _selectedFriends.isNotEmpty ? _createGroup : null,
            child: Text(
              'Tạo',
              style: TextStyle(
                color:
                    _selectedFriends.isNotEmpty
                        ? Theme.of(context).primaryColor
                        : Colors.grey,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
      ),
      body:
          _isLoading
              ? const Center(child: CircularProgressIndicator())
              : Column(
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
                  if (_selectedFriends.isNotEmpty) ...[
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16.0),
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: Text(
                          'Đã chọn ${_selectedFriends.length} người',
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                      ),
                    ),
                    Container(
                      height: 90,
                      padding: const EdgeInsets.symmetric(vertical: 8.0),
                      child: ListView.builder(
                        scrollDirection: Axis.horizontal,
                        itemCount: _selectedFriends.length,
                        itemBuilder: (context, index) {
                          final friend = _selectedFriends[index];
                          return Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8.0,
                            ),
                            child: Column(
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
                                              ? Text(friend['name'][0])
                                              : null,
                                    ),
                                    Positioned(
                                      right: 0,
                                      top: 0,
                                      child: GestureDetector(
                                        onTap:
                                            () =>
                                                _toggleFriendSelection(friend),
                                        child: Container(
                                          padding: const EdgeInsets.all(2),
                                          decoration: BoxDecoration(
                                            color: Colors.white,
                                            shape: BoxShape.circle,
                                          ),
                                          child: Icon(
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
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: Text(
                        'Bạn bè',
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 16,
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    child:
                        _friends.isEmpty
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
                                            ? Text(friend['name'][0])
                                            : null,
                                  ),
                                  title: Text(friend['name']),
                                  trailing: Checkbox(
                                    value: isSelected,
                                    onChanged:
                                        (_) => _toggleFriendSelection(friend),
                                  ),
                                  onTap: () => _toggleFriendSelection(friend),
                                );
                              },
                            ),
                  ),
                ],
              ),
    );
  }

  @override
  void dispose() {
    _nameController.dispose();
    super.dispose();
  }
}
