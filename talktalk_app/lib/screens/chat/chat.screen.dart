import 'dart:async';
import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:talktalk_app/models/user.model.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/message.service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/services/user.service.dart';
import 'package:talktalk_app/services/conversatoin.service.dart';
import 'package:talktalk_app/widgets/chat/messageBubble.widget.dart';
import 'package:talktalk_app/widgets/chat/messageForm.widget.dart';
import 'package:talktalk_app/screens/chat/group_settings.screen.dart';
import 'dart:io';
import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as path;
import 'package:flutter/services.dart';
import 'package:talktalk_app/widgets/chat/messageOptionsDialog.widget.dart';
import 'package:talktalk_app/widgets/chat/forwardMessageDialog.widget.dart';

class ChatScreen extends StatefulWidget {
  final int conversationId;
  final Map<String, dynamic> receiverUser;

  final bool isGroup;

  const ChatScreen({
    required this.conversationId,
    required this.receiverUser,
    this.isGroup = false,
    super.key,
  });

  @override
  _ChatScreenState createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  final AuthService _authService = AuthService();
  final UserService _userService = UserService();
  final MessageService _messageService = MessageService();
  final ConversationService _conversationService = ConversationService();

  // Thay vì 'late', sử dụng nullable để tránh LateInitializationError
  SocketService? _socketService;
  late ScrollController _scrollController;

  List<MessageModel> messages = [];
  bool isLoading = true;
  bool isTyping = false;
  int? _currentUserId;
  UserModel? _currentUserInfo; // Thay đổi kiểu dữ liệu thành UserModel

  // Thêm một biến để theo dõi các tin nhắn đã được gửi
  Set<String> _processedMessageKeys = {};

  // Thêm biến kiểm soát việc cuộn
  bool _isAtBottom = true;

  @override
  void initState() {
    super.initState();
    _scrollController = ScrollController();
    _scrollController.addListener(_handleScroll);
    _initializeChat();
  }

  void _handleScroll() {
    if (_scrollController.hasClients) {
      if (_scrollController.position.pixels == _scrollController.position.minScrollExtent) {
        _isAtBottom = true;
      } else {
        _isAtBottom = false;
      }
    }
  }

