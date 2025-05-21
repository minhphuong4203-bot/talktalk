import 'package:flutter/material.dart';
import 'package:talktalk_app/models/message.model.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/services/socket.service.dart';
import 'package:talktalk_app/services/message.service.dart';
import 'package:emoji_picker_flutter/emoji_picker_flutter.dart';
import 'dart:async';
import 'dart:io';
import 'package:file_picker/file_picker.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as path;

class MessageForm extends StatefulWidget {
  final int conversationId;
  final int receiverId;
  final SocketService? socketService;
  final Function(Map<String, dynamic>) onMessageSent;
  final Function(bool) onTyping;

  const MessageForm({
    Key? key,
    required this.conversationId,
    required this.receiverId,
    this.socketService,
    required this.onMessageSent,
    required this.onTyping,
  }) : super(key: key);

  @override
  _MessageFormState createState() => _MessageFormState();
}

class _MessageFormState extends State<MessageForm> {
  final TextEditingController _controller = TextEditingController();
  bool _isComposing = false;
  Timer? _typingTimer;

  final MessageService _messageService = MessageService();
  final SocketService _socketService = SocketService();
  final AuthService _authService = AuthService();
  bool _isSending = false;

  bool _showEmojiPicker = false;
  final FocusNode _focusNode = FocusNode();
  final List<String> commonEmojis = [
    '😀',
    '😁',
    '😂',
    '🤣',
    '😃',
    '😄',
    '😅',
    '😆',
    '😉',
    '😊',
    '😋',
    '😎',
    '😍',
    '😘',
    '😗',
    '😙',
    '😚',
    '☺',
    '🙂',
    '🤗',
    '🤩',
    '🤔',
    '🤨',
    '😐',
    '😑',
    '😶',
    '🙄',
    '😏',
    '😣',
    '😥',
    '😮',
    '🤐',
    '😀',
    '😃',
    '😄',
    '😁',
    '😆',
    '😅',
    '😂',
    '🤣',
    '😊',
    '😇',
    '🙂',
    '🙃',
    '😍',
    '😘',
    '😋',
    '😜',
    '😎',
    '😴',
    '🥺',
    '😢',
    '😭',
    '😤',
    '😠',
    '😡',
    '👍',
    '👎',
    '👏',
    '🙌',
    '🤝',
    '👊',
    '✌️',
    '🤞',
    '❤️',
    '🧡',
    '💛',
    '💚',
    '💙',
    '💜',
    '🖤',
    '💔',
    '🐶',
    '🐱',
    '🐭',
    '🐹',
    '🐰',
    '🦊',
    '🐻',
    '🐼',
    '🍎',
    '🍐',
    '🍊',
    '🍋',
    '🍌',
    '🍉',
    '🍇',
    '🍓',
  ];

  bool _isTyping = false;

  final ImagePicker _imagePicker = ImagePicker();
  List<File> _selectedFiles = [];
  bool _isAttachmentOptionsVisible = false;

  @override
  void initState() {
    super.initState();

    _focusNode.addListener(() {
      if (_focusNode.hasFocus) {
        setState(() {
          _showEmojiPicker = false;
        });
      }
    });
    _controller.addListener(_handleTextChange);
  }

  void _handleTextChange() {
    final bool isNowComposing = _controller.text.isNotEmpty;

    if (isNowComposing != _isComposing) {
      setState(() {
        _isComposing = isNowComposing;
      });

      widget.onTyping(_isComposing);

      _typingTimer?.cancel();

      if (_isComposing) {
        _typingTimer = Timer(const Duration(seconds: 5), () {
          if (_isComposing) {
            widget.onTyping(false);
          }
        });
      }
    }
  }

  @override
  void dispose() {
    _controller.removeListener(_handleTextChange);
    _controller.dispose();
    _typingTimer?.cancel();
    _focusNode.dispose();
    super.dispose();
  }

  void _toggleEmojiPicker() {
    setState(() {
      _showEmojiPicker = !_showEmojiPicker;
      if (_showEmojiPicker) {
        _focusNode.unfocus();
      } else {
        _focusNode.requestFocus();
      }
    });
  }

  Future<void> _pickImage() async {
    try {
      final List<XFile> images = await _imagePicker.pickMultiImage();
      if (images.isNotEmpty) {
        setState(() {
          _selectedFiles.addAll(
            images.map((xFile) => File(xFile.path)).toList(),
          );
          _isAttachmentOptionsVisible = false;
        });
      }
    } catch (e) {
      print('Error picking images: $e');
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể chọn ảnh: $e')));
    }
  }

  Future<void> _takePhoto() async {
    try {
      final XFile? photo = await _imagePicker.pickImage(
        source: ImageSource.camera,
      );
      if (photo != null) {
        setState(() {
          _selectedFiles.add(File(photo.path));
          _isAttachmentOptionsVisible = false;
        });
      }
    } catch (e) {
      print('Error taking photo: $e');
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể chụp ảnh: $e')));
    }
  }

