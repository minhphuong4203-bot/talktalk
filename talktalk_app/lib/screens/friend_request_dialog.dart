import 'package:flutter/material.dart';
import 'package:talktalk_app/screens/chat/chat.screen.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/utils/snackbar.util.dart';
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
  final ConversationService _conversationService = ConversationService();
  bool _loading = true;
  Set<int> _processingRequestIds = {};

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

  Future<void> _accept(
    int requestId,
    int senderId,
    Map<String, dynamic> sender,
  ) async {
    setState(() => _processingRequestIds.add(requestId));
    try {
      await _userService.changeFriendStatus(requestId, 'ACCEPTED');
      await _conversationService.createConversation(senderId, sender['name']);

      if (!context.mounted) return;
      showSnackBar(context, 'Đã chấp nhận kết bạn');
      setState(() {
      _requests.removeWhere((r) => r['id'] == requestId);
    });
    } catch (e) {
      print('Lỗi khi chấp nhận lời mời: $e');
    } finally {
      setState(() => _processingRequestIds.remove(requestId));
    }
  }

  Future<void> _reject(int requestId) async {
    setState(() => _processingRequestIds.add(requestId));
    try {
      await _userService.changeFriendStatus(requestId, 'REJECTED');
      await _userService.deleteFriendRequest(requestId);
      setState(() {
        _requests.removeWhere((r) => r['id'] == requestId);
      });
    } catch (e) {
      print('Lỗi khi từ chối lời mời: $e');
    } finally {
      setState(() => _processingRequestIds.remove(requestId));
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
                    _loading
                        ? const SizedBox(
                          height: 120,
                          child: Center(child: CircularProgressIndicator()),
                        )
                        : _requests.isEmpty
                        ? const Text("Không có lời mời nào.")
                        : ListView.builder(
                          shrinkWrap: true,
                          itemCount: _requests.length,
                          itemBuilder: (context, index) {
                            final request = _requests[index];
                            final sender = request['sender'];
                            final requestId = request['id'];
                            final isProcessing = _processingRequestIds.contains(
                              requestId,
                            );

                            return ListTile(
                              leading: CircleAvatar(
                                backgroundImage: NetworkImage(
                                  sender['avatar'] ?? '',
                                ),
                              ),
                              title: Text(sender['name']),
                              subtitle: Text(sender['phoneNumber']),
                              trailing:
                                  isProcessing
                                      ? const SizedBox(
                                        width: 24,
                                        height: 24,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                        ),
                                      )
                                      : Row(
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
                                                  sender,
                                                ),
                                          ),
                                          IconButton(
                                            icon: const Icon(
                                              Icons.close,
                                              color: Colors.red,
                                            ),
                                            onPressed: () async {
                                              final confirm = await showDialog<
                                                bool
                                              >(
                                                context: context,
                                                builder:
                                                    (context) => AlertDialog(
                                                      title: const Text(
                                                        "Xác nhận",
                                                      ),
                                                      content: const Text(
                                                        "Bạn có chắc muốn từ chối lời mời này?",
                                                      ),
                                                      actions: [
                                                        TextButton(
                                                          onPressed:
                                                              () =>
                                                                  Navigator.pop(
                                                                    context,
                                                                    false,
                                                                  ),
                                                          child: const Text(
                                                            "Hủy",
                                                          ),
                                                        ),
                                                        TextButton(
                                                          onPressed:
                                                              () =>
                                                                  Navigator.pop(
                                                                    context,
                                                                    true,
                                                                  ),
                                                          child: const Text(
                                                            "Từ chối",
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                              );

                                              if (confirm == true) {
                                                _reject(request['id']);
                                              }
                                            },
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
