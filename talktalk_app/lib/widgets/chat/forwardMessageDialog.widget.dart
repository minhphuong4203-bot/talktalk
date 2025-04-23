import 'package:flutter/material.dart';

class ForwardMessageDialog extends StatefulWidget {
  final List<Map<String, dynamic>> conversations;

  const ForwardMessageDialog({Key? key, required this.conversations})
    : super(key: key);

  @override
  _ForwardMessageDialogState createState() => _ForwardMessageDialogState();
}

class _ForwardMessageDialogState extends State<ForwardMessageDialog> {
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';

  @override
  Widget build(BuildContext context) {
    // Lọc các cuộc trò chuyện theo tìm kiếm
    final filteredConversations =
        widget.conversations.where((conversation) {
          final name = conversation['name']?.toString().toLowerCase() ?? '';
          return name.contains(_searchQuery.toLowerCase());
        }).toList();

    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: Container(
        width: double.maxFinite,
        constraints: BoxConstraints(maxHeight: 500),
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Chuyển tiếp tin nhắn đến',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
            SizedBox(height: 16),

            // Tìm kiếm
            TextField(
              controller: _searchController,
              decoration: InputDecoration(
                hintText: 'Tìm kiếm người hoặc nhóm',
                prefixIcon: Icon(Icons.search),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              onChanged: (value) {
                setState(() {
                  _searchQuery = value;
                });
              },
            ),
            SizedBox(height: 12),

            // Danh sách các cuộc trò chuyện
            Flexible(
              child: ListView.builder(
                shrinkWrap: true,
                itemCount: filteredConversations.length,
                itemBuilder: (context, index) {
                  final conversation = filteredConversations[index];
                  final bool isGroup = conversation['isGroup'] ?? false;
                  final String name = conversation['name'] ?? 'Không có tên';
                  final String avatar = conversation['avatar'] ?? '';

                  return ListTile(
                    leading: CircleAvatar(
                      backgroundImage:
                          avatar.isNotEmpty ? NetworkImage(avatar) : null,
                      child:
                          avatar.isEmpty
                              ? isGroup
                                  ? Icon(Icons.group)
                                  : Text(name.substring(0, 1).toUpperCase())
                              : null,
                    ),
                    title: Text(name),
                    subtitle: Text(isGroup ? 'Nhóm' : 'Cá nhân'),
                    onTap: () {
                      Navigator.of(context).pop(conversation);
                    },
                  );
                },
              ),
            ),

            SizedBox(height: 8),
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: Text('Hủy'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }
}
