import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:flutter_dotenv/flutter_dotenv.dart';
import '../models/user.model.dart';
import 'auth_service.dart';
import 'package:http_parser/http_parser.dart';
import 'package:mime/mime.dart';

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

  Future<Map<String, dynamic>> getUserByPhone(String phoneNumber) async {
    final token = await _authService.getAccessToken();
    final response = await http.get(
      Uri.parse('$_baseUrl/users/phone/$phoneNumber'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
    );

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      return data['data']; // Trả về user object
    } else {
      throw Exception(jsonDecode(response.body)['error']['message']);
    }
  }

  Future<void> updateProfile({
    required String name,
    required String bio,
  }) async {
    final token = await _authService.getAccessToken();
    final url = Uri.parse('$_baseUrl/users/update');

    final response = await http.put(
      url,
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({'name': name, 'bio': bio}),
    );

    if (response.statusCode != 200) {
      final json = jsonDecode(response.body);
      throw Exception(json['message'] ?? 'Cập nhật hồ sơ thất bại');
    }
  }

  Future<void> updateAvatar(File imageFile) async {
    try {
      final token = await _authService.getAccessToken();
      final url = Uri.parse('$_baseUrl/users/profile/picture');

      final mimeType = lookupMimeType(imageFile.path)?.split('/');
      if (mimeType == null || mimeType.length != 2) {
        throw Exception('Không xác định được định dạng ảnh');
      }

      final request =
          http.MultipartRequest('PATCH', url)
            ..headers['Authorization'] = 'Bearer $token'
            ..files.add(
              await http.MultipartFile.fromPath(
                'file',
                imageFile.path,
                contentType: MediaType(mimeType[0], mimeType[1]),
              ),
            );

      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);

      if (response.statusCode != 200) {
        if (response.body.startsWith('<!DOCTYPE html>')) {
          throw Exception(
            'Server trả về HTML thay vì JSON. Kiểm tra endpoint hoặc trạng thái server: $url',
          );
        }

        try {
          final json = jsonDecode(response.body);
          throw Exception(
            json['message'] ??
                'Cập nhật ảnh đại diện thất bại: ${response.statusCode}',
          );
        } catch (e) {
          throw Exception(
            'Lỗi khi parse phản hồi từ server: ${response.body} (Status: ${response.statusCode})',
          );
        }
      }

      if (response.body.isNotEmpty) {
        try {
          final json = jsonDecode(response.body);
          if (json['success'] != true) {
            throw Exception(
              json['message'] ?? 'Cập nhật ảnh thành công nhưng server báo lỗi',
            );
          }
        } catch (e) {
          print(
            'Phản hồi không phải JSON hoặc không cần parse: ${response.body}',
          );
        }
      }
    } catch (e) {
      throw Exception('Lỗi khi cập nhật ảnh đại diện: $e');
    }
  }

  // 1. Gửi lời mời kết bạn
  Future<void> sendFriendRequest(int friendId) async {
    final token = await _authService.getAccessToken();
    final response = await http.post(
      Uri.parse('$_baseUrl/users/friend/add'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({'friendId': friendId}),
    );

    if (response.statusCode != 200) {
      throw Exception(jsonDecode(response.body)['error']['message']);
    }
  }

  Future<List<dynamic>> getFriendRequests() async {
    final token = await _authService.getAccessToken();
    final response = await http.get(
      Uri.parse('$_baseUrl/users/friend/requests'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
    );
    final data = jsonDecode(response.body);
    print(data['data']);
    return data['data'];
  }

  Future<void> changeFriendStatus(int requestId, String status) async {
    final token = await _authService.getAccessToken();
    await http.patch(
      Uri.parse('$_baseUrl/users/friend/status'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({'requestId': requestId, 'status': status}),
    );
  }

  Future<void> deleteFriendRequest(int requestId) async {
    final token = await _authService.getAccessToken();
    await http.delete(
      Uri.parse('$_baseUrl/users/friend/delete/$requestId'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
    );
  }

  Future<void> createConversation(int receiveId) async {
    final token = await _authService.getAccessToken();
    final response = await http.post(
      Uri.parse('$_baseUrl/conversations/new'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({'receiveId': receiveId}),
    );

    if (response.statusCode != 200) {
      final json = jsonDecode(response.body);
      throw Exception(json['message'] ?? 'Tạo cuộc trò chuyện thất bại');
    }

    // Nếu bạn có chức năng làm mới dữ liệu như revalidateTag('/chat'), có thể trigger ở đây
  }

  // Future<List<dynamic>> getConversations() async {
  //   final token = await _authService.getAccessToken();
  //   final response = await http.get(
  //     Uri.parse('$_baseUrl/conversations'),
  //     headers: {
  //       'Authorization': 'Bearer $token',
  //       'Content-Type': 'application/json',
  //     },
  //   );

  //   if (response.statusCode == 200) {
  //     final data = jsonDecode(response.body);
  //     return data['data']; // hoặc parse thành List<ConversationModel> nếu có model
  //   } else {
  //     final json = jsonDecode(response.body);
  //     throw Exception(
  //       json['message'] ?? 'Không thể lấy danh sách cuộc trò chuyện',
  //     );
  //   }
  // }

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

  // Get list of friends
  Future<List<Map<String, dynamic>>> getFriends() async {
    final token = await _authService.getAccessToken();

    final response = await http.get(
      Uri.parse('$_baseUrl/users/friends/me'),
      headers: {'Authorization': 'Bearer $token'},
    );

    final json = jsonDecode(response.body);

    if (response.statusCode == 200) {
      final List<dynamic> friendsData = json['data'] as List<dynamic>;
      return friendsData
          .map((friend) => Map<String, dynamic>.from(friend))
          .toList();
    } else {
      throw Exception(json['message'] ?? 'Failed to load friends');
    }
  }
}
