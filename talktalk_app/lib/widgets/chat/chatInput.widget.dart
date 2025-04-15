// widgets/chat/chat_input_bar.dart
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class ChatInputBar extends StatefulWidget {
  final Function(String) onSendMessage;
  final bool isSending;

  const ChatInputBar({
    Key? key,
    required this.onSendMessage,
    this.isSending = false,
  }) : super(key: key);

  @override
  State<ChatInputBar> createState() => _ChatInputBarState();
}

class _ChatInputBarState extends State<ChatInputBar> {
  final TextEditingController _messageController = TextEditingController();
  final FocusNode _focusNode = FocusNode();
  bool _isComposing = false;
  bool _isRecording = false;
  bool _showAttachments = false;

  @override
  void initState() {
    super.initState();
    _messageController.addListener(_handleTextChange);
  }

  void _handleTextChange() {
    setState(() {
      _isComposing = _messageController.text.isNotEmpty;
    });
  }

  void _handleSend() {
    if (_isComposing && !widget.isSending) {
      widget.onSendMessage(_messageController.text);
      _messageController.clear();
      setState(() {
        _isComposing = false;
      });
    }
  }

  void _toggleAttachments() {
    setState(() {
      _showAttachments = !_showAttachments;
    });
    if (_showAttachments) {
      FocusScope.of(context).unfocus();
    }
  }

  @override
  void dispose() {
    _messageController.removeListener(_handleTextChange);
    _messageController.dispose();
    _focusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        if (_showAttachments) _buildAttachmentsPanel(),
        Container(
          decoration: BoxDecoration(
            color: Theme.of(context).colorScheme.surface,
            boxShadow: [
              BoxShadow(
                offset: const Offset(0, -1),
                blurRadius: 3,
                color: Colors.black.withOpacity(0.1),
              ),
            ],
          ),
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
          child: SafeArea(
            child: Row(
              children: [
                IconButton(
                  icon: AnimatedCrossFade(
                    firstChild: const Icon(Icons.add_circle_outline_rounded),
                    secondChild: Icon(
                      Icons.close_rounded,
                      color: Theme.of(context).colorScheme.primary,
                    ),
                    crossFadeState:
                        _showAttachments
                            ? CrossFadeState.showSecond
                            : CrossFadeState.showFirst,
                    duration: const Duration(milliseconds: 200),
                  ),
                  onPressed: _toggleAttachments,
                ),
                Expanded(
                  child: Container(
                    decoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.surfaceVariant,
                      borderRadius: BorderRadius.circular(24),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _messageController,
                            focusNode: _focusNode,
                            keyboardType: TextInputType.multiline,
                            maxLines: 5,
                            minLines: 1,
                            textCapitalization: TextCapitalization.sentences,
                            decoration: InputDecoration(
                              hintText: 'Nhập tin nhắn...',
                              hintStyle: TextStyle(
                                color: Theme.of(
                                  context,
                                ).colorScheme.onSurfaceVariant.withOpacity(0.6),
                              ),
                              border: InputBorder.none,
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 16,
                                vertical: 10,
                              ),
                            ),
                            onChanged: (text) {
                              // Typing indicator logic could go here
                            },
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.emoji_emotions_outlined),
                          onPressed: () {
                            // Show emoji picker
                          },
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                _buildSendButton(),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildSendButton() {
    if (_isComposing) {
      return GestureDetector(
        onLongPress: () {
          HapticFeedback.mediumImpact();
          // Show send options (schedule, etc)
        },
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          width: 45,
          height: 45,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: Theme.of(context).colorScheme.primary,
          ),
          child: IconButton(
            icon:
                widget.isSending
                    ? const SizedBox(
                      width: 24,
                      height: 24,
                      child: CircularProgressIndicator(
                        color: Colors.white,
                        strokeWidth: 2,
                      ),
                    )
                    : const Icon(Icons.send_rounded, color: Colors.white),
            onPressed: _handleSend,
          ),
        ),
      );
    } else {
      return GestureDetector(
        onLongPress: () {
          setState(() {
            _isRecording = true;
          });
          HapticFeedback.mediumImpact();
          // Start recording
        },
        onLongPressEnd: (_) {
          setState(() {
            _isRecording = false;
          });
          // Stop recording and send voice message
        },
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          width: 45,
          height: 45,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color:
                _isRecording
                    ? Colors.red
                    : Theme.of(context).colorScheme.primary,
          ),
          child: Icon(
            _isRecording ? Icons.mic : Icons.mic_none_rounded,
            color: Colors.white,
          ),
        ),
      );
    }
  }

  Widget _buildAttachmentsPanel() {
    return Container(
      height: 120,
      padding: const EdgeInsets.symmetric(vertical: 16),
      color: Theme.of(context).colorScheme.surface,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        children: [
          _buildAttachmentOption(
            icon: Icons.photo_library_rounded,
            color: Colors.purple,
            label: 'Thư viện',
            onTap: () {
              // Select photos
            },
          ),
          _buildAttachmentOption(
            icon: Icons.camera_alt_rounded,
            color: Colors.blue,
            label: 'Camera',
            onTap: () {
              // Open camera
            },
          ),
          _buildAttachmentOption(
            icon: Icons.insert_drive_file_rounded,
            color: Colors.orange,
            label: 'File',
            onTap: () {
              // Select file
            },
          ),
          _buildAttachmentOption(
            icon: Icons.location_on_rounded,
            color: Colors.green,
            label: 'Vị trí',
            onTap: () {
              // Share location
            },
          ),
          _buildAttachmentOption(
            icon: Icons.location_on_rounded,
            color: Colors.green,
            label: 'Vị trí',
            onTap: () {
              // Share location
            },
          ),
          _buildAttachmentOption(
            icon: Icons.contacts_rounded,
            color: Colors.teal,
            label: 'Liên hệ',
            onTap: () {
              // Share contact
            },
          ),
          _buildAttachmentOption(
            icon: Icons.poll_rounded,
            color: Colors.deepPurple,
            label: 'Khảo sát',
            onTap: () {
              // Create poll
            },
          ),
          _buildAttachmentOption(
            icon: Icons.gif_box_rounded,
            color: Colors.pink,
            label: 'GIF',
            onTap: () {
              // Select GIF
            },
          ),
        ],
      ),
    );
  }

  Widget _buildAttachmentOption({
    required IconData icon,
    required Color color,
    required String label,
    required VoidCallback onTap,
  }) {
    return Padding(
      padding: const EdgeInsets.only(right: 16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 60,
              height: 60,
              decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: color.withOpacity(0.3), width: 1),
              ),
              child: Icon(icon, color: color, size: 28),
            ),
            const SizedBox(height: 8),
            Text(
              label,
              style: TextStyle(
                fontSize: 12,
                color: Theme.of(context).colorScheme.onSurface,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
