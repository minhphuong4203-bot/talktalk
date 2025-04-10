class AuthValidator {
  static String? validatePhoneNumber(String? value) {
    if (value == null || value.isEmpty) return 'Vui lòng nhập số điện thoại';
    final regex = RegExp(r'^\d{10}$');
    if (!regex.hasMatch(value)) return 'Số điện thoại phải có đúng 10 chữ số';
    return null;
  }

  static String? validateName(String? value) {
    if (value == null || value.isEmpty) return 'Vui lòng nhập tên';
    if (value.length < 3) return 'Tên phải có ít nhất 3 ký tự';
    return null;
  }

  static String? validateEmail(String? value) {
    if (value == null || value.isEmpty) return 'Vui lòng nhập email';
    final regex = RegExp(r'^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$');
    if (!regex.hasMatch(value)) return 'Email không hợp lệ';
    return null;
  }

  static String? validatePassword(String? value) {
    if (value == null || value.isEmpty) return 'Vui lòng nhập mật khẩu';
    if (value.length < 6) return 'Mật khẩu phải có ít nhất 6 ký tự';
    return null;
  }

  static String? validateConfirmPassword(String? password, String? confirmPassword) {
    if (confirmPassword == null || confirmPassword.isEmpty) return 'Vui lòng xác nhận mật khẩu';
    if (password != confirmPassword) return 'Mật khẩu xác nhận không khớp';
    return null;
  }
}