  Future<void> _pickVideo() async {
    try {
      final XFile? video = await _imagePicker.pickVideo(
        source: ImageSource.gallery,
      );
      if (video != null) {
        setState(() {
          _selectedFiles.add(File(video.path));
          _isAttachmentOptionsVisible = false;
        });
      }
    } catch (e) {
      print('Error picking video: $e');
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể chọn video: $e')));
    }
  }

  Future<void> _captureVideo() async {
    try {
      final XFile? video = await _imagePicker.pickVideo(
        source: ImageSource.camera,
      );
      if (video != null) {
        setState(() {
          _selectedFiles.add(File(video.path));
          _isAttachmentOptionsVisible = false;
        });
      }
    } catch (e) {
      print('Error capturing video: $e');
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể quay video: $e')));
    }
  }

  Future<void> _pickFile() async {
    try {
      FilePickerResult? result = await FilePicker.platform.pickFiles(
        allowMultiple: true,
        type: FileType.any,
      );

      if (result != null) {
        setState(() {
          _selectedFiles.addAll(
            result.paths.whereType<String>().map((path) => File(path)).toList(),
          );
          _isAttachmentOptionsVisible = false;
        });
      }
    } catch (e) {
      print('Error picking file: $e');
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(SnackBar(content: Text('Không thể chọn file: $e')));
    }
  }

  void _removeFile(int index) {
    setState(() {
      _selectedFiles.removeAt(index);
    });
  }

  void _toggleAttachmentOptions() {
    setState(() {
      _isAttachmentOptionsVisible = !_isAttachmentOptionsVisible;
    });
  }

  void _sendMessage() {
    final content = _controller.text.trim();
    if (content.isEmpty && _selectedFiles.isEmpty) return;

    widget.onTyping(false);

    widget.onMessageSent({
      'content': content,
      'files':
          _selectedFiles.isNotEmpty ? List<File>.from(_selectedFiles) : null,
    });

    _controller.clear();
    setState(() {
      _selectedFiles = [];
    });
  }

