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

  Future<String?> refreshToken() async {
    try {
      final SharedPreferences prefs = await SharedPreferences.getInstance();
      final refreshToken = prefs.getString('refreshToken');

      if (refreshToken == null) {
        print('Không có refresh token để làm mới token');
        return null;
      }

      final response = await http.post(
        Uri.parse('$_baseUrl/auth/refresh'),
        headers: {'Content-Type': 'application/json'},
        body: json.encode({'refreshToken': refreshToken}),
      );

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        final newToken = data['data']['accessToken'];

        // Lưu token mới
        await prefs.setString('token', newToken);

        print('Token đã được làm mới thành công');
        return newToken;
      } else {
        print('Lỗi làm mới token: ${response.statusCode}');
        return null;
      }
    } catch (e) {
      print('Exception refreshing token: $e');
      return null;
    }
  }

  Future<int?> getCurrentUserId() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString('accessToken');

      if (token == null) return null;

      // Ở đây thêm xác minh token với server để lấy ID chính xác
      final response = await http.get(
        Uri.parse('$_baseUrl/users/me'),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode == 200) {
        final userData = json.decode(response.body)['data'];
        final correctId = userData['id'];

        // Cập nhật ID trong SharedPreferences
        await prefs.setInt('userId', correctId);
        return correctId;
      }

      // Sử dụng ID lưu trữ nếu không thể xác minh với server
      return prefs.getInt('userId');
    } catch (e) {
      print('Error getting current user ID: $e');
      return null;
    }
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

  // Thêm phương thức này vào AuthService
  Future<Map<String, dynamic>?> getCurrentUserInfo() async {
    final prefs = await SharedPreferences.getInstance();
    final userJson = prefs.getString('user');
    
    if (userJson != null) {
      try {
        return jsonDecode(userJson);
      } catch (e) {
        print('Lỗi khi lấy thông tin người dùng: $e');
        return null;
      }
    }
    return null;
  }
}