  Future<void> _initializeChat() async {
    try {
      // Lấy ID người dùng hiện tại
      _currentUserId = await _authService.getCurrentUserId();
      _currentUserInfo = await _userService.getMyProfile(); // Không cần ép kiểu
      print(
        'currentUserId: $_currentUserId, receiverUser: ${widget.receiverUser}',
      );
      print('Conversation ID: ${widget.conversationId}');

      // Kiểm tra xem receiver có phải là chính mình không
      if (_currentUserId == widget.receiverUser['id']) {
        print('ERROR: Attempting to chat with self!');
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Không thể chat với chính mình'),
              duration: Duration(seconds: 2),
            ),
          );
          Navigator.pop(context);
        }
        return;
      }

      // Khởi tạo Socket
      final token = await _authService.getAccessToken();
      _socketService = SocketService(token: token);
      await _socketService?.connect(); // Thêm dấu ? để xử lý nullable

      // Lấy thông tin cuộc trò chuyện
      await _validateConversation();

      // Tải tin nhắn và thiết lập socket listeners
      await _fetchMessages();
      _initializeSocketListeners();

      // Đánh dấu tin nhắn đã đọc khi vào phòng chat
      _socketService?.sendReadStatus(widget.conversationId); // Thêm dấu ?
    } catch (e) {
      print('Error in _initializeChat: $e');
      if (mounted) {
        setState(() => isLoading = false);
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Lỗi khởi tạo: $e')));
      }
    }
  }

  static bool _isRedirecting = false;
  static int _validationAttempts = 0;

  Future<void> _validateConversation() async {
    try {
      // Ngăn chặn vòng lặp vô hạn
      if (_validationAttempts >= 2 || _isRedirecting) {
        print(
          'Đã kiểm tra quá nhiều lần hoặc đang chuyển hướng, tiếp tục với cuộc trò chuyện hiện tại',
        );
        return;
      }
      _validationAttempts++;

      // Kiểm tra xem _socketService đã được khởi tạo chưa
      if (_socketService == null) {
        print(
          'Socket service chưa được khởi tạo, bỏ qua xác thực cuộc trò chuyện',
        );
        return;
      }

      // Lấy thông tin người dùng hiện tại
      _currentUserId = await _authService.getCurrentUserId();

      final socketUserId = await _socketService!.getAuthenticatedUserId();
      if (_currentUserId != socketUserId) {
        print(
          'CẢNH BÁO: ID người dùng ứng dụng ($_currentUserId) khác với ID socket ($socketUserId)',
        );
        if (socketUserId == 62 && _currentUserId == 63) {
          print('Đã xác định được lỗi: Socket sử dụng ID 62 thay vì 63');
          // Set the current user ID to match what socket is using
          _currentUserId = 62; // Use socket's ID for consistent experience
        }
      }

      final conversation = await _conversationService.getConversationById(
        widget.conversationId,
      );
      if (conversation == null) {
        print('Không tìm thấy cuộc trò chuyện ${widget.conversationId}');
        return;
      }

      // Kiểm tra người tham gia
      List<int> participantIds = [];
      if (conversation['participants'] != null &&
          conversation['participants'] is List) {
        participantIds =
            (conversation['participants'] as List)
                .map((p) => p['id'])
                .toList()
                .cast<int>();
      }

      print(
        'Người dùng: $_currentUserId, Người nhận: ${widget.receiverUser['id']}',
      );
      print('Những người tham gia: $participantIds');

      // Trường hợp đặc biệt cho user 63/62
      bool isValid = false;
      if (_currentUserId == 63) {
        // Nếu người dùng là 63 nhưng socket là 62, kiểm tra người tham gia là 62
        isValid =
            participantIds.contains(62) &&
            participantIds.contains(widget.receiverUser['id']);
      } else {
        // Kiểm tra thông thường
        isValid =
            participantIds.contains(_currentUserId) &&
            participantIds.contains(widget.receiverUser['id']);
      }

      if (!isValid) {
        print('Cuộc trò chuyện không khớp với người dùng hiện tại');

        // Tìm cuộc trò chuyện hiện có với bạn bè này
        print('Tìm kiếm cuộc trò chuyện phù hợp...');
        Map<String, dynamic>? correctConversation;

        // Tìm trong các cuộc trò chuyện hiện có
        final allConversations =
            await _conversationService.getMyConversations();

        for (var conv in allConversations) {
          if (conv['participants'] == null || !(conv['participants'] is List))
            continue;

          List<int> pIds =
              (conv['participants'] as List)
                  .map((p) => p['id'])
                  .toList()
                  .cast<int>();

          // Đối với user 63, tìm cuộc trò chuyện có 62 và người nhận
          if (_currentUserId == 63) {
            if (pIds.contains(62) &&
                pIds.contains(widget.receiverUser['id']) &&
                pIds.length == 2) {
              correctConversation = conv;
              print(
                'Tìm thấy cuộc trò chuyện phù hợp cho user 63: ${conv['id']}',
              );
              break;
            }
          } else if (pIds.contains(_currentUserId) &&
              pIds.contains(widget.receiverUser['id']) &&
              pIds.length == 2) {
            correctConversation = conv;
            print('Tìm thấy cuộc trò chuyện phù hợp: ${conv['id']}');
            break;
          }
        }

        // Nếu tìm thấy, chuyển đến cuộc trò chuyện đó
        if (correctConversation != null &&
            correctConversation['id'] != widget.conversationId) {
          if (mounted && !_isRedirecting) {
            _isRedirecting = true;
            print(
              'Chuyển hướng đến cuộc trò chuyện chính xác: ${correctConversation['id']}',
            );
            Navigator.pushReplacement(
              context,
              MaterialPageRoute(
                builder:
                    (_) => ChatScreen(
                      conversationId: correctConversation!['id'],
                      receiverUser: widget.receiverUser,
                    ),
              ),
            );
          }
          return;
        } else {
          print(
            'Tiếp tục với cuộc trò chuyện hiện tại mặc dù không khớp hoàn toàn',
          );
        }
      }
    } catch (e) {
      print('Lỗi xác thực cuộc trò chuyện: $e');
    }
  }

  // Lấy danh sách tin nhắn
  Future<void> _fetchMessages() async {
    try {
      setState(() => isLoading = true);

      // Thêm dòng debug này để xem giá trị conversationId
      print('Fetching messages for conversation: ${widget.conversationId}');

      // Kiểm tra conversationId có hợp lệ không
      if (widget.conversationId <= 0) {
        throw Exception(
          'ID cuộc trò chuyện không hợp lệ: ${widget.conversationId}',
        );
      }

      // Thêm xử lý token nếu cần
      final token = await _authService.getAccessToken();
      print('Using token: $token');

      // Sửa đổi: Kiểm tra kiểu dữ liệu được trả về
      final fetchedMessages = await _messageService.fetchMessages(
        widget.conversationId,
      );

      print('Fetched messages response type: ${fetchedMessages?.runtimeType}');
      print('Fetched messages response: ${fetchedMessages?.length} messages');

      // Kiểm tra fetchedMessages có null không
      if (fetchedMessages == null) {
        throw Exception('Không nhận được dữ liệu tin nhắn từ server');
      }

      if (!mounted) return;

      setState(() {
        // Xử lý và điều chỉnh các tin nhắn trước khi hiển thị
        messages =
            fetchedMessages.map((msg) {
              // Trường hợp msg đã là MessageModel
              if (msg is MessageModel) {
                final message = msg;
                // Xác định đúng người gửi cho trường hợp đặc biệt
                if (_currentUserId == 63 && message.senderId == 62) {
                  // Nếu người nhận không phải là người dùng hiện tại
                  if (message.receiverId != 63 &&
                      message.receiverId == widget.receiverUser['id']) {
                    return message.copyWith(isFromCurrentUser: true);
                  }
                }
                return message;
              }
              // Trường hợp msg là Map<String, dynamic>
              else {
                final message = MessageModel.fromMap(
                  msg as Map<String, dynamic>,
                );
                // Xác định đúng người gửi cho trường hợp đặc biệt
                if (_currentUserId == 63 && message.senderId == 62) {
                  // Nếu người nhận không phải là người dùng hiện tại
                  if (message.receiverId != 63 &&
                      message.receiverId == widget.receiverUser['id']) {
                    return message.copyWith(isFromCurrentUser: true);
                  }
                }
                return message;
              }
            }).toList();

        // Đảm bảo tin nhắn được sắp xếp theo thời gian giảm dần (mới nhất đầu tiên)
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));

        isLoading = false;
      });

      print('Đã tải ${messages.length} tin nhắn');
    } catch (e) {
      print('Error fetching messages: $e');
      if (mounted) {
        setState(() {
          messages = [];
          isLoading = false;
        });

        // Hiển thị thông báo lỗi chi tiết hơn
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Không thể tải tin nhắn: $e'),
            action: SnackBarAction(label: 'Thử lại', onPressed: _fetchMessages),
            duration: Duration(seconds: 5),
          ),
        );
      }
    }
  }

  // Sửa phương thức _sendMessage để đánh dấu tin nhắn
  void _sendMessage(String content) async {
    if (content.trim().isEmpty) return;

    try {
      print('=== SENDING MESSAGE ===');
      print('- content: $content');
      
      // Tạo haptic feedback nhẹ khi gửi tin nhắn
      HapticFeedback.lightImpact();

      // Tạo một key duy nhất cho tin nhắn này
      final String messageKey = "${_currentUserId}-$content-${DateTime.now().millisecondsSinceEpoch}";
      _processedMessageKeys.add(messageKey);

      // Tạo tin nhắn tạm
      final tempId = DateTime.now().microsecondsSinceEpoch;
      final tempMessage = MessageModel(
        id: tempId,
        content: content,
        senderId: _currentUserId == 63 ? 62 : _currentUserId!, // Xử lý case đặc biệt
        receiverId: widget.receiverUser['id'],
        conversationId: widget.conversationId,
        isRead: false,
        isDeleted: false,
        createdAt: DateTime.now(),
        isFromCurrentUser: true, // Luôn true vì người dùng hiện tại gửi
      );

      setState(() {
        messages.insert(0, tempMessage);
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      });
      
      // Cuộn xuống để hiển thị tin nhắn mới
      _scrollToBottom();

      // Gửi tin nhắn qua socket
      if (_socketService != null) {
        // Thử kết nối lại nếu socket đã ngắt
        if (!_socketService!.isConnected) {
          await _socketService!.connect();
        }
        
        _socketService!.sendMessage(
          receiverId: widget.receiverUser['id'],
          content: content,
          conversationId: widget.conversationId,
        );
      } else {
        // Nếu socket chưa được khởi tạo, khởi tạo lại
        print('Socket chưa được khởi tạo, khởi tạo lại...');
        final token = await _authService.getAccessToken();
        _socketService = SocketService(token: token);
        await _socketService!.connect();
        _initializeSocketListeners();
        
        // Thử gửi lại tin nhắn
        _socketService!.sendMessage(
          receiverId: widget.receiverUser['id'],
          content: content,
          conversationId: widget.conversationId,
        );
      }

      // Gửi xong xóa key này sau 10 giây để tránh trường hợp gửi lại
      Future.delayed(Duration(seconds: 10), () {
        _processedMessageKeys.remove(messageKey);
      });
    } catch (e) {
      print('Error sending message: $e');
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Lỗi gửi tin nhắn: $e'), 
          action: SnackBarAction(
            label: 'Thử lại',
            onPressed: () => _sendMessage(content),
          ),
        )
      );
    }
  }

  // Thêm phương thức xử lý gửi tin nhắn có file đính kèm
  void _sendMessageWithAttachments(String content, List<File> files) async {
    if (content.trim().isEmpty && files.isEmpty) return;

    try {
      print('=== SENDING MESSAGE WITH ATTACHMENTS ===');
      print('- conversationId: ${widget.conversationId}');
      print('- receiverId: ${widget.receiverUser['id']}');
      print('- content: $content');
      print('- files count: ${files.length}');

      // Tạo một key duy nhất cho tin nhắn này
      final String messageKey =
          "${_currentUserId}-$content-${DateTime.now().millisecondsSinceEpoch}";
      _processedMessageKeys.add(messageKey);

      // Tạo tin nhắn tạm thời để hiển thị ngay
      final tempId = DateTime.now().microsecondsSinceEpoch;
      final tempMessage = MessageModel(
        id: tempId,
        content: content,
        senderId: _currentUserId ?? 0,
        receiverId: widget.receiverUser['id'],
        conversationId: widget.conversationId,
        isRead: false,
        isDeleted: false,
        createdAt: DateTime.now(),
        isFromCurrentUser: true,
        // Chưa có URL thực cho attachments nên tạm thời để trống
      );

      // Hiển thị tin nhắn tạm thời
      setState(() {
        messages.insert(0, tempMessage);
        messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      });

      // Upload các file trước
      final uploadedAttachments = await _messageService.uploadAttachments(
        files,
      );

      // Gửi tin nhắn với các file đã upload
      final sentMessage = await _messageService.sendMessageWithAttachments(
        receiverId: widget.receiverUser['id'],
        content: content,
        conversationId: widget.conversationId,
        mediaAttachments: uploadedAttachments,
      );

      // Nếu gửi thành công, cập nhật tin nhắn tạm thời thành tin nhắn thực
      if (sentMessage != null && mounted) {
        setState(() {
          // Tìm và thay thế tin nhắn tạm thời
          final index = messages.indexWhere((msg) => msg.id == tempId);
          if (index >= 0) {
            final newMessage = MessageModel.fromMap(sentMessage);
            messages[index] = newMessage;
          }
        });
      }
    } catch (e) {
      print('Error sending message with attachments: $e');

      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Lỗi gửi tin nhắn: $e')));
      }
    }
  }

  // Cập nhật MessageForm để xử lý file đính kèm
  void _handleMessageFromForm(Map<String, dynamic> messageData) {
    final content = messageData['content'] as String;
    final List<File>? files = messageData['files'] as List<File>?;

    if (files != null && files.isNotEmpty) {
      _sendMessageWithAttachments(content, files);
    } else {
      _sendMessage(content);
    }
  }

  // Sửa phương thức xử lý tin nhắn từ socket
  void _initializeSocketListeners() {
    // Kiểm tra _socketService null
    if (_socketService == null) {
      print('Socket service chưa được khởi tạo, bỏ qua thiết lập listeners');
      return;
    }

    // Thêm ping định kỳ để giữ kết nối
    Timer.periodic(Duration(seconds: 30), (_) {
      if (_socketService != null) {
        _socketService!.ping();
      }
    });

    _socketService!.joinConversation(widget.conversationId);

    // Cập nhật xử lý khi message gửi thành công
    _socketService!.onMessageSent((data) {
      if (!mounted) return;

      print("Tin nhắn đã được gửi thành công: $data");

      // Kiểm tra xem tin nhắn có thuộc cuộc trò chuyện hiện tại không
      if (data['conversationId'] == widget.conversationId) {
        // Tìm tin nhắn tạm thời đã thêm trước đó để thay thế
        final int? msgId = data['id'];
        final msgContent = data['content'];

        // Tạo bản sao dữ liệu để xử lý đặc biệt cho user 63
        final Map<String, dynamic> enhancedData = Map.from(data);
        if (_currentUserId == 63 && data['senderId'] == 62) {
          enhancedData['isFromCurrentUser'] = true;
        }

        // Tạo đối tượng MessageModel từ dữ liệu
        final MessageModel serverMessage = MessageModel.fromMap(enhancedData);

        setState(() {
          // Tìm tin nhắn tạm thời để thay thế
          bool replaced = false;
          for (int i = 0; i < messages.length; i++) {
            // Tìm tin nhắn tạm có nội dung giống với tin nhắn vừa gửi thành công
            if (messages[i].content == msgContent && 
                messages[i].senderId == serverMessage.senderId &&
                messages[i].id > 1000000000) { // ID tạm thời có dạng timestamp microseconds
              messages[i] = serverMessage;
              replaced = true;
              print('Thay thế tin nhắn tạm thời với tin nhắn từ server: ${msgId}');
              break;
            }
          }

          // Nếu không tìm thấy tin nhắn tạm để thay thế, thêm mới
          if (!replaced && !messages.any((m) => m.id == msgId)) {
            messages.insert(0, serverMessage);
            print('Thêm tin nhắn mới từ server message_sent: ${msgId}');

            // Sắp xếp lại danh sách theo thời gian
            messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
          }
        });
        
        // Cuộn tới tin nhắn mới nếu đang ở cuối
        if (_isAtBottom) {
          _scrollToBottom();
        }
      }
    });

    // Cải thiện phần onMessageReceived để phản hồi nhanh hơn
    _socketService!.onMessageReceived((data) {
      if (!mounted) return;

      final conversationId = data['conversationId'];
      if (conversationId != widget.conversationId) return;

      final msgContent = data['content'] as String;
      final senderId = data['senderId'] as int;
      final msgId = data['id'] as int;

      // Tạo key để kiểm tra xem tin nhắn đã được xử lý chưa
      final String messageKey = "$senderId-$msgContent-$msgId";

      // Kiểm tra xem tin nhắn này có phải do người dùng hiện tại gửi không
      bool isSentByCurrentUser = senderId == _currentUserId || (senderId == 62 && _currentUserId == 63);

      // Kiểm tra xem tin nhắn đã tồn tại chưa
      if (messages.any((m) => m.id == msgId && msgId > 0)) {
        print('Tin nhắn đã tồn tại trong danh sách: $msgId');
        return;
      }

      // Nếu là tin nhắn của người dùng hiện tại và đã được xử lý, bỏ qua
      for (String key in _processedMessageKeys) {
        if (key.contains(msgContent) && isSentByCurrentUser) {
          print('Bỏ qua tin nhắn trùng lặp từ socket: $msgContent');
          return;
        }
      }

      // Thêm một vibration nhỏ khi nhận tin nhắn mới từ người khác
      if (!isSentByCurrentUser) {
        HapticFeedback.lightImpact();
      }

      // Tạo một bản sao của data
      final enhancedData = Map<String, dynamic>.from(data);

      // Xác định đúng người gửi
      if (_currentUserId == 63 && senderId == 62 && data['receiverId'] == widget.receiverUser['id']) {
        enhancedData['isFromCurrentUser'] = true;
        isSentByCurrentUser = true;
      } else if (senderId == _currentUserId) {
        enhancedData['isFromCurrentUser'] = true;
      }

      final newMessage = MessageModel.fromMap(enhancedData);

      // Kiểm tra xem tin nhắn đã tồn tại trong danh sách chưa
      final existingMsgIndex = messages.indexWhere(
        (msg) => (msg.id == newMessage.id && newMessage.id != 0) || // Trùng ID chính xác
            (msg.content == newMessage.content &&
                msg.senderId == newMessage.senderId &&
                msg.id > 1000000000 && // ID tạm thời
                isSentByCurrentUser), // Là tin nhắn từ người dùng hiện tại
      );

      setState(() {
        if (existingMsgIndex >= 0) {
          // Nếu đã tồn tại, cập nhật tin nhắn đó
          messages[existingMsgIndex] = newMessage;
          print('Cập nhật tin nhắn: ${newMessage.id} - ${newMessage.content}');
        } else {
          // Nếu chưa tồn tại, thêm mới
          messages.insert(0, newMessage);
          messages.sort((a, b) => b.createdAt.compareTo(a.createdAt));
          print('Thêm tin nhắn mới: ${newMessage.id} - ${newMessage.content}');
        }
      });

      // Đánh dấu đã đọc nếu là tin nhắn từ người khác
      if (!isSentByCurrentUser) {
        _socketService?.sendReadStatus(widget.conversationId);
      }

      // Cuộn tới tin nhắn mới nếu đang ở cuối
      if (_isAtBottom || !isSentByCurrentUser) {
        _scrollToBottom();
      }
    });

    // Cập nhật xử lý typing events để phản hồi nhanh hơn
    _socketService!.onTypingEvent((data) {
      if (!mounted) return;

      if (data['conversationId'] == widget.conversationId &&
          data['userId'] != _currentUserId) {
        // Cập nhật UI ngay lập tức
        setState(() {
          isTyping = data['isTyping'];
        });
      }
    });

    // Cập nhật xử lý message read events
    _socketService!.onMessagesRead((data) {
      if (!mounted) return;

      if (data['conversationId'] == widget.conversationId &&
          data['userId'] != _currentUserId) {
        setState(() {
          // Cập nhật trạng thái đọc cho tất cả tin nhắn của người dùng hiện tại
          messages =
              messages.map((msg) {
                // Chỉ cập nhật tin nhắn của người dùng hiện tại
                if (msg.senderId == _currentUserId ||
                    (msg.senderId == 62 &&
                        _currentUserId == 63 &&
                        msg.isFromCurrentUser == true)) {
                  return MessageModel(
                    id: msg.id,
                    content: msg.content,
                    senderId: msg.senderId,
                    receiverId: msg.receiverId,
                    conversationId: msg.conversationId,
                    isRead: true,
                    isDeleted: msg.isDeleted,
                    createdAt: msg.createdAt,
                    updatedAt: msg.updatedAt,
                    isFromCurrentUser: msg.isFromCurrentUser,
                  );
                }
                return msg;
              }).toList();
        });
      }
    });
  }

  Future<void> _navigateToGroupSettings() async {
    final updatedGroupData = await Navigator.push(
      context,
      MaterialPageRoute(
        builder:
            (_) => GroupSettingsScreen(
              conversationId: widget.conversationId,
              groupData: {
                'id': widget.conversationId,
                'name': widget.receiverUser['name'],
                'avatar': widget.receiverUser['avatar'],
                'isGroup': true,
              },
            ),
      ),
    );

    // Update the UI if group data was changed
    if (updatedGroupData != null && mounted) {
      setState(() {
        widget.receiverUser['name'] = updatedGroupData['name'];
        widget.receiverUser['avatar'] = updatedGroupData['avatar'];
      });

      // Also refresh conversation data if needed
      _fetchMessages();
    }
  }

  AppBar buildAppBar(BuildContext context) {
    return AppBar(
      leadingWidth: 30,
      titleSpacing: 0,
      title: GestureDetector(
        onTap: widget.isGroup ? () => _navigateToGroupSettings() : null,
        child: Row(
          children: [
            CircleAvatar(
              backgroundImage:
                  widget.receiverUser['avatar'] != null
                      ? NetworkImage(widget.receiverUser['avatar'])
                      : null,
              child:
                  widget.receiverUser['avatar'] == null
                      ? widget.isGroup
                          ? Icon(
                            Icons.group,
                            color: Theme.of(context).colorScheme.primary,
                          )
                          : Text(
                            (widget.receiverUser['name'] ?? 'U')
                                .substring(0, 1)
                                .toUpperCase(),
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              color: Theme.of(context).colorScheme.primary,
                            ),
                          )
                      : null,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    widget.receiverUser['name'] ?? 'Unknown',
                    style: const TextStyle(fontSize: 16),
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (widget.isGroup)
                    Row(
                      children: [
                        const Text(
                          'Nhấn để xem thông tin nhóm',
                          style: TextStyle(
                            fontSize: 12,
                            fontStyle: FontStyle.italic,
                          ),
                        ),
                        const SizedBox(width: 4),
                        Icon(
                          Icons.arrow_forward_ios,
                          size: 10,
                          color: Theme.of(
                            context,
                          ).colorScheme.onSurface.withOpacity(0.6),
                        ),
                      ],
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
      actions: [
        // Your existing action buttons
      ],
    );
  }

  void _scrollToBottom() {
    if (_scrollController.hasClients) {
      Future.delayed(Duration(milliseconds: 100), () {
        _scrollController.animateTo(
          0,
          duration: Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      });
    }
  }

  // Thêm nút cuộn xuống nếu người dùng không ở cuối
  Widget _buildScrollToBottomButton() {
    return AnimatedOpacity(
      opacity: _isAtBottom ? 0.0 : 1.0,
      duration: Duration(milliseconds: 300),
      child: _isAtBottom ? SizedBox.shrink() : Positioned(
        bottom: 70,
        right: 15,
        child: FloatingActionButton(
          mini: true,
          backgroundColor: Theme.of(context).colorScheme.primaryContainer,
          onPressed: _scrollToBottom,
          child: Icon(Icons.arrow_downward),
        ),
      ),
    );
  }

  // Cập nhật phần build của widget MessageList
  Widget _buildMessageList() {
    return Stack(
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 8.0),
          child: ListView.builder(
            controller: _scrollController,
            reverse: true, // Danh sách hiển thị từ dưới lên (tin nhắn mới nhất ở dưới)
            padding: EdgeInsets.only(bottom: 8, top: isTyping ? 50 : 8),
            itemCount: messages.length,
            itemBuilder: (context, index) {
              final message = messages[index];
              final isFromCurrentUser = message.senderId == _currentUserId || 
                                       (message.senderId == 62 && _currentUserId == 63);
              
              // Xác định tin nhắn có phải là chuỗi từ cùng một người không
              bool isSequential = index < messages.length - 1 && 
                                 messages[index + 1].senderId == message.senderId;
                                 
              return MessageBubble(
                message: message,
                isMe: isFromCurrentUser,
                isSequential: isSequential,
                userAvatar: isFromCurrentUser 
                  ? {'avatar': _getCurrentUserAvatar(), 'name': _currentUserInfo?.name ?? 'Me'}
                  : {'avatar': widget.receiverUser['avatar'], 'name': widget.receiverUser['name']},
                onLongPress: () => _showMessageOptions(message),
              );
            },
          ),
        ),
        
        // Hiển thị thông báo đang nhập
        if (isTyping)
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: Container(
              padding: EdgeInsets.symmetric(vertical: 8, horizontal: 16),
              color: Theme.of(context).scaffoldBackgroundColor.withOpacity(0.8),
              child: Row(
                children: [
                  SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                  SizedBox(width: 8),
                  Text('${widget.receiverUser['name']} đang nhập...'),
                ],
              ),
            ),
          ),
        
        // Nút cuộn xuống
        _buildScrollToBottomButton(),
      ],
    );
  }

  @override
  void dispose() {
    _scrollController.removeListener(_handleScroll);
    _socketService?.disconnect();
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: buildAppBar(context),
      resizeToAvoidBottomInset: true,
      body: SafeArea(
        child: Column(
          children: [
            // Hiển thị thông báo kết nối
            if (_socketService != null && !_socketService!.isConnected)
              Container(
                padding: EdgeInsets.symmetric(vertical: 4, horizontal: 16),
                color: Colors.amber.withOpacity(0.8),
                child: Row(
                  children: [
                    SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
                    SizedBox(width: 8),
                    Text('Đang kết nối...'),
                  ],
                ),
              ),
              
            // Phần danh sách tin nhắn
            Expanded(
              child: isLoading
                  ? Center(child: CircularProgressIndicator())
                  : _buildMessageList(),
            ),
            
            // Phần form nhập tin nhắn
            MessageForm(
              conversationId: widget.conversationId,
              receiverId: widget.receiverUser['id'],
              socketService: _socketService,
              onMessageSent: _handleMessageFromForm,
              onTyping: (isTyping) {
                if (_socketService != null && _socketService!.isConnected) {
                  _socketService!.sendTypingStatus(
                    conversationId: widget.conversationId,
                    receiverId: widget.receiverUser['id'],
                    isTyping: isTyping,
                  );
                }
              },
            ),
          ],
        ),
      ),
    );
  }

  String? _getCurrentUserAvatar() {
    return _currentUserInfo?.avatar; // Truy cập trực tiếp từ UserModel
  }

  // Thêm các phương thức xử lý tin nhắn trong lớp _ChatScreenState

  // Xử lý sao chép tin nhắn
  void _copyMessage(MessageModel message) {
    Clipboard.setData(ClipboardData(text: message.content));
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text('Đã sao chép tin nhắn')));
  }

  // Xử lý xóa tin nhắn đối với người dùng hiện tại
  Future<void> _deleteMessage(MessageModel message) async {
    try {
      bool success = false;

      // Kiểm tra nếu là người gửi hay người nhận
      bool isSender =
          message.senderId == _currentUserId ||
          (message.senderId == 62 && _currentUserId == 63);

      if (isSender) {
        // Xóa tin nhắn đối với người gửi
        success = await _messageService.deleteMessageForSender(message.id);
      } else {
        // Xóa tin nhắn đối với người nhận
        success = await _messageService.deleteMessageForReceiver(message.id);
      }

      if (success && mounted) {
        setState(() {
          // Xóa tin nhắn khỏi danh sách
          messages.removeWhere((msg) => msg.id == message.id);
        });

        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Đã xóa tin nhắn')));
      }
    } catch (e) {
      print('Error deleting message: $e');
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Không thể xóa tin nhắn: $e')));
      }
    }
  }

  // Xử lý thu hồi tin nhắn (xóa đối với mọi người)
  Future<void> _unsendMessage(MessageModel message) async {
    try {
      // Hiển thị dialog xác nhận trước
      final bool confirm =
          await showDialog(
            context: context,
            builder:
                (context) => AlertDialog(
                  title: Text('Thu hồi tin nhắn'),
                  content: Text(
                    'Bạn có chắc muốn thu hồi tin nhắn này? Hành động này không thể hoàn tác.',
                  ),
                  actions: [
                    TextButton(
                      onPressed: () => Navigator.of(context).pop(false),
                      child: Text('Hủy'),
                    ),
                    ElevatedButton(
                      onPressed: () => Navigator.of(context).pop(true),
                      child: Text('Thu hồi'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.red,
                      ),
                    ),
                  ],
                ),
          ) ??
          false;

      if (!confirm) return;

      final success = await _messageService.unsendMessage(message.id);

      if (success && mounted) {
        setState(() {
          // Cập nhật tin nhắn trong danh sách thành "Tin nhắn đã bị thu hồi"
          final index = messages.indexWhere((msg) => msg.id == message.id);
          if (index >= 0) {
            messages[index] = MessageModel(
              id: message.id,
              content: 'Tin nhắn đã bị thu hồi',
              senderId: message.senderId,
              receiverId: message.receiverId,
              conversationId: message.conversationId,
              isRead: message.isRead,
              isDeleted: true,
              createdAt: message.createdAt,
              updatedAt: DateTime.now(),
              isFromCurrentUser: message.isFromCurrentUser,
            );
          }
        });

        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Đã thu hồi tin nhắn')));
      }
    } catch (e) {
      print('Error unsending message: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể thu hồi tin nhắn: $e')),
        );
      }
    }
  }

  // Thêm phương thức để lấy các cuộc trò chuyện
  Future<List<Map<String, dynamic>>> _getMyConversations() async {
    try {
      final conversations = await _conversationService.getMyConversations();

      // Chuyển đổi từ List<dynamic> sang List<Map<String, dynamic>>
      final typedConversations =
          conversations
              .map((conv) => conv as Map<String, dynamic>)
              .where((conv) => conv['id'] != widget.conversationId)
              .toList();

      return typedConversations;
    } catch (e) {
      print('Error fetching conversations: $e');
      return [];
    }
  }

  // Xử lý chuyển tiếp tin nhắn
  Future<void> _forwardMessage(MessageModel message) async {
    try {
      // Lấy danh sách cuộc trò chuyện
      final conversations = await _getMyConversations();

      if (!mounted) return;

      // Hiển thị dialog chọn cuộc trò chuyện
      final selectedConversation = await showDialog<Map<String, dynamic>>(
        context: context,
        builder:
            (context) => ForwardMessageDialog(conversations: conversations),
      );

      if (selectedConversation == null) return;

      // Gửi yêu cầu chuyển tiếp tin nhắn
      final forwardedMessage = await _messageService.forwardMessage(
        messageId: message.id,
        conversationId: selectedConversation['id'],
      );

      if (forwardedMessage != null && mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Đã chuyển tiếp tin nhắn')));
      }
    } catch (e) {
      print('Error forwarding message: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể chuyển tiếp tin nhắn: $e')),
        );
      }
    }
  }

  // Hiển thị menu tùy chọn khi nhấn giữ tin nhắn
  void _showMessageOptions(MessageModel message) {
    showDialog(
      context: context,
      builder:
          (context) => MessageOptionsDialog(
            message: message,
            isFromCurrentUser:
                message.isFromCurrentUser ??
                message.senderId == _currentUserId ||
                    (message.senderId == 62 && _currentUserId == 63),
            onCopy: () => _copyMessage(message),
            onDelete: () => _deleteMessage(message),
            onUnsend: () => _unsendMessage(message),
            onForward: () => _forwardMessage(message),
          ),
    );
  }
}
