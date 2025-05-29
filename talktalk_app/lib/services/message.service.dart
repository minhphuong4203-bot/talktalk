import 'dart:convert';
import 'dart:io';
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

  // Lấy danh sách tin nhắn của một cuộc trò chuyện
  Future<List<MessageModel>?> fetchMessages(int conversationId) async {
    try {
      if (conversationId <= 0) {
        throw Exception('ID cuộc trò chuyện không hợp lệ');
      }

      final token = await _authService.getAccessToken();
      if (token == null) {
        throw Exception('Không có token xác thực');
      }

      final endpoint = '$_baseUrl/messages/conversation/$conversationId';
      final response = await http.get(
        Uri.parse(endpoint),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        return _parseMessagesResponse(responseData);
      } else {
        print('Lỗi lấy tin nhắn: ${response.statusCode} - ${response.body}');
        return [];
      }
    } catch (e) {
      print('Exception khi lấy tin nhắn: $e');
      return [];
    }
  }

  // Phân tích cú pháp phản hồi từ API tin nhắn
  List<MessageModel> _parseMessagesResponse(dynamic responseData) {
    List<MessageModel> messages = [];

    try {
      if (responseData is Map<String, dynamic> &&
          responseData['data'] != null) {
        final data = responseData['data'];

        if (data is Map<String, dynamic> && data['messages'] is List) {
          // Trường hợp {data: {messages: [...]}
          _extractMessagesFromList(data['messages'], messages);
        } else if (data is List) {
          // Trường hợp {data: [...]}
          _extractMessagesFromList(data, messages);
        } else if (data is Map<String, dynamic>) {
          // Tìm kiếm danh sách tin nhắn trong các trường con
          for (var key in data.keys) {
            if (data[key] is List && key.contains('message')) {
              _extractMessagesFromList(data[key], messages);
            }
          }
        }
      } else if (responseData is List) {
        // Trường hợp API trả về danh sách tin nhắn trực tiếp
        _extractMessagesFromList(responseData, messages);
      }
    } catch (e) {
      print('Lỗi khi phân tích dữ liệu tin nhắn: $e');
    }

    return messages;
  }

  // Trích xuất tin nhắn từ danh sách dữ liệu
  void _extractMessagesFromList(
    List messagesList,
    List<MessageModel> messages,
  ) {
    for (var messageData in messagesList) {
      try {
        if (messageData is Map<String, dynamic>) {
          messageData.putIfAbsent('receiverId', () => 0);
          messageData.putIfAbsent('mediaAttachments', () => []);
          final message = MessageModel.fromMap(messageData);
          messages.add(message);
        }
      } catch (e) {
        print('Lỗi chuyển đổi tin nhắn: $e');
      }
    }
  }

  // Gửi tin nhắn văn bản
  Future<Map<String, dynamic>?> sendMessage({
    required int receiverId,
    required String content,
    required int conversationId,
    int? senderId,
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
          if (senderId != null) 'senderId': senderId,
        }),
      );

      if (response.statusCode == 201) {
        final Map<String, dynamic> sentMessage = jsonDecode(response.body);
        _notifySocketOfNewMessage(sentMessage, conversationId);
        return sentMessage;
      } else {
        print('Lỗi gửi tin nhắn: ${response.statusCode} - ${response.body}');
        return null;
      }
    } catch (e) {
      print('Exception khi gửi tin nhắn: $e');
      return null;
    }
  }

  // Thông báo tin nhắn mới qua socket
  void _notifySocketOfNewMessage(
    Map<String, dynamic> message,
    int conversationId,
  ) {
    try {
      if (SocketService.instance != null &&
          SocketService.instance.isConnected) {
        final socketMsgData = Map<String, dynamic>.from(message);
        if (socketMsgData['conversationId'] == null) {
          socketMsgData['conversationId'] = conversationId;
        }
        SocketService.instance.broadcastNewMessage(socketMsgData);
      }
    } catch (e) {
      print('Lỗi khi phát sự kiện socket tin nhắn mới: $e');
    }
  }

  // Tải lên tệp đính kèm
  Future<List<Map<String, dynamic>>> uploadAttachments(List<File> files) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) {
        throw Exception('Không có token xác thực');
      }

      var uri = Uri.parse('$_baseUrl/messages/upload-attachments');
      var request = http.MultipartRequest('POST', uri);
      request.headers['Authorization'] = 'Bearer $token';

      // Thêm mỗi file vào request
      for (var file in files) {
        final fileName = path.basename(file.path);
        final mimeType =
            lookupMimeType(file.path) ?? 'application/octet-stream';
        final multipartFile = await http.MultipartFile.fromPath(
          'files',
          file.path,
          filename: fileName,
          contentType: MediaType.parse(mimeType),
        );
        request.files.add(multipartFile);
      }

      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);

      if (response.statusCode == 200) {
        return _parseAttachmentsResponse(jsonDecode(response.body));
      } else {
        throw Exception(
          'Không thể tải lên tệp đính kèm: ${response.statusCode}',
        );
      }
    } catch (e) {
      print('Exception khi tải lên tệp đính kèm: $e');
      throw e;
    }
  }

  // Phân tích phản hồi từ API tệp đính kèm
  List<Map<String, dynamic>> _parseAttachmentsResponse(dynamic responseData) {
    List<Map<String, dynamic>> attachments = [];

    try {
      if (responseData is Map<String, dynamic> &&
          responseData['data'] != null) {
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
      } else if (responseData is List) {
        for (var item in responseData) {
          if (item is Map<String, dynamic>) {
            attachments.add(item);
          }
        }
      }
    } catch (e) {
      print('Lỗi khi phân tích dữ liệu tệp đính kèm: $e');
    }

    return attachments;
  }
  // Gửi tin nhắn văn bản

  // Gửi tin nhắn có tệp đính kèm
  Future<Map<String, dynamic>?> sendMessageWithAttachments({
    required int receiverId,
    required String content,
    required int conversationId,
    int? senderId,
    List<Map<String, dynamic>>? mediaAttachments,
  }) async {
    try {
      final token = await _authService.getAccessToken();
      final url = '$_baseUrl/messages/send';

      // Chuẩn bị dữ liệu gửi đi
      Map<String, dynamic> requestData = {
        'receiverId': receiverId,
        'content': content,
        'conversationId': conversationId,
      };

      // Thêm senderId nếu có
      if (senderId != null) {
        requestData['senderId'] = senderId;
      }

      // Thêm danh sách tệp đính kèm nếu có
      if (mediaAttachments != null && mediaAttachments.isNotEmpty) {
        requestData['mediaAttachments'] = mediaAttachments;
      }

      final response = await http.post(
        Uri.parse(url),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(requestData),
      );

      if (response.statusCode == 201 || response.statusCode == 200) {
        final Map<String, dynamic> responseData = jsonDecode(response.body);

        // Lấy dữ liệu tin nhắn đã gửi
        Map<String, dynamic> sentMessage;
        if (responseData['data'] != null) {
          sentMessage = responseData['data'];
        } else {
          sentMessage = responseData;
        }

        // Thông báo qua socket
        _notifySocketOfNewMessage(sentMessage, conversationId);
        return sentMessage;
      } else {
        print('Lỗi gửi tin nhắn: ${response.statusCode} - ${response.body}');
        return null;
      }
    } catch (e) {
      print('Exception khi gửi tin nhắn: $e');
      return null;
    }
  }

  // Chuyển tiếp tin nhắn đến cuộc trò chuyện khác
  Future<Map<String, dynamic>?> forwardMessage({
    required int messageId,
    required int conversationId,
  }) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) return null;

      final url = '$_baseUrl/messages/forward';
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

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        return responseData['data'];
      } else {
        throw Exception(
          'Không thể chuyển tiếp tin nhắn: ${response.statusCode}',
        );
      }
    } catch (e) {
      print('Exception khi chuyển tiếp tin nhắn: $e');
      throw e;
    }
  }

  // Xóa tin nhắn cho người gửi
  Future<bool> deleteMessageForSender(int messageId) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) return false;

      final url = '$_baseUrl/messages/delete/$messageId';
      final response = await http.put(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        return responseData['success'] ?? false;
      } else {
        throw Exception('Không thể xóa tin nhắn: ${response.statusCode}');
      }
    } catch (e) {
      print('Exception khi xóa tin nhắn: $e');
      throw e;
    }
  }

  // Thu hồi tin nhắn
  Future<bool> unsendMessage(int messageId, {int? conversationId}) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) return false;

      final url = '$_baseUrl/messages/unsend/$messageId';
      final response = await http.put(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        
        // Phát sự kiện socket nếu thành công và có conversation ID
        if (responseData['success'] == true && conversationId != null) {
          try {
            if (SocketService.instance != null && SocketService.instance.isConnected) {
              // Sử dụng phương thức mới để phát sự kiện thu hồi
              SocketService.instance.unsendMessage(messageId, conversationId);
              
              // Phát thêm sự kiện global để đảm bảo tất cả client nhận được
              SocketService.instance.emitEvent('global:message:unsent', {
                'messageId': messageId,
                'conversationId': conversationId,
                'timestamp': DateTime.now().toIso8601String()
              });
            }
          } catch (e) {
            print('Lỗi khi phát sự kiện socket thu hồi tin nhắn: $e');
          }
        }
        
        return responseData['success'] ?? false;
      } else {
        throw Exception('Không thể thu hồi tin nhắn: ${response.statusCode}');
      }
    } catch (e) {
      print('Exception khi thu hồi tin nhắn: $e');
      throw e;
    }
  }

  // Xóa tin nhắn cho người nhận
  Future<bool> deleteMessageForReceiver(int messageId) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) return false;

      final url = '$_baseUrl/messages/delete-for-receiver/$messageId';
      final response = await http.put(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode == 200) {
        final responseData = json.decode(response.body);
        return responseData['success'] ?? false;
      } else {
        throw Exception('Không thể xóa tin nhắn: ${response.statusCode}');
      }
    } catch (e) {
      print('Exception khi xóa tin nhắn: $e');
      throw e;
    }
  }

  // Lấy tin nhắn mới sau một tin nhắn cụ thể
  Future<List<Map<String, dynamic>>?> getMessagesAfter(
    int conversationId,
    int lastMessageId,
  ) async {
    try {
      final token = await _authService.getAccessToken();
      final url =
          '$_baseUrl/messages/conversation/$conversationId?after=$lastMessageId';

      final response = await http.get(
        Uri.parse(url),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );

      if (response.statusCode == 200) {
        final dynamic data = jsonDecode(response.body);

        if (data is Map) {
          return [Map<String, dynamic>.from(data)];
        } else if (data is List) {
          return data.map((item) => Map<String, dynamic>.from(item)).toList();
        } else {
          return [];
        }
      } else {
        print(
          'Lỗi khi lấy tin nhắn mới: ${response.statusCode} - ${response.body}',
        );
        return [];
      }
    } catch (e) {
      print('Exception khi lấy tin nhắn mới: $e');
      return [];
    }
  }

  // Ghim tin nhắn
  Future<MessageModel?> pinMessage({required int messageId}) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) return null;

      final url = '$_baseUrl/messages/pin/$messageId';
      final response = await http.put(
        Uri.parse(url),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({'messageId': messageId}),
      );

      print('Kết quả pin message: ${response.statusCode}');

      if (response.statusCode == 200 || response.statusCode == 201) {
        final Map<String, dynamic> responseData = jsonDecode(response.body);
        if (responseData['data'] != null) {
          // Phân tích dữ liệu trả về
          final responseMessage = responseData['data'];
          if (responseMessage is Map<String, dynamic>) {
            // Nếu phản hồi là một tin nhắn duy nhất
            return MessageModel.fromMap(responseMessage);
          } else if (responseMessage is List && responseMessage.isNotEmpty) {
            // Nếu phản hồi là danh sách tin nhắn, lấy tin nhắn đầu tiên
            return MessageModel.fromMap(responseMessage[0]);
          }
        }
      }

      print('Lỗi ghim tin nhắn: ${response.statusCode} - ${response.body}');
      return null;
    } catch (e) {
      print('Exception khi ghim tin nhắn: $e');
      return null;
    }
  }

  // Hủy ghim tin nhắn
  Future<bool> unpinMessage({required int messageId}) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) return false;

      final url = '$_baseUrl/messages/unpin/$messageId';
      final response = await http.put(
        Uri.parse(url),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({'messageId': messageId}),
      );

      return response.statusCode == 200;
    } catch (e) {
      print('Exception khi hủy ghim tin nhắn: $e');
      return false;
    }
  }

  // Lấy danh sách tin nhắn ghim của cuộc trò chuyện
  Future<List<MessageModel>> getPinnedMessages(int conversationId) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) return [];

      final url = '$_baseUrl/messages/pinned/$conversationId';

      print('Đang lấy tin nhắn ghim từ URL: $url');

      final response = await http.get(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      print('API response status: ${response.statusCode}');

      if (response.statusCode == 200) {
        final Map<String, dynamic> responseData = jsonDecode(response.body);

        if (responseData['data'] != null && responseData['data'] is List) {
          List<MessageModel> result = [];
          List<dynamic> pinnedMessages = responseData['data'];

          for (var item in pinnedMessages) {
            try {
              // Parse trực tiếp vì dữ liệu đã chứa đủ thông tin ghim
              final message = MessageModel.fromMap(item);
              result.add(message);
            } catch (e) {
              print('Lỗi parse tin nhắn ghim: $e');
            }
          }
          return result;
        }
      }

      return [];
    } catch (e) {
      print('Exception khi lấy danh sách tin nhắn ghim: $e');
      return [];
    }
  }

  // Thêm phương thức để lấy thông tin chi tiết của tin nhắn qua ID
  Future<MessageModel?> getMessageById(int messageId) async {
    try {
      final token = await _authService.getAccessToken();
      if (token == null) return null;

      final url = '$_baseUrl/messages/$messageId';
      final response = await http.get(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode == 200) {
        final Map<String, dynamic> responseData = jsonDecode(response.body);
        if (responseData['data'] != null) {
          var messageData = responseData['data'];
          messageData['isPinned'] = true; // Đánh dấu là tin nhắn ghim
          return MessageModel.fromMap(messageData);
        }
      }
      return null;
    } catch (e) {
      print('Lỗi lấy chi tiết tin nhắn ID $messageId: $e');
      return null;
    }
  }
}
