import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'auth_service.dart';

class MessageService {
  final AuthService _authService = AuthService();
  final String _baseUrl = dotenv.env['API_BASE_URL'] ?? '';

  Future<List> fetchMessages(int conversationId) async {
    final token = await _authService.getAccessToken();
    final url = '$_baseUrl/messages/conversation/$conversationId';

    final response = await http.get(
      Uri.parse(url),
      headers: {'Authorization': 'Bearer $token'},
    );

    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      return data['data']['messages'];
    } else if (response.statusCode == 404) {
      print('Không tìm thấy cuộc trò chuyện: $conversationId');
      return [];
    } else {
      print('Lỗi khi lấy tin nhắn: ${response.body}');
      throw Exception('Không thể tải tin nhắn: ${response.statusCode}');
    }
  }

  Future<Map<String, dynamic>?> sendMessage({
    required int receiverId,
    required String content,
    required int conversationId,
    int? senderId,
  }) async {
    try {
      final token = await _authService.getAccessToken();
      final currentUserId = senderId ?? await _authService.getCurrentUserId();
      final url = '$_baseUrl/messages/send';

      if (token == null) return null;

      print('Sending message to API: $url');
      print('- From: $currentUserId');
      print('- To: $receiverId');
      print('- In conversation: $conversationId');
      print('- Content: $content');

      final response = await http.post(
        Uri.parse(url),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: json.encode({
          'senderId': currentUserId,
          'receiverId': receiverId,
          'content': content,
          'conversationId': conversationId,
        }),
      );

      print('API response status: ${response.statusCode}');

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        print('Send message success: ${responseData['success']}');
        return responseData['data'];
      } else {
        print('Error response: ${response.body}');
        throw Exception('Không thể gửi tin nhắn: ${response.statusCode}');
      }
    } catch (e) {
      print('Exception sending message: $e');
      throw e;
    }
  }

  Future<List<Map<String, dynamic>>> getMessagesByConversationId(int conversationId) async {
  try {
    final token = await _authService.getAccessToken();
    final currentUserId = await _authService.getCurrentUserId();
    
    if (token == null) return [];

    print('Getting messages for conversation: $conversationId');

    final response = await http.get(
      Uri.parse('$_baseUrl/messages/conversation/$conversationId'),
      headers: {
        'Authorization': 'Bearer $token',
      },
    );

    if (response.statusCode == 200) {
      final result = json.decode(response.body);
      
      if (result['success'] == true && result['data'] != null) {
        List<Map<String, dynamic>> messages = (result['data'] as List)
            .map((m) => Map<String, dynamic>.from(m))
            .toList();
        
        return messages;
      }
      return [];
    } else {
      print('Error getting messages: ${response.statusCode}');
      return [];
    }
  } catch (e) {
    print('Exception getting messages: $e');
    return [];
  }
}

  Future<void> markAsRead(int conversationId) async {
    final token = await _authService.getAccessToken();
    final url = '$_baseUrl/messages/read/$conversationId';

    try {
      final response = await http.patch(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode != 200) {
        throw Exception(
          'Failed to mark messages as read: ${response.statusCode}',
        );
      }
    } catch (e) {
      print('Lỗi khi đánh dấu đã đọc: $e');
      throw e;
    }
  }

  Future<void> unsendMessage(int messageId) async {
    final token = await _authService.getAccessToken();
    final url = '$_baseUrl/messages/unsend/$messageId';

    try {
      final response = await http.put(
        Uri.parse(url),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: json.encode({}),
      );

      if (response.statusCode != 200) {
        throw Exception('Failed to unsend message: ${response.statusCode}');
      }
    } catch (e) {
      print('Lỗi khi thu hồi tin nhắn: $e');
      throw e;
    }
  }

  Future<void> deleteMessage(int messageId) async {
    final token = await _authService.getAccessToken();
    final url = '$_baseUrl/messages/delete/$messageId';

    try {
      final response = await http.delete(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode != 200) {
        throw Exception('Failed to delete message: ${response.statusCode}');
      }
    } catch (e) {
      print('Lỗi khi xóa tin nhắn: $e');
      throw e;
    }
  }

  Future<Map<String, dynamic>> forwardMessage({
    required int messageId,
    required int receiverId,
    required int conversationId,
  }) async {
    final token = await _authService.getAccessToken();
    final url = '$_baseUrl/messages/forward';

    try {
      final response = await http.post(
        Uri.parse(url),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: json.encode({
          'messageId': messageId,
          'receiverId': receiverId,
          'conversationId': conversationId,
        }),
      );

      if (response.statusCode == 200) {
        return json.decode(response.body)['data'];
      } else {
        throw Exception('Failed to forward message: ${response.statusCode}');
      }
    } catch (e) {
      print('Lỗi khi chuyển tiếp tin nhắn: $e');
      throw e;
    }
  }
}
