import 'package:flutter/material.dart';
import 'package:talktalk_app/services/user.service.dart';
import 'package:talktalk_app/utils/snackbar.util.dart';
import 'package:flutter/services.dart';

class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({super.key});

  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _currentPasswordController = TextEditingController();
  final _newPasswordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  bool _isSubmitting = false;
  bool _obscureCurrentPassword = true;
  bool _obscureNewPassword = true;
  bool _obscureConfirmPassword = true;
  
  // Password strength states
  double _passwordStrength = 0.0;
  String _passwordStrengthText = 'Yếu';
  Color _passwordStrengthColor = Colors.red;

  @override
  void dispose() {
    _currentPasswordController.dispose();
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  // Calculate password strength
  void _calculatePasswordStrength(String password) {
    if (password.isEmpty) {
      setState(() {
        _passwordStrength = 0.0;
        _passwordStrengthText = 'Yếu';
        _passwordStrengthColor = Colors.red;
      });
      return;
    }

    double strength = 0;
    
    // Basic checks
    if (password.length >= 8) strength += 0.2;
    if (password.length >= 12) strength += 0.1;
    
    // Contains numbers
    if (password.contains(RegExp(r'[0-9]'))) strength += 0.2;
    
    // Contains lowercase
    if (password.contains(RegExp(r'[a-z]'))) strength += 0.15;
    
    // Contains uppercase
    if (password.contains(RegExp(r'[A-Z]'))) strength += 0.15;
    
    // Contains special characters
    if (password.contains(RegExp(r'[!@#$%^&*(),.?":{}|<>]'))) strength += 0.2;
    
    // Update state
    setState(() {
      _passwordStrength = strength;
      
      if (strength < 0.3) {
        _passwordStrengthText = 'Yếu';
        _passwordStrengthColor = Colors.red;
      } else if (strength < 0.6) {
        _passwordStrengthText = 'Trung bình';
        _passwordStrengthColor = Colors.orange;
      } else if (strength < 0.8) {
        _passwordStrengthText = 'Khá';
        _passwordStrengthColor = Colors.amber;
      } else {
        _passwordStrengthText = 'Mạnh';
        _passwordStrengthColor = Colors.green;
      }
    });
  }

  Future<void> _handleChangePassword() async {
    if (!_formKey.currentState!.validate()) return;

    // Add haptic feedback
    HapticFeedback.mediumImpact();
    
    setState(() => _isSubmitting = true);
    try {
      await UserService().changePassword(
        currentPassword: _currentPasswordController.text,
        newPassword: _newPasswordController.text,
      );
      if (mounted) {
        showSnackBar(context, 'Đổi mật khẩu thành công');
        Navigator.pop(context);
      }
    } catch (e) {
      showSnackBar(
        context,
        e.toString().replaceFirst('Exception: ', ''),
        isError: true,
      );
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDarkMode = theme.brightness == Brightness.dark;
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Đổi mật khẩu'),
        centerTitle: true,
        elevation: 0,
        scrolledUnderElevation: 0,
        backgroundColor: Colors.transparent,
      ),
      body: SafeArea(
        child: GestureDetector(
          onTap: () => FocusScope.of(context).unfocus(),
          child: CustomScrollView(
            slivers: [
              SliverFillRemaining(
                hasScrollBody: false,
                child: Padding(
                  padding: const EdgeInsets.all(24.0),
                  child: Form(
                    key: _formKey,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // Security icon
                        Center(
                          child: Container(
                            width: 80,
                            height: 80,
                            margin: const EdgeInsets.only(bottom: 24),
                            decoration: BoxDecoration(
                              color: theme.colorScheme.primaryContainer,
                              shape: BoxShape.circle,
                            ),
                            child: Icon(
                              Icons.lock_reset_rounded,
                              size: 40,
                              color: theme.colorScheme.onPrimaryContainer,
                            ),
                          ),
                        ),
                        
                        // Instructions text
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: isDarkMode 
                                ? Colors.blueGrey.shade800.withOpacity(0.3)
                                : Colors.blueGrey.shade50,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: isDarkMode 
                                  ? Colors.blueGrey.shade700
                                  : Colors.blueGrey.shade100,
                              width: 1,
                            ),
                          ),
                          child: Text(
                            'Để bảo mật tài khoản, hãy sử dụng mật khẩu mạnh kết hợp chữ cái, số và ký tự đặc biệt.',
                            style: theme.textTheme.bodyMedium!.copyWith(
                              color: isDarkMode 
                                  ? Colors.blueGrey.shade200
                                  : Colors.blueGrey.shade700,
                            ),
                          ),
                        ),
                        
                        const SizedBox(height: 32),
                        
                        // Current password field
                        _buildPasswordField(
                          controller: _currentPasswordController,
                          label: 'Mật khẩu hiện tại',
                          hint: 'Nhập mật khẩu hiện tại của bạn',
                          obscureText: _obscureCurrentPassword,
                          toggleObscure: () {
                            setState(() => _obscureCurrentPassword = !_obscureCurrentPassword);
                          },
                          validator: (value) =>
                              value == null || value.isEmpty
                                  ? 'Vui lòng nhập mật khẩu hiện tại'
                                  : null,
                          theme: theme,
                        ),
                        
                        const SizedBox(height: 24),
                        
                        // New password field
                        _buildPasswordField(
                          controller: _newPasswordController,
                          label: 'Mật khẩu mới',
                          hint: 'Tạo mật khẩu mới',
                          obscureText: _obscureNewPassword,
                          toggleObscure: () {
                            setState(() => _obscureNewPassword = !_obscureNewPassword);
                          },
                          onChanged: _calculatePasswordStrength,
                          validator: (value) {
                            if (value == null || value.isEmpty) {
                              return 'Vui lòng nhập mật khẩu mới';
                            }
                            if (value.length < 6) {
                              return 'Mật khẩu phải từ 6 ký tự trở lên';
                            }
                            if (value == _currentPasswordController.text) {
                              return 'Mật khẩu mới không được trùng mật khẩu cũ';
                            }
                            return null;
                          },
                          theme: theme,
                        ),
                        
                        // Password strength indicator
                        if (_newPasswordController.text.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 8, left: 4, right: 4),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Text(
                                      'Độ mạnh mật khẩu:',
                                      style: theme.textTheme.bodySmall,
                                    ),
                                    Text(
                                      _passwordStrengthText,
                                      style: theme.textTheme.bodySmall!.copyWith(
                                        color: _passwordStrengthColor,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(4),
                                  child: LinearProgressIndicator(
                                    value: _passwordStrength,
                                    backgroundColor: theme.colorScheme.surfaceVariant,
                                    color: _passwordStrengthColor,
                                    minHeight: 6,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        
                        const SizedBox(height: 24),
                        
                        // Confirm password field
                        _buildPasswordField(
                          controller: _confirmPasswordController,
                          label: 'Xác nhận mật khẩu mới',
                          hint: 'Nhập lại mật khẩu mới',
                          obscureText: _obscureConfirmPassword,
                          toggleObscure: () {
                            setState(() => _obscureConfirmPassword = !_obscureConfirmPassword);
                          },
                          validator: (value) {
                            if (value == null || value.isEmpty) {
                              return 'Vui lòng xác nhận mật khẩu mới';
                            }
                            if (value != _newPasswordController.text) {
                              return 'Mật khẩu không khớp';
                            }
                            return null;
                          },
                          theme: theme,
                        ),
                        
                        const Spacer(),
                        
                        // Confirm button
                        SizedBox(
                          width: double.infinity,
                          height: 54,
                          child: ElevatedButton(
                            onPressed: _isSubmitting ? null : _handleChangePassword,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: theme.colorScheme.primary,
                              foregroundColor: theme.colorScheme.onPrimary,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16),
                              ),
                              elevation: 0,
                            ),
                            child: _isSubmitting
                                ? SizedBox(
                                    width: 24,
                                    height: 24,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2.5,
                                      color: theme.colorScheme.onPrimary,
                                    ),
                                  )
                                : const Text(
                                    'Xác nhận thay đổi',
                                    style: TextStyle(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPasswordField({
    required TextEditingController controller,
    required String label,
    required String hint,
    required bool obscureText,
    required VoidCallback toggleObscure,
    required FormFieldValidator<String> validator,
    ValueChanged<String>? onChanged,
    required ThemeData theme,
  }) {
    final isDarkMode = theme.brightness == Brightness.dark;
    final borderColor = isDarkMode ? Colors.grey.shade700 : Colors.grey.shade300;
    final focusedBorderColor = theme.colorScheme.primary;
    
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w500,
            color: theme.colorScheme.onSurface,
          ),
        ),
        const SizedBox(height: 8),
        TextFormField(
          controller: controller,
          obscureText: obscureText,
          validator: validator,
          onChanged: onChanged,
          style: TextStyle(
            fontSize: 16,
            color: theme.colorScheme.onSurface,
          ),
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: TextStyle(
              color: theme.colorScheme.onSurface.withOpacity(0.5),
              fontSize: 15,
            ),
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
            filled: true,
            fillColor: isDarkMode 
                ? theme.colorScheme.surfaceVariant.withOpacity(0.3)
                : theme.colorScheme.surfaceVariant.withOpacity(0.5),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(color: borderColor, width: 1),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(color: borderColor, width: 1),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(color: focusedBorderColor, width: 2),
            ),
            errorBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(color: theme.colorScheme.error, width: 1),
            ),
            focusedErrorBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(color: theme.colorScheme.error, width: 2),
            ),
            suffixIcon: IconButton(
              icon: Icon(
                obscureText ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                color: theme.colorScheme.onSurface.withOpacity(0.6),
                size: 22,
              ),
              onPressed: toggleObscure,
            ),
          ),
        ),
      ],
    );
  }
}