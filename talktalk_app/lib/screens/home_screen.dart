import 'package:flutter/material.dart';

class HomeScreen extends StatefulWidget {
  final String accessToken;
  const HomeScreen({super.key, required this.accessToken});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _selectedIndex = 0;

  final List<Widget> _screens = const [
    Center(child: Text("Danh sách tin nhắn")),
    Center(child: Text("Danh bạ")),
    Center(child: Text("Hồ sơ người dùng")),
  ];

  final List<String> _titles = [
    'Tin nhắn',
    'Danh bạ',
    'Hồ sơ',
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_titles[_selectedIndex]),
        actions: [
          if (_selectedIndex != 2) // Không cần search ở tab Hồ sơ
            IconButton(
              icon: const Icon(Icons.search),
              onPressed: () {
                // xử lý tìm kiếm sau
              },
            ),
        ],
      ),
      body: _screens[_selectedIndex],
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _selectedIndex,
        onTap: (index) => setState(() => _selectedIndex = index),
        items: const [
          BottomNavigationBarItem(
            icon: Icon(Icons.chat),
            label: 'Tin nhắn',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.contacts),
            label: 'Danh bạ',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.person),
            label: 'Hồ sơ',
          ),
        ],
      ),
      floatingActionButton: _selectedIndex != 2
          ? FloatingActionButton(
              onPressed: () {
                // Tùy vào tab, xử lý khác nhau
              },
              child: Icon(
                _selectedIndex == 0 ? Icons.chat_bubble_outline : Icons.person_add,
              ),
            )
          : null,
    );
  }
}
