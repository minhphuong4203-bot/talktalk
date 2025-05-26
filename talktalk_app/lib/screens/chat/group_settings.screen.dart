import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:talktalk_app/models/user.model.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/services/user.service.dart';

class GroupSettingsScreen extends StatefulWidget {
  final int conversationId;
  final Map<String, dynamic> groupData;

  const GroupSettingsScreen({
    Key? key,
    required this.conversationId,
    required this.groupData,
  }) : super(key: key);

  @override
  State<GroupSettingsScreen> createState() => _GroupSettingsScreenState();
}

class _GroupSettingsScreenState extends State<GroupSettingsScreen> {
  final ConversationService _conversationService = ConversationService();
  final UserService _userService = UserService();
  final AuthService _authService = AuthService();
  final TextEditingController _nameController = TextEditingController();
  final ImagePicker _picker = ImagePicker();

  bool _isLoading = true;
  bool _isSaving = false;
  Map<String, dynamic> _groupData = {};
  List<Map<String, dynamic>> _participants = [];
  File? _selectedImage;
  int? _currentUserId;
  bool _isOwner = false;
  bool _isAdmin = false;

  @override
  void initState() {
    super.initState();
    _groupData = widget.groupData;
    _nameController.text = _groupData['name'] ?? '';
    _loadGroupDetails();
  }

