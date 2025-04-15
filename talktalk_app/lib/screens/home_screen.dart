// home_screen.dart
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../services/auth_service.dart';
import '../models/user.model.dart';
import 'profile.screen.dart';
import 'friend_request_tab.dart';
import 'conversation_screen.dart';

class HomeScreen extends StatefulWidget {
  final String? accessToken;
  const HomeScreen({Key? key, this.accessToken}) : super(key: key);

  @override
  State createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final _authService = AuthService();
  UserModel? _currentUser;
  bool _loading = true;
  int _selectedIndex = 0;

  final GlobalKey<ConversationsScreenState> _conversationsKey =
      GlobalKey<ConversationsScreenState>();

  @override
  void initState() {
    super.initState();
    print("AccessToken nhận được: ${widget.accessToken}");
    if (widget.accessToken == null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        Navigator.pushReplacementNamed(context, '/login');
      });
      return;
    }
    fetchCurrentUser();
  }

  void _onTabTapped(int index) {
    setState(() => _selectedIndex = index);
    if (index == 0) {
      _conversationsKey.currentState?.reloadConversations();
    }
  }

  Future fetchCurrentUser() async {
    try {
      String? token = widget.accessToken;
      if (token == null) {
        final prefs = await SharedPreferences.getInstance();
        token = prefs.getString('token');
        if (token == null) {
          print("Không có token, quay về login");
          if (mounted) {
            Navigator.pushReplacementNamed(context, '/login');
          }
          return;
        }
      }
      final data = await _authService.getCurrentUser(token);
      print("Thông tin user từ API: $data");
      if (mounted) {
        setState(() {
          _currentUser = UserModel.fromJson(data);
          _loading = false;
        });
      }
    } catch (e) {
      print("Lỗi lấy thông tin người dùng: $e");
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  Widget _getTabContent() {
    switch (_selectedIndex) {
      case 0:
        return ConversationsScreen(key: _conversationsKey);
      case 1:
        return const FriendRequestTab();
      case 2:
        if (_loading) {
          return const Center(child: CircularProgressIndicator());
        }
        if (_currentUser == null) {
          return const Center(
            child: Text("Không thể tải thông tin người dùng"),
          );
        }
        return const ProfileScreen();
      default:
        return const Center(child: Text("Tab không tồn tại"));
    }
  }

  void _navigateToAddFriend() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('token');
    if (token != null) {
      Navigator.pushNamed(
        context,
        '/add-friend',
        arguments: {'accessToken': token},
      );
    } else {
      print("Không tìm thấy token để điều hướng tới AddFriendScreen");
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    return Scaffold(
      body: _getTabContent(),
      floatingActionButton:
          _selectedIndex == 0
              ? FloatingActionButton(
                onPressed: _navigateToAddFriend,
                child: const Icon(Icons.person_add),
                tooltip: 'Thêm bạn bè',
              )
              : null,
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _selectedIndex,
        onTap: _onTabTapped,
        selectedItemColor: Theme.of(context).colorScheme.primary,
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.message), label: 'Tin nhắn'),
          BottomNavigationBarItem(icon: Icon(Icons.contacts), label: 'Danh bạ'),
          BottomNavigationBarItem(icon: Icon(Icons.person), label: 'Hồ sơ'),
        ],
      ),
    );
  }
}
