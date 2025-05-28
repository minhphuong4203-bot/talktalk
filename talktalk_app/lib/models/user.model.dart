class UserModel {
  final int id;
  final String email;
  final String name;
  final String phoneNumber;
  final String? bio;
  final String avatar;
  final DateTime createdAt;
  final DateTime updatedAt;
  final bool isActive;
  final bool isVerified;

  UserModel({
    required this.id,
    required this.email,
    required this.name,
    required this.phoneNumber,
    required this.avatar,
    this.bio,
    required this.createdAt,
    required this.updatedAt,
    required this.isActive,
    required this.isVerified,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    try {
      return UserModel(
        id: json['id'] ?? 0,
        name: json['name'] ?? 'Unknown',
        email: json['email'] ?? '', // Đảm bảo trường này có giá trị mặc định
        avatar: json['avatar'] ?? '', // Giữ null nếu không có
        phoneNumber: json['phoneNumber'] ?? '', // Thêm giá trị mặc định
        bio: json['bio'], // Giữ null nếu không có
        createdAt:
            json['createdAt'] != null
                ? DateTime.parse(json['createdAt'])
                : DateTime.now(),
        updatedAt:
            json['updatedAt'] != null
                ? DateTime.parse(json['updatedAt'])
                : DateTime.now(),
        isActive: json['isActive'] ?? false,
        isVerified: json['isVerified'] ?? false,
      );
    } catch (e) {
      print('Lỗi parse UserModel: $e');
      print('UserModel data: ${json.keys.join(', ')}');

      // Trả về một mô hình tối thiểu để tránh lỗi
      return UserModel(
        id: json['id'] ?? 0,
        name: json['name'] ?? 'Unknown',
        email: '',
        avatar: "",
        phoneNumber: '',
        bio: null,
        createdAt: DateTime.now(),
        updatedAt: DateTime.now(),
        isActive: false,
        isVerified: false,
      );
    }
  }
  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'email': email,
      'name': name,
      'avatar': avatar,
      'phone': phoneNumber,
      'createdAt': createdAt.toIso8601String(),
      'updatedAt': updatedAt.toIso8601String(),
      'isActive': isActive,
      'isVerified': isVerified,
    };
  }
}