  Future<void> _sendViaRestAPI(String content, int senderId) async {
    try {
      final result = await _messageService.sendMessage(
        content: content,
        receiverId: widget.receiverId,
        conversationId: widget.conversationId,
        senderId: senderId,
      );

      if (result != null && mounted) {
        if (result['senderId'] != senderId ||
            result['receiverId'] != widget.receiverId) {
          print('WARNING: API returned inconsistent sender/receiver IDs!');
          print(
            'Expected: senderId=$senderId, receiverId=${widget.receiverId}',
          );
          print(
            'Got: senderId=${result['senderId']}, receiverId=${result['receiverId']}',
          );
        } else {
          widget.onMessageSent(result);
        }
      }
    } catch (e) {
      print('Error sending message via API: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Không thể gửi tin nhắn qua API: $e')),
        );
      }
    }
  }

  void _handleTyping(String text) {
    if (text.isNotEmpty && !_isTyping) {
      _sendTypingStatus(true);
    } else if (text.isEmpty && _isTyping) {
      _sendTypingStatus(false);
    }

    _typingTimer?.cancel();
    _typingTimer = Timer(Duration(seconds: 2), () {
      if (_isTyping) {
        _sendTypingStatus(false);
      }
    });
  }

  void _sendTypingStatus(bool isTyping) {
    _isTyping = isTyping;
    widget.socketService?.sendTypingStatus(
      conversationId: widget.conversationId,
      receiverId: widget.receiverId,
      isTyping: isTyping,
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (_selectedFiles.isNotEmpty)
          Container(
            height: 100,
            padding: EdgeInsets.symmetric(vertical: 8, horizontal: 4),
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              itemCount: _selectedFiles.length,
              itemBuilder: (context, index) {
                final file = _selectedFiles[index];
                final extension = path.extension(file.path).toLowerCase();
                final isImage = [
                  '.jpg',
                  '.jpeg',
                  '.png',
                  '.gif',
                  '.webp',
                ].contains(extension);
                final isVideo = [
                  '.mp4',
                  '.mov',
                  '.avi',
                  '.webm',
                ].contains(extension);

                return Stack(
                  children: [
                    Container(
                      width: 80,
                      height: 80,
                      margin: EdgeInsets.symmetric(horizontal: 4),
                      decoration: BoxDecoration(
                        border: Border.all(color: Colors.grey.shade300),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child:
                          isImage
                              ? Image.file(file, fit: BoxFit.cover)
                              : isVideo
                              ? Stack(
                                alignment: Alignment.center,
                                children: [
                                  Container(color: Colors.black54),
                                  Icon(
                                    Icons.play_circle_outline,
                                    color: Colors.white,
                                    size: 40,
                                  ),
                                ],
                              )
                              : Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(Icons.insert_drive_file),
                                  SizedBox(height: 4),
                                  Text(
                                    path.basename(file.path),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(fontSize: 10),
                                  ),
                                ],
                              ),
                    ),
                    Positioned(
                      right: 4,
                      top: 0,
                      child: InkWell(
                        onTap: () => _removeFile(index),
                        child: Container(
                          padding: EdgeInsets.all(2),
                          decoration: BoxDecoration(
                            color: Colors.red,
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            Icons.close,
                            size: 16,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
        if (_isAttachmentOptionsVisible)
          Container(
            padding: EdgeInsets.all(16),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    _buildAttachmentOption(
                      icon: Icons.photo,
                      label: 'Thư viện',
                      onTap: _pickImage,
                      color: Colors.indigo,
                    ),
                    _buildAttachmentOption(
                      icon: Icons.camera_alt,
                      label: 'Camera',
                      onTap: _takePhoto,
                      color: Colors.pink,
                    ),
                    _buildAttachmentOption(
                      icon: Icons.video_library,
                      label: 'Video',
                      onTap: _pickVideo,
                      color: Colors.orange,
                    ),
                    _buildAttachmentOption(
                      icon: Icons.insert_drive_file,
                      label: 'File',
                      onTap: _pickFile,
                      color: Colors.blue,
                    ),
                  ],
                ),
              ],
            ),
          ),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 8.0),
          decoration: BoxDecoration(
            color: Theme.of(context).cardColor,
            boxShadow: [
              BoxShadow(
                offset: const Offset(0, -1),
                blurRadius: 2,
                color: Colors.black.withOpacity(0.1),
              ),
            ],
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Material(
                color: Colors.transparent,
                child: IconButton(
                  icon: Icon(
                    _showEmojiPicker
                        ? Icons.keyboard
                        : Icons.emoji_emotions_outlined,
                  ),
                  onPressed: () {
                    showModalBottomSheet(
                      context: context,
                      builder: (BuildContext context) {
                        return Container(
                          height: 300,
                          child: EmojiPicker(
                            onEmojiSelected: (category, emoji) {
                              _controller.text = _controller.text + emoji.emoji;
                              _controller
                                  .selection = TextSelection.fromPosition(
                                TextPosition(offset: _controller.text.length),
                              );
                            },
                            config: Config(
                              columns: 7,
                              emojiSizeMax: 32.0,
                              verticalSpacing: 0,
                              horizontalSpacing: 0,
                              initCategory: Category.RECENT,
                              bgColor:
                                  Theme.of(context).scaffoldBackgroundColor,
                              indicatorColor:
                                  Theme.of(context).colorScheme.primary,
                              iconColor: Colors.grey,
                              iconColorSelected:
                                  Theme.of(context).colorScheme.primary,
                              backspaceColor:
                                  Theme.of(context).colorScheme.primary,
                              recentsLimit: 28,
                              noRecents: Text(
                                'Không có emoji nào gần đây',
                                style: TextStyle(
                                  fontSize: 14,
                                  color: Colors.black26,
                                ),
                                textAlign: TextAlign.center,
                              ),
                            ),
                          ),
                        );
                      },
                    );
                  },
                  splashRadius: 20,
                  constraints: BoxConstraints(),
                  padding: EdgeInsets.all(8),
                ),
              ),
              Material(
                color: Colors.transparent,
                child: IconButton(
                  icon: Icon(Icons.attach_file),
                  onPressed: _toggleAttachmentOptions,
                  splashRadius: 20,
                  constraints: BoxConstraints(),
                  padding: EdgeInsets.all(8),
                ),
              ),
              Expanded(
                child: Container(
                  margin: EdgeInsets.symmetric(horizontal: 4),
                  decoration: BoxDecoration(
                    color: Theme.of(
                      context,
                    ).colorScheme.surfaceVariant.withOpacity(0.5),
                    borderRadius: BorderRadius.circular(24),
                  ),
                  child: TextField(
                    controller: _controller,
                    focusNode: _focusNode,
                    textCapitalization: TextCapitalization.sentences,
                    maxLines: null,
                    decoration: InputDecoration(
                      hintText:
                          _selectedFiles.isNotEmpty
                              ? 'Thêm lời nhắn...'
                              : 'Nhập tin nhắn...',
                      border: InputBorder.none,
                      contentPadding: EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 10,
                      ),
                    ),
                    onChanged: _handleTyping,
                  ),
                ),
              ),
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap:
                      (_controller.text.trim().isNotEmpty ||
                              _selectedFiles.isNotEmpty)
                          ? _sendMessage
                          : null,
                  borderRadius: BorderRadius.circular(24),
                  child: Container(
                    padding: EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color:
                          (_controller.text.trim().isEmpty &&
                                  _selectedFiles.isEmpty)
                              ? Theme.of(
                                context,
                              ).colorScheme.primary.withOpacity(0.5)
                              : Theme.of(context).colorScheme.primary,
                      shape: BoxShape.circle,
                    ),
                    child: Icon(Icons.send, color: Colors.white, size: 20),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildAttachmentOption({
    required IconData icon,
    required String label,
    required VoidCallback onTap,
    required Color color,
  }) {
    return InkWell(
      onTap: onTap,
      child: Column(
        children: [
          Container(
            width: 50,
            height: 50,
            decoration: BoxDecoration(
              color: color.withOpacity(0.2),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, color: color),
          ),
          SizedBox(height: 4),
          Text(label, style: TextStyle(fontSize: 12)),
        ],
      ),
    );
  }
}
