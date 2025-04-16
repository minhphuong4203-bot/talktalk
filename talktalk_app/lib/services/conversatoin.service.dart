import 'dart:convert';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:http/http.dart' as http;
import '../services/auth_service.dart';

class ConversationService {
  final String _baseUrl = dotenv.env['API_BASE_URL']!;
  final AuthService _authService = AuthService();

  // Tạo cuộc trò chuyện mới với người dùng khác
  Future<Map<String, dynamic>?> createConversation(int receiveId) async {
    final token = await _authService.getAccessToken();

    final response = await http.post(
      Uri.parse('$_baseUrl/conversations/new'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({'receiveId': receiveId}),
    );

    print(
      'Create conversation response: ${response.statusCode}, ${response.body}',
    );

    final json = jsonDecode(response.body);

    if (response.statusCode == 200) {
      return json['data'];
    } else {
      throw Exception(json['message'] ?? 'Tạo cuộc trò chuyện thất bại');
    }
  }

  // Lấy danh sách tất cả cuộc trò chuyện của người dùng hiện tại
  Future<List<dynamic>> getMyConversations() async {
    final token = await _authService.getAccessToken();

    final response = await http.get(
      Uri.parse('$_baseUrl/conversations/me'),
      headers: {'Authorization': 'Bearer $token'},
    );

    if (response.statusCode == 200) {
      final json = jsonDecode(response.body);
      return json['data'];
    } else {
      final json = jsonDecode(response.body);
      throw Exception(
        json['message'] ?? 'Không thể lấy danh sách cuộc trò chuyện',
      );
    }
  }

  // Lấy thông tin cuộc trò chuyện theo ID
  Future<Map<String, dynamic>> getConversationById(int conversationId) async {
    final token = await _authService.getAccessToken();

    final response = await http.get(
      Uri.parse('$_baseUrl/conversations/$conversationId'),
      headers: {'Authorization': 'Bearer $token'},
    );

    final json = jsonDecode(response.body);

    if (response.statusCode == 200) {
      return json['data'];
    } else {
      throw Exception('Failed to load conversation');
    }
  }
}
