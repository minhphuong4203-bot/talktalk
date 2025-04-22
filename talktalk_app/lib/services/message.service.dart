import 'dart:convert';

import 'dart:math';
import 'package:http/http.dart' as http;
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'auth_service.dart';
import '../models/message.model.dart';
import 'package:http/http.dart' as http;
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'auth_service.dart';


class MessageService {
  final AuthService _authService = AuthService();
  final String _baseUrl = dotenv.env['API_BASE_URL'] ?? '';


  Future<List<MessageModel>?> fetchMessages(int conversationId) async {
    try {
      print('Fetching messages for conversation: $conversationId');

      // Check if conversation ID is valid
      if (conversationId <= 0) {
        throw Exception('Invalid conversation ID');
      }

      final token = await _authService.getAccessToken();
      if (token == null) {
        throw Exception('No authentication token available');
      }

      // Try the first endpoint format
      String endpoint = '$_baseUrl/api/messages/$conversationId';
      var response = await http.get(
        Uri.parse(endpoint),
        headers: {'Authorization': 'Bearer $token'},
      );

      // Log the response status for debugging
      print('Messages API response status: ${response.statusCode}');

      if (response.statusCode == 404) {
        // Try alternative endpoint format if the first one fails
        endpoint = '$_baseUrl/api/conversations/$conversationId/messages';
        response = await http.get(
          Uri.parse(endpoint),
          headers: {'Authorization': 'Bearer $token'},
        );

        print('Alternative API response status: ${response.statusCode}');

        if (response.statusCode != 200) {
          // Try one more endpoint format
          endpoint = '$_baseUrl/messages/conversation/$conversationId';
          response = await http.get(
            Uri.parse(endpoint),
            headers: {'Authorization': 'Bearer $token'},
          );

          print('Final API response status: ${response.statusCode}');

          if (response.statusCode != 200) {
            print('Error response: ${response.body}');
            throw Exception('Failed to load messages: ${response.statusCode}');
          }
        }
      } else if (response.statusCode != 200) {
        print('Error response: ${response.body}');
        throw Exception('Failed to load messages: ${response.statusCode}');
      }

      // Parse the response data
      final data = json.decode(response.body);
      print('Response structure: ${data.runtimeType}');

      try {
        // Process the response based on its structure
        if (data is Map && data['success'] == true) {
          if (data['data'] is List) {
            // Format: {success: true, data: [...]}
            return (data['data'] as List)
                .map<MessageModel>((messageData) {
                  try {
                    return MessageModel.fromMap(messageData);
                  } catch (e) {
                    print('Error converting message: $e');
                    throw e;
                  }
                })
                .whereType<MessageModel>() // Filter out nulls
                .toList();
          } else if (data['data'] is Map && data['data']['messages'] is List) {
            // Format: {success: true, data: {messages: [...]}}
            print('Found nested messages structure');
            return (data['data']['messages'] as List)
                .map<MessageModel?>((messageData) {
                  try {
                    return MessageModel.fromMap(messageData);
                  } catch (e) {
                    print('Error converting message: $e');
                    print('Problematic data: $messageData');
                    return null;
                  }
                })
                .whereType<MessageModel>() // Filter out nulls
                .toList();
          }
        }

        if (data is Map && data['messages'] is List) {
          // Format: {messages: [...]}
          return (data['messages'] as List)
              .map<MessageModel?>((messageData) {
                try {
                  return MessageModel.fromMap(messageData);
                } catch (e) {
                  print('Error converting message: $e');
                  return null;
                }
              })
              .whereType<MessageModel>() // Filter out nulls
              .toList();
        } else if (data is List) {
          // Format: direct list [...]
          return data
              .map<MessageModel?>((messageData) {
                try {
                  return MessageModel.fromMap(messageData);
                } catch (e) {
                  print('Error converting message: $e');
                  return null;
                }
              })
              .whereType<MessageModel>() // Filter out nulls
              .toList();
        }

        // Last attempt with more detailed logging
        print('No standard format found, performing detailed inspection');
        final sample = response.body.substring(
          0,
          min(300, response.body.length),
        );
        print('Response sample: $sample');

        if (data is Map) {
          // Try to locate any list in the response that might contain messages
          for (var key in data.keys) {
            final value = data[key];
            if (value is List && value.isNotEmpty) {
              print('Attempting to extract messages from "$key" field');
              return value
                  .map<MessageModel?>((m) {
                    try {
                      return MessageModel.fromMap(m);
                    } catch (e) {
                      print('Error converting message from "$key": $e');
                      return null;
                    }
                  })
                  .whereType<MessageModel>()
                  .toList();
            } else if (value is Map) {
              // Look one level deeper
              for (var subKey in value.keys) {
                final subValue = value[subKey];
                if (subValue is List && subValue.isNotEmpty) {
                  print(
                    'Attempting to extract messages from "$key.$subKey" field',
                  );
                  return subValue
                      .map<MessageModel?>((m) {
                        try {
                          return MessageModel.fromMap(m);
                        } catch (e) {
                          print(
                            'Error converting message from "$key.$subKey": $e',
                          );
                          return null;
                        }
                      })
                      .whereType<MessageModel>()
                      .toList();
                }
              }
            }
          }
        }

        return [];
      } catch (e) {
        print('Error parsing message data: $e');
        return [];
      }
    } catch (e) {
      print('Error fetching messages: $e');
      return [];

  Future<List> fetchMessages(int conversationId) async {
    final token = await _authService.getAccessToken();
    final url = '$_baseUrl/messages/conversation/$conversationId';

    final response = await http.get(
      Uri.parse(url),
      headers: {'Authorization': 'Bearer $token'},
    );

    if (response.statusCode == 200) {
      final data = json.decode(response.body);
      return data['data']['messages'];
    } else if (response.statusCode == 404) {
      print('Không tìm thấy cuộc trò chuyện: $conversationId');
      return [];
    } else {
      print('Lỗi khi lấy tin nhắn: ${response.body}');
      throw Exception('Không thể tải tin nhắn: ${response.statusCode}');

    }
  }

  Future<Map<String, dynamic>?> sendMessage({
    required int receiverId,
    required String content,
    required int conversationId,
    int? senderId,
  }) async {
    try {
      final token = await _authService.getAccessToken();
      final currentUserId = senderId ?? await _authService.getCurrentUserId();
      final url = '$_baseUrl/messages/send';

      if (token == null) return null;

      print('Sending message to API: $url');
      print('- From: $currentUserId');
      print('- To: $receiverId');
      print('- In conversation: $conversationId');
      print('- Content: $content');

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
      print('Exception sending message: $e');
      throw e;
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

  // Future<void> markAsRead(int conversationId) async {
  //   final token = await _authService.getAccessToken();
  //   final url = '$_baseUrl/messages/read/$conversationId';

  //   try {
  //     final response = await http.patch(
  //       Uri.parse(url),
  //       headers: {'Authorization': 'Bearer $token'},
  //     );

  //     if (response.statusCode != 200) {
  //       throw Exception(
  //         'Failed to mark messages as read: ${response.statusCode}',
  //       );
  //     }
  //   } catch (e) {
  //     print('Lỗi khi đánh dấu đã đọc: $e');
  //     throw e;
  //   }
  // }


  Future<List<Map<String, dynamic>>> getMessagesByConversationId(int conversationId) async {
  try {
    final token = await _authService.getAccessToken();
    final currentUserId = await _authService.getCurrentUserId();
    
    if (token == null) return [];

    print('Getting messages for conversation: $conversationId');

    final response = await http.get(
      Uri.parse('$_baseUrl/messages/conversation/$conversationId'),
      headers: {
        'Authorization': 'Bearer $token',
      },
    );

    if (response.statusCode == 200) {
      final result = json.decode(response.body);
      
      if (result['success'] == true && result['data'] != null) {
        List<Map<String, dynamic>> messages = (result['data'] as List)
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

  Future<void> markAsRead(int conversationId) async {
    final token = await _authService.getAccessToken();
    final url = '$_baseUrl/messages/read/$conversationId';

    try {
      final response = await http.patch(
        Uri.parse(url),
        headers: {'Authorization': 'Bearer $token'},
      );

      if (response.statusCode != 200) {
        throw Exception(
          'Failed to mark messages as read: ${response.statusCode}',
        );
      }
    } catch (e) {
      print('Lỗi khi đánh dấu đã đọc: $e');
      throw e;
    }
  }


  Future<void> unsendMessage(int messageId) async {
    final token = await _authService.getAccessToken();
    final url = '$_baseUrl/messages/unsend/$messageId';

    try {
      final response = await http.put(
        Uri.parse(url),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: json.encode({}),
      );

      if (response.statusCode != 200) {
        throw Exception('Failed to unsend message: ${response.statusCode}');
      }
    } catch (e) {
      print('Lỗi khi thu hồi tin nhắn: $e');
      throw e;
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

  Future<Map<String, dynamic>> forwardMessage({
    required int messageId,
    required int receiverId,
    required int conversationId,
  }) async {
    final token = await _authService.getAccessToken();
    final url = '$_baseUrl/messages/forward';

    try {
      final response = await http.post(
        Uri.parse(url),
        headers: {
          'Authorization': 'Bearer $token',
          'Content-Type': 'application/json',
        },
        body: json.encode({
          'messageId': messageId,
          'receiverId': receiverId,
          'conversationId': conversationId,
        }),
      );

      if (response.statusCode == 200) {
        return json.decode(response.body)['data'];
      } else {
        throw Exception('Failed to forward message: ${response.statusCode}');
      }
    } catch (e) {
      print('Lỗi khi chuyển tiếp tin nhắn: $e');
      throw e;
    }
  }
}
