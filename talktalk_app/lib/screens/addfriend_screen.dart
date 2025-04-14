import 'package:flutter/material.dart';
import 'package:flutter/services.dart'; // Thêm dòng này ở đầu file
import '../services/user.service.dart';

class AddFriendScreen extends StatefulWidget {
  final String? accessToken;
  const AddFriendScreen({Key? key, this.accessToken}) : super(key: key);

  @override
  State<AddFriendScreen> createState() => _AddFriendScreenState();
}

class _AddFriendScreenState extends State<AddFriendScreen> {
  final TextEditingController _phoneController = TextEditingController();
  final UserService _userService = UserService();
  Map<String, dynamic>? searchResult;
  bool isSending = false;
  bool hasSentRequest = false;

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
      setState(() {
        searchResult = user;
        hasSentRequest = false;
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
        hasSentRequest = true;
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
                trailing:
                    hasSentRequest
                        ? ElevatedButton(
                          onPressed: null,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.grey,
                          ),
                          child: const Text('Đã gửi'),
                        )
                        : ElevatedButton(
                          onPressed:
                              isSending
                                  ? null
                                  : () => sendRequest(searchResult!['id']),
                          child: const Text('Kết bạn'),
                        ),
              ),
          ],
        ),
      ),
    );
  }
}
