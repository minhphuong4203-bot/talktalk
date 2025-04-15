// lib/services/message.service.dart
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'auth_service.dart';

class MessageService {
  final AuthService _authService = AuthService();

  Future<List> fetchMessages(int conversationId) async {
    final token = await _authService.getAccessToken();
    final url = '${dotenv.env['API_BASE_URL']}/messages/conversation/$conversationId';
    print('API url: $url');
    final response = await http.get(
      Uri.parse(url),
      headers: {'Authorization': 'Bearer $token'},
    );
    print('API response: ${response.body}');
    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      return data['data']['messages'];
    } else {
      print('Lỗi khi lấy lịch sử tin nhắn: ${response.body}');
      return [];
    }
  }
}
