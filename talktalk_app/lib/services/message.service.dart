import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:path/path.dart' as path;
import 'package:mime/mime.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'auth_service.dart';
import '../models/message.model.dart';
import 'package:talktalk_app/services/socket.service.dart';

class MessageService {
  final AuthService _authService = AuthService();
  final String _baseUrl = dotenv.env['API_BASE_URL'] ?? '';

  Future<List<MessageModel>?> fetchMessages(int conversationId) async {
    try {
      print('Fetching messages for conversation: $conversationId');

      if (conversationId <= 0) {
        throw Exception('Invalid conversation ID');
      }

      final token = await _authService.getAccessToken();
      if (token == null) {
        throw Exception('No authentication token available');
      }

      String endpoint = '$_baseUrl/messages/conversation/$conversationId';
      var response = await http.get(
        Uri.parse(endpoint),
        headers: {'Authorization': 'Bearer $token'},
      );

      print('Messages API response status: ${response.statusCode}');

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        print('Response structure: ${responseData.runtimeType}');

        List<MessageModel> messages = [];

        // Kiểm tra cấu trúc dữ liệu và xử lý phù hợp
        if (responseData is Map<String, dynamic>) {
          if (responseData['data'] != null) {
            print('Found nested messages structure');

            // In chi tiết để debug
            print('Data type: ${responseData['data'].runtimeType}');
            print('Data content: ${responseData['data']}');

            // Trường hợp data là Map chứa danh sách tin nhắn
            if (responseData['data'] is Map<String, dynamic> &&
                responseData['data']['messages'] is List) {
              final messagesList = responseData['data']['messages'] as List;
              print('Found messages list with ${messagesList.length} items');

              for (var messageData in messagesList) {
                try {
                  if (messageData is Map<String, dynamic>) {
                    // Kiểm tra các trường cần thiết trước khi tạo model
                    messageData.putIfAbsent('receiverId', () => 0);
                    messageData.putIfAbsent('mediaAttachments', () => []);

                    final message = MessageModel.fromMap(messageData);
                    messages.add(message);
                  }
                } catch (e) {
                  print('Error converting message: $e');
                  print('Problematic data: $messageData');
                }
              }
            }
            // Trường hợp data là List trực tiếp
            else if (responseData['data'] is List) {
              final messagesList = responseData['data'] as List;
              print(
                'Found direct messages list with ${messagesList.length} items',
              );

              for (var messageData in messagesList) {
                try {
                  if (messageData is Map<String, dynamic>) {
                    messageData.putIfAbsent('receiverId', () => 0);
                    messageData.putIfAbsent('mediaAttachments', () => []);

                    final message = MessageModel.fromMap(messageData);
                    messages.add(message);
                  }
                } catch (e) {
                  print('Error converting message: $e');
                  print('Problematic data: $messageData');
                }
              }
            }
            // Trường hợp data là một Map chứa các thông tin khác
            else if (responseData['data'] is Map<String, dynamic>) {
              print('Data is a Map but does not contain direct messages list');
              // Check if 'messages' field exists in any nested objects

              // Tìm kiếm trong tất cả các trường của responseData['data']
              final dataMap = responseData['data'] as Map<String, dynamic>;
              for (var key in dataMap.keys) {
                if (dataMap[key] is List && key.contains('message')) {
                  print('Found messages list in field: $key');
                  final messagesList = dataMap[key] as List;

                  for (var messageData in messagesList) {
                    try {
                      if (messageData is Map<String, dynamic>) {
                        messageData.putIfAbsent('receiverId', () => 0);
                        messageData.putIfAbsent('mediaAttachments', () => []);

                        final message = MessageModel.fromMap(messageData);
                        messages.add(message);
                      }
                    } catch (e) {
                      print('Error converting message: $e');
                      print('Problematic data: $messageData');
                    }
                  }
                }
              }
            }
          }
        } else if (responseData is List) {
          // API trả về danh sách tin nhắn trực tiếp
          print('Found direct list response');

          for (var messageData in responseData) {
            try {
              if (messageData is Map<String, dynamic>) {
                messageData.putIfAbsent('receiverId', () => 0);
                messageData.putIfAbsent('mediaAttachments', () => []);

                final message = MessageModel.fromMap(messageData);
                messages.add(message);
              }
            } catch (e) {
              print('Error converting message: $e');
              print('Problematic data: $messageData');
            }
          }
        }

        // In kết quả để debug
        print('Fetched messages response type: ${messages.runtimeType}');
        print('Fetched messages response: ${messages.length} messages');

        return messages;
      } else {
        // Thử endpoint thứ hai nếu cần
        print('Error response from first endpoint: ${response.statusCode}');
        print('Response body: ${response.body}');

        // Thực hiện thêm debug nếu cần
        return [];
      }
    } catch (e) {
      print('Error in fetchMessages: $e');
      return [];
    }
  }

  // Cập nhật phương thức sendMessage để tích hợp với socket
  Future<Map<String, dynamic>?> sendMessage({
    required int receiverId,
    required String content,
    required int conversationId,
    int? senderId, // Add optional senderId parameter
  }) async {
    try {
      final token = await _authService.getAccessToken();
      final url = '$_baseUrl/messages';
      
      final response = await http.post(
        Uri.parse(url),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'receiverId': receiverId,
          'content': content,
          'conversationId': conversationId,
          if (senderId != null) 'senderId': senderId, // Add senderId conditionally
        }),
      );
      
      if (response.statusCode == 201) {
        final Map<String, dynamic> sentMessage = jsonDecode(response.body);

        // Phát sự kiện global qua socket nếu có thể
        try {
          if (SocketService.instance != null &&
              SocketService.instance.isConnected) {
            // Tạo một bản sao của dữ liệu tin nhắn để phát qua socket
            final socketMsgData = Map<String, dynamic>.from(sentMessage);

            // Thêm các trường cần thiết nếu thiếu
            if (socketMsgData['conversationId'] == null) {
              socketMsgData['conversationId'] = conversationId;
            }

            // Phát sự kiện global:message:new
            SocketService.instance.broadcastNewMessage(socketMsgData);
          }
        } catch (e) {
          print('Lỗi khi phát sự kiện socket sau khi gửi tin nhắn: $e');
        }

        return sentMessage;
      } else {
        print('Error sending message: ${response.statusCode} - ${response.body}');
        return null;
      }
    } catch (e) {
      print('Exception when sending message: $e');
      return null;
    }
  }

  Future<List<Map<String, dynamic>>> getMessagesByConversationId(
    int conversationId,
  ) async {
    try {
      final token = await _authService.getAccessToken();
      final currentUserId = await _authService.getCurrentUserId();

      if (token == null) return [];

      print('Getting messages for conversation: $conversationId');

      final response = await http.get(
        Uri.parse('$_baseUrl/messages/conversation/$conversationId'),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode == 200) {
        final result = json.decode(response.body);

        if (result['success'] == true && result['data'] != null) {
          List<Map<String, dynamic>> messages =
              (result['data'] as List)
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

  Future<List<Map<String, dynamic>>> uploadAttachments(List<File> files) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) {
        throw Exception('No authentication token available');
      }

      // Tạo request multipart
      var uri = Uri.parse('$_baseUrl/messages/upload-attachments');
      var request = http.MultipartRequest('POST', uri);

      // Thêm authorization header
      request.headers['Authorization'] = 'Bearer $token';

      // Thêm mỗi file vào request
      for (var file in files) {
        final fileName = path.basename(file.path);
        final mimeType =
            lookupMimeType(file.path) ?? 'application/octet-stream';

        // Thêm file vào request
        final multipartFile = await http.MultipartFile.fromPath(
          'files', // Tên field phải khớp với backend
          file.path,
          filename: fileName,
          contentType: MediaType.parse(mimeType),
        );

        request.files.add(multipartFile);
      }

      // Gửi request
      print('Uploading ${files.length} files to $uri');
      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);

      print('Upload attachments response status: ${response.statusCode}');

      if (response.statusCode == 200) {
        final dynamic responseData = json.decode(response.body);
        print('Upload response type: ${responseData.runtimeType}');

        List<Map<String, dynamic>> attachments = [];

        // Xử lý nhiều định dạng phản hồi khác nhau
        if (responseData is Map<String, dynamic>) {
          if (responseData['data'] != null) {
            final dynamic data = responseData['data'];

            if (data is List) {
              for (var item in data) {
                if (item is Map<String, dynamic>) {
                  attachments.add(item);
                }
              }
            } else if (data is Map<String, dynamic>) {
              attachments.add(data);
            }
          }
        } else if (responseData is List) {
          for (var item in responseData) {
            if (item is Map<String, dynamic>) {
              attachments.add(item);
            }
          }
        }

        print('Processed ${attachments.length} attachments from response');
        return attachments;
      } else {
        print('Error response: ${response.body}');
        throw Exception('Failed to upload attachments: ${response.statusCode}');
      }
    } catch (e) {
      print('Exception uploading attachments: $e');
      throw e;
    }
  }

  Future<Map<String, dynamic>?> sendMessageWithAttachments({
    required int receiverId,
    required String content,
    required int conversationId,
    required List<Map<String, dynamic>> mediaAttachments,
    int? senderId,
  }) async {
    try {
      final token = await _authService.getAccessToken();
      final currentUserId = senderId ?? await _authService.getCurrentUserId();
      final url = '$_baseUrl/messages/send';

      if (token == null) return null;

      print('Sending message with attachments to API: $url');
      print('- From: $currentUserId');
      print('- To: $receiverId');
      print('- In conversation: $conversationId');
      print('- Content: $content');
      print('- Attachments count: ${mediaAttachments.length}');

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
          'mediaAttachments': mediaAttachments,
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
      print('Exception sending message with attachments: $e');
      throw e;
    }
  }

  Future<Map<String, dynamic>?> forwardMessage({
    required int messageId,
    required int conversationId,
  }) async {
    try {
      final token = await _authService.getAccessToken();
      final url = '$_baseUrl/messages/forward';

      if (token == null) return null;

      print('Forwarding message to API: $url');
      print('- messageId: $messageId');
      print('- to conversation: $conversationId');

      final response = await http.post(
        Uri.parse(url),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: json.encode({
          'messageId': messageId,
          'conversationId': conversationId,
        }),
      );

      print('API response status: ${response.statusCode}');

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        print('Forward message success: ${responseData['success']}');
        return responseData['data'];
      } else {
        print('Error response: ${response.body}');
        throw Exception(
          'Không thể chuyển tiếp tin nhắn: ${response.statusCode}',
        );
      }
    } catch (e) {
      print('Exception forwarding message: $e');
      throw e;
    }
  }

  Future<bool> deleteMessageForSender(int messageId) async {
    try {
      final token = await _authService.getAccessToken();
      final url = '$_baseUrl/messages/delete/$messageId';

      if (token == null) return false;

      print('Deleting message for sender: $url');
      print('- messageId: $messageId');

      final response = await http.put(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      print('API response status: ${response.statusCode}');

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        print('Delete message for sender success: ${responseData['success']}');
        return responseData['success'] ?? false;
      } else {
        print('Error response: ${response.body}');
        throw Exception('Không thể xóa tin nhắn: ${response.statusCode}');
      }
    } catch (e) {
      print('Exception deleting message: $e');
      throw e;
    }
  }

  Future<bool> unsendMessage(int messageId) async {
    try {
      final token = await _authService.getAccessToken();
      final url = '$_baseUrl/messages/unsend/$messageId';

      if (token == null) return false;

      print('Unsending message: $url');
      print('- messageId: $messageId');

      final response = await http.put(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      print('API response status: ${response.statusCode}');

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        print('Unsend message success: ${responseData['success']}');
        return responseData['success'] ?? false;
      } else {
        print('Error response: ${response.body}');
        throw Exception('Không thể thu hồi tin nhắn: ${response.statusCode}');
      }
    } catch (e) {
      print('Exception unsending message: $e');
      throw e;
    }
  }

  Future<bool> deleteMessageForReceiver(int messageId) async {
    try {
      final token = await _authService.getAccessToken();
      final url = '$_baseUrl/messages/delete-for-receiver/$messageId';

      if (token == null) return false;

      print('Deleting message for receiver: $url');
      print('- messageId: $messageId');

      final response = await http.put(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      print('API response status: ${response.statusCode}');

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        print(
          'Delete message for receiver success: ${responseData['success']}',
        );
        return responseData['success'] ?? false;
      } else {
        print('Error response: ${response.body}');
        throw Exception('Không thể xóa tin nhắn: ${response.statusCode}');
      }
    } catch (e) {
      print('Exception deleting message: $e');
      throw e;
    }
  }
}
