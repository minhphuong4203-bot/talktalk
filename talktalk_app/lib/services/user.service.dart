import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:flutter_dotenv/flutter_dotenv.dart';
import '../models/user.model.dart';
import 'auth_service.dart';

class UserService {
  final String _baseUrl = dotenv.env['API_BASE_URL']!;
  final AuthService _authService = AuthService();

  Future<UserModel> getMyProfile() async {
    final token = await _authService.getAccessToken();
    print('Using token: $token');
    final url = Uri.parse('$_baseUrl/users/me');

    final response = await http.get(
      url,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
    );

    final json = jsonDecode(response.body);
    if (response.statusCode == 200) {
      return UserModel.fromJson(json['data']);
    } else {
      throw json['message'] ?? 'Không lấy được thông tin người dùng';
    }
  }

  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    final token = await _authService.getAccessToken();
    final url = Uri.parse('$_baseUrl/users/profile/password');

    final response = await http.put(
      url,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
      },
      body: jsonEncode({
        'currentPassword': currentPassword, 
        'newPassword': newPassword,
      }),
    );

    print('Status code: ${response.statusCode}');
    print('Response body: ${response.body}');

    if (response.statusCode == 200) return;

    try {
      final json = jsonDecode(response.body);
      final message =
          json['message'] ??
          json['error']?['message'] ??
          'Đổi mật khẩu thất bại';
      throw Exception(message);
    } catch (e) {
      throw Exception('Đổi mật khẩu thất bại: không đọc được phản hồi');
    }
  }

  // Future<void> updateProfilePicture(File imageFile) async {
  //   final token = await _authService.getAccessToken();
  //   final url = Uri.parse('$_baseUrl/users/profile-picture');

  //   var request =
  //       http.MultipartRequest('PATCH', url)
  //         ..headers['Authorization'] = 'Bearer $token'
  //         ..files.add(
  //           await http.MultipartFile.fromPath(
  //             'file',
  //             imageFile.path,
  //             contentType: MediaType('image', 'jpeg'), // hoặc png
  //           ),
  //         );

  //   final response = await request.send();
  //   if (response.statusCode != 200) {
  //     throw 'Cập nhật ảnh đại diện thất bại';
  //   }
  // }
}
