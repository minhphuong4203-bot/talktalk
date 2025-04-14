import 'package:flutter/material.dart';
import 'package:talktalk_app/models/user.model.dart';
import 'package:talktalk_app/services/user.service.dart';
import 'package:talktalk_app/widgets/header.widget.dart';
import 'package:talktalk_app/widgets/action.widget.dart';
import 'package:talktalk_app/widgets/setting.widget.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({Key? key}) : super(key: key);

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  UserModel? user;
  bool isLoading = true;

  Future<void> _loadProfile() async {
    setState(() => isLoading = true);
    try {
      final fetchedUser = await UserService().getMyProfile();
      print('Avatar mới: ${user?.avatar}');
      setState(() => user = fetchedUser);
    } catch (e) {
      print("Error loading profile: $e");
    } finally {
      setState(() => isLoading = false);
    }
  }

  @override
  void initState() {
    super.initState();
    fetchUserInfo();
    _loadProfile();
  }

  Future<void> fetchUserInfo() async {
    try {
      final fetchedUser = await UserService().getMyProfile();
      setState(() {
        user = fetchedUser;
        isLoading = false;
      });
    } catch (e) {
      print('Lỗi lấy thông tin người dùng: $e');
      setState(() {
        isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      backgroundColor: theme.colorScheme.background,
      appBar: AppBar(
        title: const Text('Hồ sơ'),
        centerTitle: true,
        scrolledUnderElevation: 0,
        backgroundColor: Colors.transparent,
      ),
      body:
          isLoading
              ? const Center(child: CircularProgressIndicator())
              : user == null
              ? const Center(child: Text('Không thể tải thông tin người dùng.'))
              : RefreshIndicator(
                onRefresh: fetchUserInfo,
                child: SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  child: Column(
                    children: [
                      const SizedBox(height: 16),
                      ProfileHeader(
                        user: user!,
                        onAvatarUpdated: () {
                          _loadProfile();
                        },
                      ),

                      const SizedBox(height: 20),
                      ProfileActions(user: user!, onProfileUpdated: () {}),
                      const SizedBox(height: 32),
                      const ProfileSettingsSection(),
                      const SizedBox(height: 24),
                    ],
                  ),
                ),
              ),
    );
  }
}
