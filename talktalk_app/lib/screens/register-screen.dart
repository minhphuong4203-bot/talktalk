import 'package:flutter/material.dart';
import '../services/auth_service.dart';
import '../schemas/auth.schema.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({Key? key}) : super(key: key);

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final TextEditingController _nameController = TextEditingController();
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _phoneController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  final TextEditingController _confirmPasswordController =
      TextEditingController();

  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Form(
              key: _formKey,
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  // Logo
                  Container(
                    width: 60,
                    height: 60,
                    decoration: const BoxDecoration(
                      color: Color(0xFF8A4DD0),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.chat_bubble_outline,
                      color: Colors.white,
                      size: 30,
                    ),
                  ),
                  const SizedBox(height: 24),

                  // Title
                  const Text(
                    'Đăng ký',
                    style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
                  ),
                  const SizedBox(height: 24),

                  // Name input
                  _buildLabel('Họ tên'),
                  _buildInput(
                    controller: _nameController,
                    hintText: 'Nhập tên',
                    validator: AuthValidator.validateName,
                  ),

                  const SizedBox(height: 16),

                  // Email input
                  _buildLabel('Email'),
                  _buildInput(
                    controller: _emailController,
                    hintText: 'Nhập email',
                    keyboardType: TextInputType.emailAddress,
                    validator: AuthValidator.validateEmail,
                  ),

                  const SizedBox(height: 16),

                  // Phone input
                  _buildLabel('Số điện thoại'),
                  _buildInput(
                    controller: _phoneController,
                    hintText: 'Nhập số điện thoại',
                    keyboardType: TextInputType.phone,
                    validator: AuthValidator.validatePhoneNumber,
                  ),

                  const SizedBox(height: 16),

                  // Password input
                  _buildLabel('Mật khẩu'),
                  _buildPasswordInput(
                    controller: _passwordController,
                    obscureText: _obscurePassword,
                    toggle:
                        () => setState(() {
                          _obscurePassword = !_obscurePassword;
                        }),
                    validator: AuthValidator.validatePassword,
                  ),

                  const SizedBox(height: 16),

                  // Confirm Password input
                  _buildLabel('Nhập lại mật khẩu'),
                  _buildPasswordInput(
                    controller: _confirmPasswordController,
                    obscureText: _obscureConfirmPassword,
                    toggle:
                        () => setState(() {
                          _obscureConfirmPassword = !_obscureConfirmPassword;
                        }),
                    validator:
                        (value) => AuthValidator.validateConfirmPassword(
                          _passwordController.text,
                          value,
                        ),
                  ),

                  const SizedBox(height: 24),

                  // Register button
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () async {
                        if (!_formKey.currentState!.validate()) return;

                        final name = _nameController.text.trim();
                        final email = _emailController.text.trim();
                        final phone = _phoneController.text.trim();
                        final password = _passwordController.text.trim();
                        final confirm = _confirmPasswordController.text.trim();

                        try {
                          await AuthService().register(
                            name: name,
                            email: email,
                            phoneNumber: phone,
                            password: password,
                            confirmPassword: confirm,
                          );

                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('Đăng ký thành công!'),
                            ),
                          );
                          // Chuyển đến verify OTP screen
                          await AuthService().sendEmailVerify(email);
                          Navigator.pushReplacementNamed(
                            context,
                            '/verify-otp',
                            arguments: {'email': email},
                          );
                        } catch (e) {
                          final errorMessage = e.toString().replaceFirst(
                            'Exception: ',
                            '',
                          );
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(errorMessage),
                              backgroundColor: Colors.red,
                            ),
                          );
                        }
                      },
                      child: const Text('Đăng ký'),
                    ),
                  ),

                  const SizedBox(height: 24),

                  // Login link
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text(
                        'Đã có tài khoản? ',
                        style: TextStyle(color: Colors.black54),
                      ),
                      TextButton(
                        onPressed: () {
                          Navigator.pushReplacementNamed(context, '/login');
                        },
                        child: const Text(
                          'Đăng nhập ngay',
                          style: TextStyle(
                            color: Color(0xFF8A4DD0),
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLabel(String label) {
    return Align(
      alignment: Alignment.centerLeft,
      child: Text(label, style: const TextStyle(fontWeight: FontWeight.w500)),
    );
  }

  Widget _buildInput({
    required TextEditingController controller,
    required String hintText,
    TextInputType? keyboardType,
    String? Function(String?)? validator,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.grey.shade100,
        borderRadius: BorderRadius.circular(8),
      ),
      child: TextFormField(
        controller: controller,
        keyboardType: keyboardType,
        validator: validator,
        decoration: InputDecoration(
          hintText: hintText,
          border: InputBorder.none,
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 14,
          ),
        ),
      ),
    );
  }

  Widget _buildPasswordInput({
    required TextEditingController controller,
    required bool obscureText,
    required VoidCallback toggle,
    required String? Function(String?) validator,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.grey.shade100,
        borderRadius: BorderRadius.circular(8),
      ),
      child: TextFormField(
        controller: controller,
        obscureText: obscureText,
        validator: validator,
        decoration: InputDecoration(
          hintText: 'Nhập mật khẩu',
          border: InputBorder.none,
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 14,
          ),
          suffixIcon: IconButton(
            icon: Icon(
              obscureText
                  ? Icons.visibility_off_outlined
                  : Icons.visibility_outlined,
              color: Colors.grey,
            ),
            onPressed: toggle,
          ),
        ),
      ),
    );
  }
}
