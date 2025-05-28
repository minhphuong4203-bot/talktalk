import 'dart:convert';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:http/http.dart' as http;
import '../services/auth_service.dart';
import '../services/socket.service.dart';

class ConversationService {
  final String _baseUrl = dotenv.env['API_BASE_URL']!;
  final AuthService _authService = AuthService();

  // Tạo cuộc trò chuyện mới với người dùng khác

  Future<Map<String, dynamic>?> createConversation(
    int participantId,
    String name,
  ) async {
    try {
      final token = await _authService.getAccessToken();

      // Đảm bảo name không null hoặc rỗng
      final effectiveName = name.trim().isNotEmpty ? name : 'Unknown User';

      final response = await http.post(
        Uri.parse('$_baseUrl/conversations/new'),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({
          'participantIds': [participantId],
          'name': effectiveName, 
          'isGroup': false,
        }),
      );

      print('Create conversation response: ${response.statusCode}, ${response.body}');
      print('Request body: ${jsonEncode({
        'participantIds': [participantId],
        'name': effectiveName,
        'isGroup': false,
      })}');

      if (response.statusCode == 200) {
        final json = jsonDecode(response.body);
        return json['data'];
      } else {
        final error = jsonDecode(response.body);
        throw Exception(error['message'] ?? 'Tạo cuộc trò chuyện thất bại');
      }
    } catch (e) {
      print('Exception tạo conversation: $e');
      return null;
    }
  }

  // Lấy danh sách tất cả cuộc trò chuyện của người dùng hiện tại
  Future<List<dynamic>> getMyConversations() async {
    try {
      final token = await _authService.getAccessToken();
      print('Using token: $token'); // Kiểm tra token

      final response = await http.get(
        Uri.parse('$_baseUrl/conversations/me'),
        headers: {'Authorization': 'Bearer $token'},
      );

      print(
        'Get conversations response: ${response.statusCode}, ${response.body}',
      );

      if (response.statusCode == 200) {
        final json = jsonDecode(response.body);
        return json['data'] ?? [];
      } else {
        final json = jsonDecode(response.body);
        throw Exception(
          json['message'] ?? 'Không thể lấy danh sách cuộc trò chuyện',
        );
      }
    } catch (e) {
      print('Error getting conversations: $e');
      throw Exception('Lỗi khi lấy danh sách cuộc trò chuyện: $e');
    }
  }

  // Lấy thông tin cuộc trò chuyện theo ID
  Future<Map<String, dynamic>> getConversationById(int conversationId) async {
    final token = await _authService.getAccessToken();

    final response = await http.get(
      Uri.parse('$_baseUrl/conversations/$conversationId'),
      headers: {'Authorization': 'Bearer $token'},
    );

    final jsonResponse = jsonDecode(response.body);

    if (response.statusCode == 200) {
      final data = Map<String, dynamic>.from(jsonResponse['data'] ?? {});

      // Ensure the isGroup attribute is present
      if (data['isGroup'] == null) {
        // If not explicitly set, determine based on participant count or name
        data['isGroup'] =
            (data['participants'] as List?)!.length > 2 ||
            (data['name'] != null && data['name'].toString().isNotEmpty);
      }

      return data;
    } else {
      throw Exception(jsonResponse['message'] ?? 'Failed to get conversation');
    }
  }

  // Create a new group conversation
  Future<Map<String, dynamic>> createGroupConversation(
    String name,
    List<int> participantIds,
  ) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) {
        throw Exception('Không có token xác thực');
      }
      
      // Kiểm tra tính hợp lệ của dữ liệu
      if (name.trim().isEmpty) {
        throw Exception('Tên nhóm không được để trống');
      }
      
      if (participantIds.length < 2) {
        throw Exception('Nhóm phải có ít nhất 2 người tham gia');
      }

      print('Đang tạo nhóm với tên: $name và ${participantIds.length} người tham gia');
      print('Danh sách IDs: $participantIds');

      final response = await http.post(
        Uri.parse('$_baseUrl/conversations/new'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'name': name,
          'participantIds': participantIds,
          'isGroup': true, // Thêm trường này để đảm bảo API hiểu đây là nhóm chat
        }),
      );

      print('API response status: ${response.statusCode}');
      print('API response body: ${response.body}');

      // Cập nhật xử lý phản hồi - mã 200 và 201 đều là thành công
      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = jsonDecode(response.body);
        Map<String, dynamic> groupData;
        
        // Xử lý cấu trúc JSON phản hồi
        if (data is Map) {
          if (data.containsKey('data')) {
            groupData = Map<String, dynamic>.from(data['data']);
          } else {
            groupData = Map<String, dynamic>.from(data);
          }
        } else {
          throw Exception('Định dạng phản hồi không hợp lệ');
        }
        
        // Phát sự kiện socket thông báo tạo nhóm thành công
        try {
          if (SocketService.instance != null && SocketService.instance.isConnected) {
            final currentUserId = await _authService.getCurrentUserId();
            
            // Chuẩn bị dữ liệu để phát sự kiện
            final socketData = {
              'conversationId': groupData['id'],
              'name': groupData['name'],
              'createdBy': currentUserId,
              'isGroup': true,
              'participants': participantIds,
              'timestamp': DateTime.now().toIso8601String()
            };
            
            // Phát sự kiện tạo nhóm qua socket
            SocketService.instance.emitEvent('group:created', socketData);
            SocketService.instance.emitEvent('global:conversation:created', socketData);
          }
        } catch (e) {
          print('Lỗi khi phát sự kiện socket: $e');
        }
        
        return groupData;
      }
      
      // Nếu không thành công, xử lý lỗi
      String errorMessage;
      try {
        final errorData = jsonDecode(response.body);
        errorMessage = errorData['message'] ?? 'Không thể tạo nhóm';
      } catch (e) {
        errorMessage = 'Không thể tạo nhóm. Mã lỗi: ${response.statusCode}';
      }
      
      throw Exception(errorMessage);
    } catch (e) {
      print('Lỗi tạo nhóm: $e');
      throw e;
    }
  }

  // Add a user to a group
  Future<void> addUserToGroup(int conversationId, int userId) async {
    final token = await _authService.getAccessToken();
    final response = await http.post(
      Uri.parse('$_baseUrl/conversations/group/add-user'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'conversationId': conversationId,
        'userIdToAdd': userId,
      }),
    );

    if (response.statusCode != 200) {
      final error = jsonDecode(response.body);
      throw Exception(
        error['error']['message'] ?? 'Failed to add user to group',
      );
    }
  }

  // Remove a user from a group
  Future<void> removeUserFromGroup(int conversationId, int userId) async {
    final token = await _authService.getAccessToken();
    final response = await http.post(
      Uri.parse('$_baseUrl/conversations/group/remove-user'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'conversationId': conversationId,
        'userIdToRemove': userId,
      }),
    );

    if (response.statusCode != 200) {
      final error = jsonDecode(response.body);
      throw Exception(
        error['error']['message'] ?? 'Failed to remove user from group',
      );
    }
  }

  // Change a user's role in a group
  Future<void> changeUserRole(
    int conversationId,
    int userId,
    String newRole,
  ) async {
    final token = await _authService.getAccessToken();
    final response = await http.post(
      Uri.parse('$_baseUrl/conversations/group/change-role'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'conversationId': conversationId,
        'targetUserId': userId,
        'newRole': newRole,
      }),
    );

    if (response.statusCode != 200) {
      final error = jsonDecode(response.body);
      throw Exception(
        error['error']['message'] ?? 'Failed to change user role',
      );
    }
  }

  // Update group information (name and/or avatar)
  Future<Map<String, dynamic>> updateGroupInfo(
    int conversationId,
    String name,
    String? avatarFile,
  ) async {
    final token = await _authService.getAccessToken();

    // Create multipart request for handling file upload
    var request = http.MultipartRequest(
      'POST',
      Uri.parse('$_baseUrl/conversations/group/update'),
    );

    // Add auth header
    request.headers['Authorization'] = 'Bearer $token';

    // Add conversation ID and name
    request.fields['conversationId'] = conversationId.toString();
    request.fields['name'] = name;

    // Add file if provided
    if (avatarFile != null) {
      request.files.add(await http.MultipartFile.fromPath('file', avatarFile));
    }

    final response = await request.send();
    final respStr = await response.stream.bytesToString();
    final respJson = jsonDecode(respStr);

    if (response.statusCode != 200) {
      throw Exception(
        respJson['error']['message'] ?? 'Failed to update group info',
      );
    }

    return respJson['data'];
  }

  // Delete a conversation/group
  Future<void> deleteConversation(int conversationId) async {
    final token = await _authService.getAccessToken();
    final response = await http.delete(
      Uri.parse('$_baseUrl/conversations/$conversationId'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
    );

    if (response.statusCode != 200) {
      final error = jsonDecode(response.body);
      throw Exception(
        error['error']['message'] ?? 'Failed to delete conversation',
      );
    }
  }

  Future<void> leaveGroup(int conversationId) async {
    final token = await _authService.getAccessToken();

    final response = await http.post(
      Uri.parse('$_baseUrl/users/group/leave/$conversationId'),
      headers: {'Authorization': 'Bearer $token'},
    );

    if (response.statusCode != 200) {
      throw Exception('Thoát nhóm thất bại: ${response.body}');
    }
  }
}
