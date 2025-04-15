import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../screens/login-screen.dart';
import '../services/localStorage.service.dart';

class AuthService {
  final String _baseUrl = dotenv.env['API_BASE_URL']!;

  Future<String?> getAccessToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('accessToken');
  }

  // auth_service.dart
  Future<int?> getCurrentUserId() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getInt('userId');
  }

  Future<Map<String, dynamic>> register({
    required String phoneNumber,
    required String name,
    required String email,
    required String password,
    required String confirmPassword,
  }) async {
    try {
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
        return json['data'];
      } else {
        final data = jsonDecode(response.body);
        final message = data['error']['message'] ?? 'Register failed';
        throw Exception(message);
      }
    } catch (e) {
      print('Error: $e');
      rethrow;
    }
  }

  Future<Map<String, dynamic>> login({
    required String phoneNumber,
    required String password,
  }) async {
    final url = Uri.parse('$_baseUrl/auth/login');
    final body = jsonEncode({'phoneNumber': phoneNumber, 'password': password});

    final response = await http.post(
      url,
      headers: {'Content-Type': 'application/json'},
      body: body,
    );

    final json = jsonDecode(response.body);
    if (response.statusCode == 200) {
      final accessToken = json['data']['accessToken'];
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('accessToken', accessToken);
      return json['data'];
    } else {
      final message =
          json['error']?['message'] ?? json['message'] ?? 'Đăng nhập thất bại';
      throw Exception(message);
    }
  }

  Future<void> logout(BuildContext context) async {
    await LocalStorageService.removeToken();

    Navigator.of(
      context,
    ).pushReplacement(MaterialPageRoute(builder: (_) => const LoginScreen()));
  }

  Future<Map<String, dynamic>> getCurrentUser(String accessToken) async {
    final url = Uri.parse('$_baseUrl/users/me');

    final response = await http.get(
      url,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $accessToken',
      },
    );

    final json = jsonDecode(response.body);
    if (response.statusCode == 200) {
      return json['data'];
    } else {
      print('Get current user error: $json');
      throw json['error']['message'] ?? 'Error get user profile';
    }
  }

  // Thêm sendOtp và verifyOtp
  Future<void> sendEmailVerify(String email) async {
    final url = Uri.parse('$_baseUrl/users/profile/send-email-verify');
    final body = jsonEncode({'email': email});
    final response = await http.post(
      url,
      headers: {'Content-Type': 'application/json'},
      body: body,
    );
    if (response.statusCode != 200) {
      final data = jsonDecode(response.body);
      throw Exception(data['error']['message'] ?? 'Gửi email OTP thất bại');
    }
  }

  Future<void> verifyOtp({required String email, required String otp}) async {
    final url = Uri.parse('$_baseUrl/users/profile/verify-otp');
    final body = jsonEncode({'email': email, 'otp': otp});
    final response = await http.post(
      url,
      headers: {'Content-Type': 'application/json'},
      body: body,
    );
    if (response.statusCode != 200) {
      final data = jsonDecode(response.body);
      throw Exception(data['error']['message'] ?? 'Xác minh OTP thất bại');
    }
  }

  // Reset password
  Future<void> resetPassword({
    required String email,
    required String newPassword,
  }) async {
    final url = Uri.parse('$_baseUrl/users/profile/reset-password');
    final body = jsonEncode({'email': email, 'newPassword': newPassword});
    final response = await http.patch(
      url,
      headers: {'Content-Type': 'application/json'},
      body: body,
    );
    if (response.statusCode != 200) {
      final data = jsonDecode(response.body);
      throw Exception(data['error']['message'] ?? 'Đặt lại mật khẩu thất bại');
    }
  }
}