  Future<void> _loadGroupDetails() async {
    setState(() => _isLoading = true);

    try {
      // Get current user ID
      _currentUserId = await _authService.getCurrentUserId();

      // Get detailed conversation data
      final dynamic conversationData = await _conversationService
          .getConversationById(widget.conversationId);

      if (conversationData != null) {
        // Convert to Map<String, dynamic> explicitly
        final Map<String, dynamic> conversation = Map<String, dynamic>.from(
          conversationData,
        );

        setState(() {
          _groupData = conversation;
          _nameController.text = conversation['name'] ?? '';

          // Extract participants with their roles
          if (conversation['participants'] != null) {
            _participants =
                ((conversation['participants'] as List).map((p) {
                  // Convert each participant to Map<String, dynamic>
                  final Map<String, dynamic> participant =
                      Map<String, dynamic>.from(p);
                  // Convert user data to Map<String, dynamic>
                  final Map<String, dynamic> user =
                      participant['user'] != null
                          ? Map<String, dynamic>.from(participant['user'])
                          : {};

                  return {...user, 'role': participant['role'] ?? 'MEMBER'};
                })).toList();

            // Check if current user is owner or admin
            final currentUserParticipant = _participants.firstWhere(
              (p) => p['id'] == _currentUserId,
              orElse: () => {'role': 'MEMBER'},
            );

            _isOwner = currentUserParticipant['role'] == 'OWNER';
            _isAdmin = currentUserParticipant['role'] == 'ADMIN' || _isOwner;
          }
        });
      }
    } catch (e) {
      print('Error loading group details: $e');
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Không thể tải thông tin nhóm: $e')),
      );
    } finally {
      setState(() => _isLoading = false);
    }
  }

  Future<void> _leaveGroup() async {
    try {
      final currentUserId = await _authService.getCurrentUserId();

      if (currentUserId == null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể xác định người dùng hiện tại')),
        );
        return;
      }

      final confirm = await showDialog<bool>(
        context: context,
        builder:
            (_) => AlertDialog(
              title: Text('Xác nhận thoát nhóm'),
              content: Text('Bạn có chắc muốn rời khỏi nhóm này?'),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(context, false),
                  child: Text('Hủy'),
                ),
                ElevatedButton(
                  onPressed: () => Navigator.pop(context, true),
                  child: Text('Thoát'),
                  style: ElevatedButton.styleFrom(backgroundColor: Colors.red),
                ),
              ],
            ),
      );

      if (confirm == true) {
        await _conversationService.leaveGroup(widget.conversationId);
        if (mounted) {
          Navigator.pop(context); // Thoát màn hình cài đặt nhóm
          ScaffoldMessenger.of(
            context,
          ).showSnackBar(SnackBar(content: Text('Bạn đã rời khỏi nhóm')));
        }
      }
    } catch (e) {
      print('Lỗi khi thoát nhóm: $e');
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể rời khỏi nhóm')));
    }
  }

  Future<void> _pickImage() async {
    try {
      final XFile? image = await _picker.pickImage(source: ImageSource.gallery);
      if (image != null) {
        setState(() {
          _selectedImage = File(image.path);
        });
      }
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể chọn ảnh: $e')));
    }
  }

  Future<void> _updateGroupInfo() async {
    if (_nameController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Tên nhóm không được để trống')),
      );
      return;
    }

    setState(() => _isSaving = true);

    try {
      final newName = _nameController.text.trim();
      String? avatarUrl;

      // TODO: Implement image upload functionality
      // if (_selectedImage != null) {
      //   avatarUrl = await _uploadImage(_selectedImage!);
      // }

      await _conversationService.updateGroupInfo(
        widget.conversationId,
        newName,
        avatarUrl,
      );

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Cập nhật thông tin nhóm thành công')),
      );

      // Update local data
      setState(() {
        _groupData['name'] = newName;
        if (avatarUrl != null) {
          _groupData['avatar'] = avatarUrl;
        }
      });

      // Return the updated data to previous screen
      Navigator.pop(context, _groupData);
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Không thể cập nhật thông tin nhóm: $e')),
      );
    } finally {
      setState(() => _isSaving = false);
    }
  }

  Future<void> _addMember() async {
    // To be implemented
    try {
      final result = await Navigator.push(
        context,
        MaterialPageRoute(
          builder:
              (_) => AddGroupMemberScreen(
                conversationId: widget.conversationId,
                existingMembers: _participants,
              ),
        ),
      );

      if (result == true) {
        // Reload group details if members were added
        _loadGroupDetails();
      }
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể thêm thành viên: $e')));
    }
  }

  Future<void> _removeMember(int userId) async {
    try {
      await _conversationService.removeUserFromGroup(
        widget.conversationId,
        userId,
      );

      setState(() {
        _participants.removeWhere((p) => p['id'] == userId);
      });

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã xóa thành viên khỏi nhóm')),
      );
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể xóa thành viên: $e')));
    }
  }

  Future<void> _changeUserRole(int userId, String newRole) async {
    try {
      await _conversationService.changeUserRole(
        widget.conversationId,
        userId,
        newRole,
      );

      setState(() {
        final index = _participants.indexWhere((p) => p['id'] == userId);
        if (index != -1) {
          _participants[index]['role'] = newRole;
        }
      });

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã cập nhật quyền thành viên')),
      );
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể cập nhật quyền: $e')));
    }
  }

  Future<void> _showDeleteConfirmationDialog(BuildContext context) async {
    final bool? confirm = await showDialog<bool>(
      context: context,
      builder:
          (context) => AlertDialog(
            title: const Text('Delete Group'),
            content: const Text(
              'Are you sure you want to delete this group? This action cannot be undone. '
              'All messages and data will be permanently removed for all members.',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(context, false),
                child: const Text('CANCEL'),
              ),
              TextButton(
                onPressed: () => Navigator.pop(context, true),
                child: const Text(
                  'DELETE',
                  style: TextStyle(color: Colors.red),
                ),
              ),
            ],
          ),
    );

    if (confirm == true) {
      try {
        await _conversationService.deleteConversation(widget.conversationId);
        if (!mounted) return;

        // Show success message
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Group deleted successfully')),
        );

        // Navigate back to conversations list
        Navigator.of(context).popUntil((route) => route.isFirst);
      } catch (e) {
        if (!mounted) return;
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Error: $e')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Thông tin nhóm'),
        actions: [
          if (_isOwner || _isAdmin)
            IconButton(
              icon: const Icon(Icons.save),
              onPressed: _isSaving ? null : _updateGroupInfo,
            ),
        ],
      ),
      body:
          _isLoading
              ? const Center(child: CircularProgressIndicator())
              : SingleChildScrollView(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Group avatar and name
                    _buildGroupHeader(),

                    const Divider(height: 32),

                    // Member management section
                    _buildMemberSection(),

                    const Divider(height: 32),

                    // Group actions section
                    _buildGroupActions(context),
                    Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16.0,
                        vertical: 24.0,
                      ),
                      child: ElevatedButton.icon(
                        onPressed: _leaveGroup,
                        icon: Icon(Icons.exit_to_app),
                        label: Text('Thoát nhóm'),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.red,
                          foregroundColor: Colors.white,
                          minimumSize: Size(double.infinity, 48),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
    );
  }

  Widget _buildGroupHeader() {
    return Padding(
      padding: const EdgeInsets.all(16.0),
      child: Column(
        children: [
          GestureDetector(
            onTap: (_isOwner || _isAdmin) ? _pickImage : null,
            child: Stack(
              children: [
                CircleAvatar(
                  radius: 50,
                  backgroundImage:
                      _selectedImage != null
                          ? FileImage(_selectedImage!)
                          : (_groupData['avatar'] != null
                              ? NetworkImage(_groupData['avatar'])
                              : null),
                  child:
                      (_selectedImage == null && _groupData['avatar'] == null)
                          ? Icon(
                            Icons.group,
                            size: 50,
                            color: Theme.of(context).colorScheme.primary,
                          )
                          : null,
                ),
                if (_isOwner || _isAdmin)
                  Positioned(
                    bottom: 0,
                    right: 0,
                    child: CircleAvatar(
                      radius: 18,
                      backgroundColor: Theme.of(context).colorScheme.primary,
                      child: const Icon(
                        Icons.camera_alt,
                        color: Colors.white,
                        size: 18,
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (_isOwner || _isAdmin)
            TextField(
              controller: _nameController,
              decoration: const InputDecoration(
                labelText: 'Tên nhóm',
                border: OutlineInputBorder(),
              ),
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            )
          else
            Text(
              _groupData['name'] ?? 'Nhóm chat',
              style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold),
              textAlign: TextAlign.center,
            ),
        ],
      ),
    );
  }

  Widget _buildMemberSection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16.0),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Thành viên (${_participants.length})',
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                ),
              ),
              if (_isOwner || _isAdmin)
                ElevatedButton.icon(
                  onPressed: _addMember,
                  icon: const Icon(Icons.person_add),
                  label: const Text('Thêm'),
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        ListView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: _participants.length,
          itemBuilder: (context, index) {
            final participant = _participants[index];
            final isCurrentUser = participant['id'] == _currentUserId;
            final role = participant['role'] ?? 'MEMBER';

            return ListTile(
              leading: CircleAvatar(
                backgroundImage:
                    participant['avatar'] != null
                        ? NetworkImage(participant['avatar'])
                        : null,
                child:
                    participant['avatar'] == null
                        ? Text(
                          (participant['name'] ?? 'U')
                              .substring(0, 1)
                              .toUpperCase(),
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            color: Theme.of(context).colorScheme.primary,
                          ),
                        )
                        : null,
              ),
              title: Text(
                '${participant['name'] ?? 'Unknown User'}${isCurrentUser ? ' (Bạn)' : ''}',
              ),
              subtitle: Text(
                _getRoleName(role),
                style: TextStyle(color: _getRoleColor(role, context)),
              ),
              trailing:
                  _isOwner && !isCurrentUser
                      ? PopupMenuButton<String>(
                        onSelected: (value) {
                          if (value == 'remove') {
                            _removeMember(participant['id']);
                          } else if (value.startsWith('role_')) {
                            final newRole = value.substring(5);
                            _changeUserRole(participant['id'], newRole);
                          }
                        },
                        itemBuilder:
                            (context) => [
                              if (role != 'ADMIN')
                                const PopupMenuItem(
                                  value: 'role_ADMIN',
                                  child: Text('Đặt làm quản trị viên'),
                                ),
                              if (role != 'MEMBER')
                                const PopupMenuItem(
                                  value: 'role_MEMBER',
                                  child: Text('Đặt làm thành viên'),
                                ),
                              const PopupMenuItem(
                                value: 'remove',
                                child: Text(
                                  'Xóa khỏi nhóm',
                                  style: TextStyle(color: Colors.red),
                                ),
                              ),
                            ],
                      )
                      : (_isAdmin && !isCurrentUser && role == 'MEMBER'
                          ? IconButton(
                            icon: const Icon(
                              Icons.remove_circle_outline,
                              color: Colors.red,
                            ),
                            onPressed: () => _removeMember(participant['id']),
                          )
                          : null),
            );
          },
        ),
      ],
    );
  }

  Widget _buildGroupActions(BuildContext context) {
    return Column(
      children: [
        if (_isOwner)
          ListTile(
            leading: const Icon(Icons.delete_forever, color: Colors.red),
            title: const Text(
              'Delete Group',
              style: TextStyle(color: Colors.red),
            ),
            onTap: () => _showDeleteConfirmationDialog(context),
          ),
      ],
    );
  }

  String _getRoleName(String role) {
    switch (role) {
      case 'OWNER':
        return 'Người tạo nhóm';
      case 'ADMIN':
        return 'Quản trị viên';
      case 'MEMBER':
        return 'Thành viên';
      default:
        return 'Thành viên';
    }
  }

  Color _getRoleColor(String role, BuildContext context) {
    switch (role) {
      case 'OWNER':
        return Colors.red;
      case 'ADMIN':
        return Theme.of(context).colorScheme.primary;
      default:
        return Theme.of(context).colorScheme.onSurface.withOpacity(0.6);
    }
  }
}

