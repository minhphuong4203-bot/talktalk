import 'package:flutter/material.dart';
import 'package:talktalk_app/services/auth_service.dart';
import 'package:talktalk_app/widgets/auth/verify-email/otpInputField.widget.dart';

class VerifyOtpScreen extends StatefulWidget {
  final String email;
  final bool isResetPassword; // true: đang quên mật khẩu, false: xác thực email
  final String? onSuccessRoute;

  const VerifyOtpScreen({
    super.key,
    required this.email,
    this.isResetPassword = false,
    this.onSuccessRoute,
  });

  @override
  State<VerifyOtpScreen> createState() => _VerifyOtpScreenState();
}

class _VerifyOtpScreenState extends State<VerifyOtpScreen> {
  final _otpController = TextEditingController();
  bool _isLoading = false;
  bool _canResendOtp = false;
  int _remainingSeconds = 30;

  @override
  void initState() {
    super.initState();
    _startResendTimer();
  }

  void _startResendTimer() {
    _remainingSeconds = 30;
    _canResendOtp = false;
    setState(() {});

    Future.delayed(const Duration(seconds: 1), () {
      if (!mounted) return;
      setState(() => _remainingSeconds--);

      if (_remainingSeconds > 0) {
        _startResendTimer();
      } else {
        setState(() => _canResendOtp = true);
      }
    });
  }

  Future<void> _resendOtp() async {
    if (!_canResendOtp) return;

    setState(() => _isLoading = true);

    try {
      await AuthService().sendEmailVerify(widget.email);
      _showMessage('Mã OTP mới đã được gửi đến email của bạn', isSuccess: true);
      _startResendTimer();
    } catch (e) {
      _showMessage('Lỗi: $e');
    } finally {
      setState(() => _isLoading = false);
    }
  }

  Future<void> _verifyOtp() async {
    final otp = _otpController.text.trim();

    if (otp.length != 6) {
      _showMessage('Mã OTP phải có 6 chữ số');
      return;
    }

    setState(() => _isLoading = true);

    try {
      await AuthService().verifyOtp(email: widget.email, otp: otp);

      if (!mounted) return;
      _showMessage('Xác thực thành công', isSuccess: true);
      await Future.delayed(const Duration(seconds: 1));

      if (widget.isResetPassword) {
        Navigator.pushNamed(
          context,
          '/forgot-password/reset-password',
          arguments: {
            'email': widget.email,
            'otp': otp,
          },
        );
      } else {
        Navigator.pushNamedAndRemoveUntil(
          context,
          widget.onSuccessRoute ?? '/login',
          (route) => false,
        );
      }
    } catch (e) {
      _showMessage('Lỗi: $e');
    } finally {
      setState(() => _isLoading = false);
    }
  }

  void _showMessage(String message, {bool isSuccess = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isSuccess ? Colors.green : Colors.red,
      ),
    );
  }

  @override
  void dispose() {
    _otpController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        iconTheme: const IconThemeData(color: Color(0xFF8B5CF6)),
        title: const Text(
          'Xác thực tài khoản',
          style: TextStyle(
            color: Colors.black87,
            fontSize: 18,
            fontWeight: FontWeight.w500,
          ),
        ),
        centerTitle: true,
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 72,
                  height: 72,
                  decoration: BoxDecoration(
                    color: const Color(0xFF8B5CF6),
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF8B5CF6).withOpacity(0.2),
                        blurRadius: 16,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: const Icon(
                    Icons.chat_bubble_outline,
                    color: Colors.white,
                    size: 34,
                  ),
                ),
              ),
              const SizedBox(height: 24),
              const Text(
                'Xác thực OTP',
                style: TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                  color: Color(0xFF1F2937),
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Nhập mã xác thực đã được gửi đến email của bạn',
                style: TextStyle(
                  fontSize: 14,
                  color: Colors.grey.shade600,
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 24),
              Text(
                'Email',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w500,
                  color: Colors.grey.shade800,
                ),
              ),
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                decoration: BoxDecoration(
                  border: Border.all(color: Colors.grey.shade200),
                  borderRadius: BorderRadius.circular(16),
                  color: Colors.grey.shade50,
                ),
                child: Row(
                  children: [
                    Icon(Icons.email_outlined, size: 16, color: Colors.grey.shade600),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        widget.email,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              Text(
                'Mã OTP',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w500,
                  color: Colors.grey.shade800,
                ),
              ),
              const SizedBox(height: 8),
              OtpInputField(controller: _otpController),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: _isLoading ? null : _verifyOtp,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF8B5CF6),
                  minimumSize: const Size.fromHeight(48),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: _isLoading
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(
                          color: Colors.white,
                          strokeWidth: 2,
                        ),
                      )
                    : const Text(
                        'Xác nhận',
                        style: TextStyle(fontSize: 16, color: Colors.white),
                      ),
              ),
              const SizedBox(height: 16),
              Center(
                child: TextButton(
                  onPressed: _canResendOtp ? _resendOtp : null,
                  child: Text(
                    _canResendOtp
                        ? 'Gửi lại mã OTP'
                        : 'Gửi lại sau $_remainingSeconds giây',
                    style: TextStyle(
                      fontSize: 13,
                      color: _canResendOtp ? const Color(0xFF8B5CF6) : Colors.grey,
                      fontWeight: FontWeight.w500,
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
}
