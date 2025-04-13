class FriendRequest {
  final int id;
  final User sender;

  FriendRequest({required this.id, required this.sender});

  factory FriendRequest.fromJson(Map<String, dynamic> json) =>
      FriendRequest(id: json['id'], sender: User.fromJson(json['sender']));
}

class User {
  final int id;
  final String name;
  final String phoneNumber;
  final String? avatar;

  User({
    required this.id,
    required this.name,
    required this.phoneNumber,
    this.avatar,
  });

  factory User.fromJson(Map<String, dynamic> json) => User(
    id: json['id'],
    name: json['name'],
    phoneNumber: json['phoneNumber'],
    avatar: json['avatar'],
  );
}
