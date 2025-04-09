import 'package:flutter/material.dart';
import '../screens/profile/securitySetting.screen.dart';
import '../services/auth_service.dart';
import '../widgets/option.widget.dart';


class ProfileSettingsSection extends StatelessWidget {
  const ProfileSettingsSection({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(left: 24, top: 20, bottom: 8),
            child: Text(
              'Cài đặt',
              style: Theme.of(
                context,
              ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
            ),
          ),
          ProfileOptionTile(
            icon: Icons.notifications_outlined,
            title: 'Thông báo',
            onTap: () {},
          ),
          ProfileOptionTile(
            icon: Icons.privacy_tip_outlined,
            title: 'Quyền riêng tư',
            onTap: () {},
          ),
          ProfileOptionTile(
            icon: Icons.shield_outlined,
            title: 'Bảo mật',
            onTap: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (_) => const SecuritySettingsScreen(),
                ),
              );
            },
          ),
          ProfileOptionTile(
            icon: Icons.help_outline_rounded,
            title: 'Trợ giúp và hỗ trợ',
            onTap: () {},
          ),
          ProfileOptionTile(
            icon: Icons.logout_rounded,
            title: 'Đăng xuất',
            onTap: () async {
              await AuthService().logout(context);
            },
            color: Colors.redAccent,
            isLast: true,
          ),
        ],
      ),
    );
  }
}
