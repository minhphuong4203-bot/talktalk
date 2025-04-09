import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:flutter_dotenv/flutter_dotenv.dart';

class AuthService {
  final String _baseUrl = dotenv.env['API_BASE_URL']!;

  Future<Map<String, dynamic>> register({
    required String phoneNumber,
    required String name,
    required String email,
    required String password,
    required String confirmPassword,
  }) async {
    print('Gửi request register với: $phoneNumber');

    final url = Uri.parse('$_baseUrl/auth/register');
    final body = jsonEncode({
      'phoneNumber': phoneNumber,
      'name': name,
      'email': email,
      'password': password,
      'confirmPassword': confirmPassword,
    });

    final response = await http.post(
      url,
      headers: {'Content-Type': 'application/json'},
      body: body,
    );

    final json = jsonDecode(response.body);
    if (response.statusCode == 200) {
      print('Register response: $json');
      return json['data'];
    } else {
      print('Register error: $json');
      throw json['message'] ?? 'Đăng ký thất bại';
    }
  }

  Future<Map<String, dynamic>> login({
    required String phoneNumber,
    required String password,
  }) async {
    print('Gửi request login với: $phoneNumber');

    final url = Uri.parse('$_baseUrl/auth/login');
    final body = jsonEncode({
      'phoneNumber': phoneNumber,
      'password': password,
    });

    final response = await http.post(
      url,
      headers: {'Content-Type': 'application/json'},
      body: body,
    );

    final json = jsonDecode(response.body);
    if (response.statusCode == 200) {
      print('Login response: $json');
      return json['data'];
    } else {
      print('Login error: $json');
      throw json['message'] ?? 'Đăng nhập thất bại';
    }
  }
}
