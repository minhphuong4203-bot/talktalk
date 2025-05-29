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
  }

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

  // Thêm hoặc cập nhật các phương thức sau trong UserService

  // Thêm phương thức checkFriendStatus
  Future<Map<String, dynamic>> checkFriendStatus(int userId) async {
    try {
      final token = await _authService.getAccessToken();
      final currentUserId = await _authService.getCurrentUserId();
      
      // Kiểm tra xem có lời mời kết bạn gửi đi đang pending không
      final sentRequestsResponse = await http.get(
        Uri.parse('$_baseUrl/users/friend/requests/sent'),
        headers: {
          'Authorization': 'Bearer $token',
        },
      );
      
      if (sentRequestsResponse.statusCode == 200) {
        final sentRequestsData = jsonDecode(sentRequestsResponse.body);
        final sentRequests = sentRequestsData['data'] as List<dynamic>;
        
        // Tìm lời mời đã gửi đến userId
        final sentRequest = sentRequests.firstWhere(
          (request) => request['receiverId'] == userId && request['status'] == 'PENDING',
          orElse: () => null,
        );
        
        if (sentRequest != null) {
          return {
            'status': 'sent',
            'requestId': sentRequest['id']
          };
        }
      }
      
      // Kiểm tra xem có lời mời kết bạn nhận được đang pending không
      final receivedRequestsResponse = await http.get(
        Uri.parse('$_baseUrl/users/friend/requests'),
        headers: {
          'Authorization': 'Bearer $token',
        },
      );
      
      if (receivedRequestsResponse.statusCode == 200) {
        final receivedRequestsData = jsonDecode(receivedRequestsResponse.body);
        final receivedRequests = receivedRequestsData['data'] as List<dynamic>;
        
        // Tìm lời mời nhận từ userId
        final receivedRequest = receivedRequests.firstWhere(
          (request) => request['sender']['id'] == userId && request['status'] == 'PENDING',
          orElse: () => null,
        );
        
        if (receivedRequest != null) {
          return {
            'status': 'received',
            'requestId': receivedRequest['id']
          };
        }
      }
      
      // Kiểm tra xem đã là bạn bè chưa
      final friendsResponse = await http.get(
        Uri.parse('$_baseUrl/users/friends/me'),
        headers: {
          'Authorization': 'Bearer $token',
        },
      );
      
      if (friendsResponse.statusCode == 200) {
        final friendsData = jsonDecode(friendsResponse.body);
        final friends = friendsData['data'] as List<dynamic>;
        
        // Kiểm tra xem userId có trong danh sách bạn bè không
        final isFriend = friends.any((friend) => friend['id'] == userId);
        
        if (isFriend) {
          return {
            'status': 'accepted',
            'requestId': null
          };
        }
      }
      
      // Nếu không rơi vào các trường hợp trên, không có mối quan hệ bạn bè
      return {
        'status': null,
        'requestId': null
      };
    } catch (e) {
      print('Exception checking friend status: $e');
      return {'status': null, 'requestId': null};
    }
  }

  // Cập nhật phương thức sendFriendRequest với trả về ID của request
  Future<int?> sendFriendRequest(int friendId) async {
    final token = await _authService.getAccessToken();
    final response = await http.post(
      Uri.parse('$_baseUrl/users/friend/add'),
      headers: {
        'Authorization': 'Bearer $token',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({'friendId': friendId}),
    );

    if (response.statusCode == 200) {
      final data = jsonDecode(response.body);
      return data['data']['id']; // Trả về ID của friend request
    } else {
      throw Exception(jsonDecode(response.body)['message'] ?? 'Failed to send friend request');
    }
  }

  Future<UserModel?> getUserById(int userId) async {
  try {
    final token = await _authService.getAccessToken();
    if (token == null) return null;

    final url = '$_baseUrl/users/$userId';
    final response = await http.get(
      Uri.parse(url),
      headers: {'Authorization': 'Bearer $token'},
    );

    if (response.statusCode == 200) {
      final responseData = json.decode(response.body);
      
      // Xử lý dữ liệu phản hồi
      Map<String, dynamic> userData;
      if (responseData is Map && responseData.containsKey('data')) {
        userData = Map<String, dynamic>.from(responseData['data']);
      } else if (responseData is Map) {
        userData = Map<String, dynamic>.from(responseData);
      } else {
        throw Exception('Định dạng phản hồi không hợp lệ');
      }
      
      return UserModel.fromJson(userData);
    }
    
    print('Không thể lấy thông tin người dùng. Mã lỗi: ${response.statusCode}');
    return null;
  } catch (e) {
    print('Exception khi lấy thông tin người dùng: $e');
    return null;
  }
  }
}