// Add Member Screen
class AddGroupMemberScreen extends StatefulWidget {
  final int conversationId;
  final List<Map<String, dynamic>> existingMembers;

  const AddGroupMemberScreen({
    Key? key,
    required this.conversationId,
    required this.existingMembers,
  }) : super(key: key);

  @override
  State<AddGroupMemberScreen> createState() => _AddGroupMemberScreenState();
}

class _AddGroupMemberScreenState extends State<AddGroupMemberScreen> {
  final UserService _userService = UserService();
  final ConversationService _conversationService = ConversationService();

  bool _isLoading = true;
  List<Map<String, dynamic>> _friends = [];
  List<Map<String, dynamic>> _selectedFriends = [];
  List<int> _existingMemberIds = [];

  @override
  void initState() {
    super.initState();
    _existingMemberIds =
        widget.existingMembers.map((m) => m['id'] as int).toList();
    _loadFriends();
  }

  Future<void> _loadFriends() async {
    setState(() => _isLoading = true);

    try {
      final friends = await _userService.getFriends();
      setState(() {
        _friends =
            List<Map<String, dynamic>>.from(
              friends,
            ).where((f) => !_existingMemberIds.contains(f['id'])).toList();
      });
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Không thể tải danh sách bạn bè: $e')),
      );
    } finally {
      setState(() => _isLoading = false);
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

  Future<void> _addSelectedFriends() async {
    if (_selectedFriends.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Vui lòng chọn ít nhất một người bạn')),
      );
      return;
    }

    setState(() => _isLoading = true);

    try {
      // Add each selected friend to the group
      for (final friend in _selectedFriends) {
        await _conversationService.addUserToGroup(
          widget.conversationId,
          friend['id'],
        );
      }

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Đã thêm thành viên vào nhóm')),
      );

      Navigator.pop(context, true); // Return true to indicate success
    } catch (e) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể thêm thành viên: $e')));
    } finally {
      setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Thêm thành viên'),
        actions: [
          TextButton(
            onPressed: _selectedFriends.isNotEmpty ? _addSelectedFriends : null,
            child: Text(
              'Thêm',
              style: TextStyle(
                color:
                    _selectedFriends.isNotEmpty
                        ? Theme.of(context).colorScheme.primary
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
              : _friends.isEmpty
              ? const Center(
                child: Text('Không còn bạn bè nào để thêm vào nhóm'),
              )
              : Column(
                children: [
                  if (_selectedFriends.isNotEmpty)
                    Container(
                      padding: const EdgeInsets.all(8),
                      color: Theme.of(context).colorScheme.surface,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Padding(
                            padding: const EdgeInsets.all(8.0),
                            child: Text(
                              'Đã chọn (${_selectedFriends.length})',
                              style: TextStyle(
                                fontWeight: FontWeight.bold,
                                color: Theme.of(context).colorScheme.primary,
                              ),
                            ),
                          ),
                          SizedBox(
                            height: 60,
                            child: ListView.builder(
                              scrollDirection: Axis.horizontal,
                              itemCount: _selectedFriends.length,
                              itemBuilder: (context, index) {
                                final friend = _selectedFriends[index];
                                return Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 4.0,
                                  ),
                                  child: Column(
                                    children: [
                                      Stack(
                                        children: [
                                          CircleAvatar(
                                            backgroundImage:
                                                friend['avatar'] != null
                                                    ? NetworkImage(
                                                      friend['avatar'],
                                                    )
                                                    : null,
                                            child:
                                                friend['avatar'] == null
                                                    ? Text(
                                                      (friend['name'] ?? 'U')
                                                          .substring(0, 1)
                                                          .toUpperCase(),
                                                    )
                                                    : null,
                                          ),
                                          Positioned(
                                            right: -2,
                                            top: -2,
                                            child: GestureDetector(
                                              onTap:
                                                  () => _toggleFriendSelection(
                                                    friend,
                                                  ),
                                              child: CircleAvatar(
                                                radius: 8,
                                                backgroundColor: Colors.white,
                                                child: Icon(
                                                  Icons.remove_circle,
                                                  color: Colors.red,
                                                  size: 16,
                                                ),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        (friend['name'] ?? 'Unknown')
                                            .split(' ')
                                            .last,
                                        style: const TextStyle(fontSize: 12),
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
                  Expanded(
                    child: ListView.builder(
                      itemCount: _friends.length,
                      itemBuilder: (context, index) {
                        final friend = _friends[index];
                        final isSelected = _selectedFriends.any(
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
                                    ? Text(
                                      (friend['name'] ?? 'U')
                                          .substring(0, 1)
                                          .toUpperCase(),
                                    )
                                    : null,
                          ),
                          title: Text(friend['name'] ?? 'Unknown'),
                          trailing:
                              isSelected
                                  ? Icon(
                                    Icons.check_circle,
                                    color:
                                        Theme.of(context).colorScheme.primary,
                                  )
                                  : const Icon(Icons.add_circle_outline),
                          onTap: () => _toggleFriendSelection(friend),
                        );
                      },
                    ),
                  ),
                ],
              ),
    );
  }
}
