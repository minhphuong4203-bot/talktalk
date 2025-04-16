import 'package:flutter/material.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';
import 'package:talktalk_app/screens/auth/forgot-password/forgotPassword.screen.dart';
import 'package:talktalk_app/screens/auth/forgot-password/resetPassword.screen.dart';
import 'package:talktalk_app/screens/auth/verify-email/verifyOTP.screen.dart';
import 'screens/home_screen.dart';
import 'screens/login-screen.dart';
import 'screens/register-screen.dart';
import 'screens/addfriend_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await dotenv.load(fileName: ".env");
  runApp(const TalkTalkApp());
}

class TalkTalkApp extends StatelessWidget {
  const TalkTalkApp({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    final RouteObserver<PageRoute> routeObserver = RouteObserver<PageRoute>();
    return MaterialApp(
      title: 'TalkTalk',
      theme: ThemeData(
        primarySwatch: Colors.deepPurple,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF8A4DD0),
          primary: const Color(0xFF8A4DD0),
        ),
        fontFamily: 'Roboto',
        inputDecorationTheme: InputDecorationTheme(
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(8),
            borderSide: BorderSide.none,
          ),
          filled: true,
          fillColor: Colors.white,
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 14,
          ),
        ),
        elevatedButtonTheme: ElevatedButtonThemeData(
          style: ElevatedButton.styleFrom(
            backgroundColor: const Color(0xFF8A4DD0),
            foregroundColor: Colors.white,
            padding: const EdgeInsets.symmetric(vertical: 16),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(8),
            ),
          ),
        ),
      ),
      initialRoute: '/login',
      routes: {
        '/login': (context) => const LoginScreen(),
        '/register': (context) => const RegisterScreen(),
        '/forgot-password/email':
            (context) => const ForgotPasswordEmailScreen(),
        '/forgot-password/verify-otp': (context) {
          final args =
              ModalRoute.of(context)!.settings.arguments
                  as Map<String, dynamic>;
          return VerifyOtpScreen(email: args['email'], isResetPassword: true);
        },
        '/forgot-password/reset-password': (context) {
          final args =
              ModalRoute.of(context)!.settings.arguments as Map<String, String>;
          return ResetPasswordScreen(email: args['email']!, otp: args['otp']!);
        },
      },
      onGenerateRoute: (settings) {
        if (settings.name == '/home') {
          final args = settings.arguments as Map<String, dynamic>?;
          return MaterialPageRoute(
            builder: (context) => HomeScreen(accessToken: args?['accessToken']),
          );
        }
        if (settings.name == '/verify-otp') {
          final args = settings.arguments as Map<String, dynamic>;
          return MaterialPageRoute(
            builder: (context) => VerifyOtpScreen(email: args['email']),
          );
        }
        if (settings.name == '/add-friend') {
          final args = settings.arguments as Map<String, dynamic>?;
          return MaterialPageRoute(
            builder:
                (context) => AddFriendScreen(accessToken: args?['accessToken']),
          );
        }
        return null;
      },
      navigatorObservers: [routeObserver],
      debugShowCheckedModeBanner: false,
    );
  }
}
