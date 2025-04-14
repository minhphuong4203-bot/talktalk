import 'package:flutter/material.dart';
import '../services/user.service.dart';

class FriendRequestDialog extends StatefulWidget {
  final String? accessToken;
  const FriendRequestDialog({Key? key, this.accessToken}) : super(key: key);

  @override
  State<FriendRequestDialog> createState() => _FriendRequestDialogState();
}

class _FriendRequestDialogState extends State<FriendRequestDialog> {
  List<dynamic> _requests = [];
  final UserService _userService = UserService();
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _fetchRequests();
  }

  Future<void> _fetchRequests() async {
    try {
      final requests = await _userService.getFriendRequests();
      setState(() {
        _requests = requests;
        _loading = false;
      });
    } catch (e) {
      print('Lỗi lấy lời mời: $e');
      setState(() => _loading = false);
    }
  }

  Future<void> _accept(int requestId, int senderId) async {
    try {
      await _userService.changeFriendStatus(requestId, 'ACCEPTED');
      await _userService.createConversation(senderId); // đã thay đổi ở đây
      _fetchRequests();
    } catch (e) {
      print('Lỗi khi chấp nhận lời mời: $e');
    }
  }

  Future<void> _reject(int requestId) async {
    try {
      await _userService.changeFriendStatus(requestId, 'REJECTED');
      await _userService.deleteFriendRequest(requestId);
      _fetchRequests();
    } catch (e) {
      print('Lỗi khi từ chối lời mời: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text("Lời mời kết bạn"),
      content:
          _loading
              ? const SizedBox(
                height: 100,
                child: Center(child: CircularProgressIndicator()),
              )
              : SizedBox(
                width: double.maxFinite,
                child:
                    _requests.isEmpty
                        ? const Text("Không có lời mời nào.")
                        : ListView.builder(
                          shrinkWrap: true,
                          itemCount: _requests.length,
                          itemBuilder: (context, index) {
                            final request = _requests[index];
                            final sender = request['sender'];

                            return ListTile(
                              leading: CircleAvatar(
                                backgroundImage: NetworkImage(
                                  sender['avatar'] ?? '',
                                ),
                              ),
                              title: Text(sender['name']),
                              subtitle: Text(sender['phoneNumber']),
                              trailing: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  IconButton(
                                    icon: const Icon(
                                      Icons.check,
                                      color: Colors.green,
                                    ),
                                    onPressed:
                                        () => _accept(
                                          request['id'],
                                          sender['id'],
                                        ),
                                  ),
                                  IconButton(
                                    icon: const Icon(
                                      Icons.close,
                                      color: Colors.red,
                                    ),
                                    onPressed: () => _reject(request['id']),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
              ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text("Đóng"),
        ),
      ],
    );
  }
}
