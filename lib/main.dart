import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';
import 'package:dartssh2/dartssh2.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:flutter_v2ray/flutter_v2ray.dart';
import 'package:http/http.dart' as http;
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;
import 'package:url_launcher/url_launcher.dart';


// ========== i18n SHIFU VPN (FR / EN) ==========
const Map<String, Map<String, String>> kLang = {
  "fr": {
    "app_name": "SHIFU VPN",
    "disconnected": "DÉCONNECTÉ",
    "connected": "CONNECTÉ",
    "connecting": "CONNEXION...",
    "waiting": "EN ATTENTE D'ACTIVATION",
    "settings": "Paramètres",
    "import_token": "Importer le token admin",
    "import_token_hint": "Collez le token opaque fourni (ex: SHIFU_XXXX...)",
    "import": "Importer",
    "language": "Langue",
    "theme_color": "Couleur de l'application",
    "about": "À propos",
    "support": "Support",
    "reset": "Réinitialiser",
    "save": "Enregistrer",
    "cancel": "Annuler",
    "token_ok": "Token importé avec succès",
    "token_bad": "Token invalide",
    "french": "Français",
    "english": "English",
    "start": "START",
    "stop": "ARRÊTER",
    "press_start": "APPUYEZ POUR DÉMARRER",
    "vpn_active": "VPN ACTIF",
    "my_id": "Mon ID",
    "copy_id": "Copiez cet ID et envoyez-le pour activer votre accès",
    "quota_unlimited": "QUOTA : ILLIMITÉ",
    "quota_label": "QUOTA",
    "send_id_activate": "",
    "refresh_account": "Actualiser mon compte",
    "whatsapp_group": "Groupe WhatsApp",
    "about_app": "À propos de SHIFU VPN",
    "reset_app": "Réinitialiser l'application",
    "check_update": "Vérifier les mises à jour",
    "update_available": "Mise à jour disponible",
    "no_update": "Vous avez la dernière version",
    "update_now": "Mettre à jour",
    "later": "Plus tard",
    "about_body": "SHIFU VPN est une application qui permet de se connecter à Internet et de gérer votre connexion en toute simplicité.",
    "dev_name": "Nom DEV : JOELTOM",
    "logs_title": "Journaux & Débit Temps Réel",
    "clear_logs": "EFFACER",
    "hotspot_active": "Hotspot Actif",
    "share_vpn": "Partager VPN",
    "swipe_logs": "Balayez vers la gauche pour voir les logs en direct",
    "info": "Info",
    "protected_vpn_active": "Protégé • VPN Actif",
    "account_suspended": "Compte suspendu",
    "ready_to_start": "Prêt à démarrer",
    "waiting_activation": "Token requis",
    "send_id_to_activate": "",
    "press_start_to_connect": "Appuyez sur START pour vous connecter",
    "tunnel_active": "Tunnel actif",
    "connecting_server": "Connexion au serveur...",
    "graph_will_appear": "Le graphique s'affichera dès la connexion",
    "quota_exhausted": "QUOTA ÉPUISÉ",
    "quota_remaining": "Quota restant",
    "powered_by": "powered :@SHIFU_VPN2",
    "version_label": "SHIFU VPN v1.0.0",
    "reset_confirm_title": "Réinitialiser SHIFU VPN ?",
    "reset_confirm_body": "Toutes les données locales seront effacées.",
    "tooltip_settings": "Paramètres",
    "upload": "Upload",
    "download": "Download",
    "suspended": "SUSPENDU",
    "expired": "EXPIRÉ",
    "permission_denied": "PERMISSION REFUSÉE",
  },
  "en": {
    "app_name": "SHIFU VPN",
    "disconnected": "DISCONNECTED",
    "connected": "CONNECTED",
    "connecting": "CONNECTING...",
    "waiting": "WAITING FOR ACTIVATION",
    "settings": "Settings",
    "import_token": "Import admin token",
    "import_token_hint": "Paste the opaque token (e.g. SHIFU_XXXX...)",
    "import": "Import",
    "language": "Language",
    "theme_color": "App color",
    "about": "About",
    "support": "Support",
    "reset": "Reset",
    "save": "Save",
    "cancel": "Cancel",
    "token_ok": "Token imported successfully",
    "token_bad": "Invalid token",
    "french": "Français",
    "english": "English",
    "start": "START",
    "stop": "STOP",
    "press_start": "TAP TO START",
    "vpn_active": "VPN ACTIVE",
    "my_id": "My ID",
    "copy_id": "Copy this ID and send it to activate your access",
    "quota_unlimited": "QUOTA: UNLIMITED",
    "quota_label": "QUOTA",
    "send_id_activate": "",
    "refresh_account": "Refresh my account",
    "whatsapp_group": "WhatsApp Group",
    "about_app": "About SHIFU VPN",
    "reset_app": "Reset application",
    "check_update": "Check for updates",
    "update_available": "Update available",
    "no_update": "You have the latest version",
    "update_now": "Update now",
    "later": "Later",
    "about_body": "SHIFU VPN is an application that lets you connect to the Internet and manage your connection with complete simplicity.",
    "dev_name": "DEV name: JOELTOM",
    "logs_title": "Logs & Live Speed",
    "clear_logs": "CLEAR",
    "hotspot_active": "Hotspot Active",
    "share_vpn": "Share VPN",
    "swipe_logs": "Swipe left to see live logs",
    "info": "Info",
    "protected_vpn_active": "Protected • VPN Active",
    "account_suspended": "Account suspended",
    "ready_to_start": "Ready to start",
    "waiting_activation": "Token required",
    "send_id_to_activate": "",
    "press_start_to_connect": "Tap START to connect",
    "tunnel_active": "Tunnel active",
    "connecting_server": "Connecting to server...",
    "graph_will_appear": "The graph will appear once connected",
    "quota_exhausted": "QUOTA EXHAUSTED",
    "quota_remaining": "Quota remaining",
    "powered_by": "powered :@SHIFU_VPN2",
    "version_label": "SHIFU VPN v1.0.0",
    "reset_confirm_title": "Reset SHIFU VPN?",
    "reset_confirm_body": "All local data will be erased.",
    "tooltip_settings": "Settings",
    "upload": "Upload",
    "download": "Download",
    "suspended": "SUSPENDED",
    "expired": "EXPIRED",
    "permission_denied": "PERMISSION DENIED",
  },
};


const List<Map<String, dynamic>> kThemePresets = [
  {"id": "rose", "name": "Rose", "accent": 0xFFEC4899, "dark": 0xFFBE185D, "bg": 0xFFFDF7FA, "border": 0xFFFBCFE8, "surface": 0xFFFCE7F3},
  {"id": "blue", "name": "Bleu", "accent": 0xFF3B82F6, "dark": 0xFF1D4ED8, "bg": 0xFFF0F7FF, "border": 0xFFBFDBFE, "surface": 0xFFDBEAFE},
  {"id": "green", "name": "Vert", "accent": 0xFF10B981, "dark": 0xFF047857, "bg": 0xFFF0FDF4, "border": 0xFFA7F3D0, "surface": 0xFFD1FAE5},
  {"id": "purple", "name": "Violet", "accent": 0xFF8B5CF6, "dark": 0xFF6D28D9, "bg": 0xFFF5F3FF, "border": 0xFFDDD6FE, "surface": 0xFFEDE9FE},
  {"id": "orange", "name": "Orange", "accent": 0xFFF97316, "dark": 0xFFC2410C, "bg": 0xFFFFF7ED, "border": 0xFFFED7AA, "surface": 0xFFFFEDD5},
  {"id": "teal", "name": "Turquoise", "accent": 0xFF14B8A6, "dark": 0xFF0F766E, "bg": 0xFFF0FDFA, "border": 0xFF99F6E4, "surface": 0xFFCCFBF1},
];

// ========== VALEURS PAR DÉFAUT SHIFU VPN (SSH - PAYLOAD) ==========
const String kDefaultRemark = "SHIFU VPN";
const String kDefaultSshHost = "www.peddygist.com";
const int kDefaultSshPort = 80;
const int kDefaultUdpgwPort = 7300;
const String kDefaultSshUser = "shifu";
const String kDefaultSshPass = "Aerrty31";
const int kDefaultDays = 5;
const int kDefaultLimit = 1;
const String kDefaultPayload =
    "GET / HTTP/1.1[crlf]FoxNews.com;www.epicgames.com;us.shop.battle.net;unity3d.com;www.icloud.com;www.bing.com;www.samsung.com;store.nintendo.com.br;www.garena.com;n41-06-05.opera-mini.net[crlf]Host: m.batch.com[crlf][crlf]X / HTTP/1.1[crlf]FoxNews.com;www.epicgames.com;us.shop.battle.net;unity3d.com;www.icloud.com;www.bing.com;www.samsung.com;store.nintendo.com.br;www.garena.com;n41-06-05.opera-mini.net[crlf]Host: [host][crlf][crlf]GET /bradel HTTP/1.1[crlf]Host:d1r2a1n5962uuc.cloudfront.net [crlf]Backend: crashlyticsreports-pa.googleapis.com[crlf]Upgrade: websocket[crlf]Connection: Upgrade[crlf]User-agent:[ua][crlf][crlf]";

// ========== MODES DE CONNEXION & VALEURS PAR DÉFAUT SLOWDNS ==========
const String kModeAutoConfig = "VPN Auto-Config";
const String kModeSlowDns = "SlowDNS";
const String kDefaultSlowDnsResolver = "1.1.1.1";
const int kDefaultSlowDnsSshPort = 22;
const int kDefaultSlowDnsLocalPort = 2222;

final FlutterLocalNotificationsPlugin flutterLocalNotificationsPlugin =
    FlutterLocalNotificationsPlugin();

final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

String? _pendingNotifTitle;
String? _pendingNotifBody;

Future<void> _initNotifications() async {
  tz_data.initializeTimeZones();
  try {
    final String timeZoneName = await FlutterTimezone.getLocalTimezone();
    tz.setLocalLocation(tz.getLocation(timeZoneName));
  } catch (_) {
    tz.setLocalLocation(tz.getLocation('UTC'));
  }

  const AndroidInitializationSettings androidInit =
      AndroidInitializationSettings('@mipmap/ic_launcher');
  const DarwinInitializationSettings iosInit = DarwinInitializationSettings();
  const InitializationSettings initSettings = InitializationSettings(
    android: androidInit,
    iOS: iosInit,
  );

  await flutterLocalNotificationsPlugin.initialize(
    initSettings,
    onDidReceiveNotificationResponse: (NotificationResponse response) async {
      final payload = response.payload;
      if (payload != null && payload.startsWith('http')) {
        final uri = Uri.tryParse(payload);
        if (uri != null) {
          try {
            await launchUrl(uri, mode: LaunchMode.externalApplication);
          } catch (_) {
            try {
              await launchUrl(uri, mode: LaunchMode.platformDefault);
            } catch (_) {}
          }
        }
        return;
      }

      if (payload != null && payload.contains('|||')) {
        final parts = payload.split('|||');
        _pendingNotifTitle = parts[0];
        _pendingNotifBody = parts.length > 1 ? parts.sublist(1).join('|||') : '';
      } else if (payload != null && payload.isNotEmpty) {
        _pendingNotifTitle = "SHIFU VPN";
        _pendingNotifBody = payload;
      }

      _showPendingNotificationDialog();
    },
  );

  final androidPlugin = flutterLocalNotificationsPlugin
      .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();

  await androidPlugin?.createNotificationChannel(
    const AndroidNotificationChannel(
      'xb_tunnel_channel',
      'SHIFU VPN',
      description: 'Notifications SHIFU VPN (expiration, quota, broadcast)',
      importance: Importance.max,
      playSound: true,
      enableVibration: true,
      showBadge: true,
    ),
  );

  await androidPlugin?.requestNotificationsPermission();
}

void _showPendingNotificationDialog() {
  if (_pendingNotifTitle == null && _pendingNotifBody == null) return;

  final title = _pendingNotifTitle ?? "SHIFU VPN";
  final body = _pendingNotifBody ?? "";
  _pendingNotifTitle = null;
  _pendingNotifBody = null;

  Future.delayed(const Duration(milliseconds: 400), () {
    final ctx = navigatorKey.currentContext;
    if (ctx == null) return;

    showDialog(
      context: ctx,
      barrierDismissible: false,
      builder: (dialogCtx) => AlertDialog(
        backgroundColor: const Color(0xFF15101A),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Row(
          children: [
            const Icon(Icons.notifications_active,
                color: Color(0xFFEC4899), size: 26),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                title,
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w800,
                  fontSize: 16,
                ),
              ),
            ),
          ],
        ),
        content: SingleChildScrollView(
          child: Text(
            body,
            style: const TextStyle(
              color: Color(0xFFF3E8F2),
              fontSize: 15,
              height: 1.45,
            ),
          ),
        ),
        actions: [
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: () => Navigator.pop(dialogCtx),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFEC4899),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
              child: const Text(
                "J'ai lu",
                style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
              ),
            ),
          ),
        ],
      ),
    );
  });
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
    DeviceOrientation.portraitDown,
  ]);
  await _initNotifications();
  runApp(const ShifuVpnApp());
}

class ShifuVpnApp extends StatelessWidget {
  const ShifuVpnApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      navigatorKey: navigatorKey,
      title: 'SHIFU VPN',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        brightness: Brightness.light,
        scaffoldBackgroundColor: const Color(0xFFFDF7FA),
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFFEC4899),
          brightness: Brightness.light,
          primary: const Color(0xFFEC4899),
          secondary: const Color(0xFF10B981),
          surface: Colors.white,
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: Colors.transparent,
          elevation: 0,
          foregroundColor: Color(0xFF1E1019),
        ),
        snackBarTheme: SnackBarThemeData(
          behavior: SnackBarBehavior.floating,
          backgroundColor: const Color(0xFF1A1221),
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          contentTextStyle: const TextStyle(color: Colors.white),
        ),
      ),
      home: const HomeScreen(),
    );
  }
}

/// Génère un ID unique d'installation (format SHIFU-XXXX-XXXX)
String _generateInstallationId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  final rnd = Random.secure();
  final part1 = List.generate(4, (_) => chars[rnd.nextInt(chars.length)]).join();
  final part2 = List.generate(4, (_) => chars[rnd.nextInt(chars.length)]).join();
  return 'SHIFU-$part1-$part2';
}

// ========== BOUCLIER ROSE PRO (LOGO WIDGET) ==========
class ShifuShield extends StatelessWidget {
  final double size;
  final bool isGlowing;
  final bool isConnected;

  const ShifuShield({
    super.key,
    this.size = 36,
    this.isGlowing = false,
    this.isConnected = false,
  });

  @override
  Widget build(BuildContext context) {
    final glowColor =
        isConnected ? const Color(0xFF10B981) : const Color(0xFFEC4899);
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        boxShadow: isGlowing
            ? [
                BoxShadow(
                  color: glowColor.withOpacity(0.45),
                  blurRadius: size * 0.45,
                  spreadRadius: 2,
                )
              ]
            : null,
      ),
      child: Center(
        child: CustomPaint(
          size: Size(size, size),
          painter: _ShifuShieldPainter(isConnected: isConnected),
        ),
      ),
    );
  }
}

class _ShifuShieldPainter extends CustomPainter {
  final bool isConnected;
  _ShifuShieldPainter({this.isConnected = false});

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final path = Path();
    path.moveTo(w * 0.5, h * 0.05);
    path.lineTo(w * 0.88, h * 0.22);
    path.cubicTo(w * 0.88, h * 0.62, w * 0.5, h * 0.88, w * 0.5, h * 0.95);
    path.cubicTo(w * 0.5, h * 0.88, w * 0.12, h * 0.62, w * 0.12, h * 0.22);
    path.close();

    final fillPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: isConnected
            ? const [Color(0xFF34D399), Color(0xFF10B981), Color(0xFF059669)]
            : const [Color(0xFFF472B6), Color(0xFFEC4899), Color(0xFFBE185D)],
      ).createShader(Rect.fromLTWH(0, 0, w, h))
      ..style = PaintingStyle.fill;

    canvas.drawPath(path, fillPaint);

    final borderPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: isConnected
            ? const [Color(0xFFA7F3D0), Color(0xFF059669)]
            : const [Color(0xFFFBCFE8), Color(0xFFEC4899)],
      ).createShader(Rect.fromLTWH(0, 0, w, h))
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.065;

    canvas.drawPath(path, borderPaint);

    final emblemPaint = Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.08
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final checkPath = Path();
    checkPath.moveTo(w * 0.35, h * 0.50);
    checkPath.lineTo(w * 0.47, h * 0.62);
    checkPath.lineTo(w * 0.68, h * 0.38);

    canvas.drawPath(checkPath, emblemPaint);
  }

  @override
  bool shouldRepaint(covariant _ShifuShieldPainter oldDelegate) =>
      oldDelegate.isConnected != isConnected;
}

// ========== LECTEUR SOCKET MONO-ÉCOUTE (SAFE POUR HANDSHAKE TCP) ==========
class _SocketStreamReader {
  final Socket socket;
  final List<int> _buffer = [];
  Completer<void>? _notify;
  bool _done = false;
  StreamSubscription<Uint8List>? _sub;

  _SocketStreamReader(this.socket) {
    _sub = socket.listen(
      (Uint8List chunk) {
        _buffer.addAll(chunk);
        _wake();
      },
      onError: (_) {
        _done = true;
        _wake();
      },
      onDone: () {
        _done = true;
        _wake();
      },
      cancelOnError: true,
    );
  }

  void _wake() {
    final c = _notify;
    _notify = null;
    if (c != null && !c.isCompleted) c.complete();
  }

  Future<bool> waitForData({Duration timeout = const Duration(seconds: 12)}) async {
    if (_buffer.isNotEmpty) return true;
    if (_done) return false;
    final c = Completer<void>();
    _notify = c;
    try {
      await c.future.timeout(timeout);
    } catch (_) {
      return _buffer.isNotEmpty;
    }
    return _buffer.isNotEmpty;
  }

  /// Attend l'arrivée d'un NOUVEAU paquet (même si le buffer contient déjà des octets).
  /// Indispensable quand le buffer contient une réponse partielle : waitForData()
  /// retournerait immédiatement true et la boucle tournerait à vide (gel de l'app).
  Future<bool> waitForMoreData(
      {Duration timeout = const Duration(seconds: 12)}) async {
    if (_done) return false;
    final c = Completer<void>();
    _notify = c;
    try {
      await c.future.timeout(timeout);
    } catch (_) {
      if (identical(_notify, c)) _notify = null;
      return false;
    }
    return !_done || _buffer.isNotEmpty;
  }

  List<int> get buffer => _buffer;
  bool get isDone => _done;

  Future<Uint8List?> readExact(int count,
      {Duration timeout = const Duration(seconds: 10)}) async {
    final deadline = DateTime.now().add(timeout);
    while (_buffer.length < count) {
      if (_done) return null;
      final remaining = deadline.difference(DateTime.now());
      if (remaining.isNegative) return null;
      final got = await waitForMoreData(timeout: remaining);
      if (!got && _buffer.length < count) return null;
    }
    final out = Uint8List.fromList(_buffer.sublist(0, count));
    _buffer.removeRange(0, count);
    return out;
  }

  Uint8List takeAllBuffered() {
    final out = Uint8List.fromList(_buffer);
    _buffer.clear();
    return out;
  }

  void attachPipeToSink(dynamic sink, VoidCallback onClosed) {
    if (_buffer.isNotEmpty) {
      try {
        sink.add(takeAllBuffered());
      } catch (_) {
        onClosed();
        return;
      }
    }
    if (_done) {
      onClosed();
      return;
    }
    _sub?.onData((Uint8List data) {
      try {
        sink.add(data);
      } catch (_) {
        onClosed();
      }
    });
    _sub?.onError((_) => onClosed());
    _sub?.onDone(onClosed);
  }

  Future<void> close() async {
    await _sub?.cancel();
    try {
      socket.destroy();
    } catch (_) {}
  }
}

// ========== MOTEUR RÉEL DARK TUNNEL (SSH + HTTP PAYLOAD + SOCKS5 + UDPGW + DNS) ==========
class SshPayloadTunnelService {
  SshPayloadTunnelService._();
  static final SshPayloadTunnelService instance = SshPayloadTunnelService._();

  ServerSocket? _bridgeServer;
  ServerSocket? _socksServer;
  SSHSocket? _sshSocket;
  SSHClient? _sshClient;
  int? localSocksPort;
  bool _loggedUdpFallback = false;
  bool _manualStop = false;
  final Set<Socket> _activeSockets = <Socket>{};

  void _track(Socket s) {
    _activeSockets.add(s);
    s.done.whenComplete(() => _activeSockets.remove(s)).catchError((_) {});
  }

  bool get isRunning => _sshClient != null && localSocksPort != null;

  /// Remplace les macros Dark Tunnel / HTTP Injector ([host], [crlf], [ua], [ssh], ...)
  static List<String> expandPayloadSegments({
    required String rawPayload,
    required String sshHost,
    required int sshPort,
  }) {
    final expanded = rawPayload
        .replaceAll('[host_port]', '$sshHost:$sshPort')
        .replaceAll('[Host_Port]', '$sshHost:$sshPort')
        .replaceAll('[ssh]', '$sshHost:$sshPort')
        .replaceAll('[SSH]', '$sshHost:$sshPort')
        .replaceAll('[host]', sshHost)
        .replaceAll('[Host]', sshHost)
        .replaceAll('[port]', sshPort.toString())
        .replaceAll('[Port]', sshPort.toString())
        .replaceAll('[protocol]', 'HTTP/1.1')
        .replaceAll('[method]', 'GET')
        .replaceAll('[netdata]', 'GET / HTTP/1.1')
        .replaceAll('[raw]', 'GET / HTTP/1.1')
        .replaceAll('[real_raw]', 'GET / HTTP/1.1')
        .replaceAll(
            '[ua]', 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36')
        .replaceAll('[crlf]', '\r\n')
        .replaceAll('[CRLF]', '\r\n')
        .replaceAll('[lf]', '\n')
        .replaceAll('[LF]', '\n')
        .replaceAll('[cr]', '\r')
        .replaceAll('[CR]', '\r');

    return expanded
        .split(RegExp(r'\[(?:split|delay_split)\]', caseSensitive: false))
        .where((s) => s.isNotEmpty)
        .toList();
  }

  Future<int> start({
    required String sshHost,
    required int sshPort,
    required int udpgwPort,
    required String sshUser,
    required String sshPass,
    required String payload,
    required Function(String) onLog,
    VoidCallback? onTunnelDropped,
  }) async {
    try {
      return await _startInternal(
        sshHost: sshHost,
        sshPort: sshPort,
        udpgwPort: udpgwPort,
        sshUser: sshUser,
        sshPass: sshPass,
        payload: payload,
        onLog: onLog,
        onTunnelDropped: onTunnelDropped,
      );
    } catch (_) {
      // Échec (timeout, mauvais mot de passe...) : libérer pont, SSH et SOCKS
      await stop();
      rethrow;
    }
  }

  Future<int> _startInternal({
    required String sshHost,
    required int sshPort,
    required int udpgwPort,
    required String sshUser,
    required String sshPass,
    required String payload,
    required Function(String) onLog,
    VoidCallback? onTunnelDropped,
  }) async {
    await stop();
    _manualStop = false;
    _loggedUdpFallback = false;

    // 1. Démarrer le pont TCP local qui injecte le Payload HTTP/WS avant le handshake SSH
    _bridgeServer = await ServerSocket.bind(InternetAddress.loopbackIPv4, 0);
    final bridgePort = _bridgeServer!.port;
    onLog("Dark Tunnel : $sshHost:$sshPort@$sshUser:${'*' * (sshPass.isEmpty ? 0 : 6)}");
    onLog("Pont HTTP-Payload prêt sur 127.0.0.1:$bridgePort");

    _bridgeServer!.listen((Socket localClient) {
      _track(localClient);
      _handleBridgeConnection(
        localClient: localClient,
        sshHost: sshHost,
        sshPort: sshPort,
        rawPayload: payload,
        onLog: onLog,
      );
    });

    // 2. Connecter dartssh2 via notre pont local (qui ouvre la socket vers sshHost:sshPort)
    onLog("Connexion SSH -> $sshHost:$sshPort@$sshUser...");
    _sshSocket = await SSHSocket.connect(
      '127.0.0.1',
      bridgePort,
      timeout: const Duration(seconds: 15),
    );

    final client = SSHClient(
      _sshSocket!,
      username: sshUser,
      onPasswordRequest: () => sshPass,
      keepAliveInterval: const Duration(seconds: 20),
    );
    _sshClient = client;

    await client.authenticated.timeout(
      const Duration(seconds: 15),
      onTimeout: () {
        throw TimeoutException("Délai d'authentification SSH dépassé");
      },
    );
    onLog("Authentification SSH réussie ($sshHost:$sshPort@$sshUser) ✓");

    // Surveiller la fermeture inopinée du tunnel SSH pour déclencher la reconnexion auto
    client.done.whenComplete(() {
      if (!_manualStop && _sshClient == client) {
        onTunnelDropped?.call();
      }
    });

    // 3. Ouvrir le serveur SOCKS5 local pour le TUN VPN + relais BadVPN UDPGW & DNS-over-TCP
    _socksServer = await ServerSocket.bind(InternetAddress.loopbackIPv4, 0);
    localSocksPort = _socksServer!.port;
    onLog(
        "Proxy SOCKS5 actif sur 127.0.0.1:$localSocksPort (UDPGW:${udpgwPort > 0 ? udpgwPort : 'DNS-TCP'})");

    _socksServer!.listen((Socket clientSock) {
      _track(clientSock);
      _handleSocks5Client(clientSock, udpgwPort, onLog);
    });

    return localSocksPort!;
  }

  /// Mesure la latence réelle (ms) à travers le tunnel SSH actif
  Future<int?> measureTunnelLatencyMs() async {
    final ssh = _sshClient;
    if (ssh == null) return null;
    final sw = Stopwatch()..start();
    try {
      final query = _buildMinimalDnsQuery('google.com');
      final resp = await _queryDnsOverTcpViaSsh(
        ssh: ssh,
        dnsQuery: query,
        serverIp: '1.1.1.1',
        timeout: const Duration(seconds: 3),
      );
      sw.stop();
      if (resp != null && resp.length >= 12) {
        return sw.elapsedMilliseconds.clamp(1, 9999);
      }
    } catch (_) {}

    // Fallback TCP direct via forwardLocal si le port 53 TCP est bloqué
    SSHForwardChannel? ch;
    try {
      final sw2 = Stopwatch()..start();
      ch = await ssh
          .forwardLocal('1.1.1.1', 443)
          .timeout(const Duration(seconds: 3));
      sw2.stop();
      return sw2.elapsedMilliseconds.clamp(1, 9999);
    } catch (_) {
      return null;
    } finally {
      try {
        ch?.close();
      } catch (_) {}
    }
  }

  /// Vérifie en arrière-plan que le tunnel SSH forwarde bien du trafic Internet réel
  Future<void> verifyInternetReachability(Function(String) onLog) async {
    final ssh = _sshClient;
    if (ssh == null) return;
    try {
      // Requête DNS minimale (A pour google.com) via TCP 53 à travers le tunnel SSH
      final query = _buildMinimalDnsQuery('google.com');
      final resp = await _queryDnsOverTcpViaSsh(
        ssh: ssh,
        dnsQuery: query,
        serverIp: '1.1.1.1',
        timeout: const Duration(seconds: 4),
      );
      if (resp != null && resp.length >= 12) {
        onLog("Trafic Internet vérifié via tunnel SSH (DNS OK) ✓");
      } else {
        onLog("Tunnel SSH ouvert (relais actif)");
      }
    } catch (_) {
      // Non-bloquant : certains serveurs bloquent 1.1.1.1:53 TCP et utilisent uniquement UDPGW/SNI
    }
  }

  Future<void> _handleBridgeConnection({
    required Socket localClient,
    required String sshHost,
    required int sshPort,
    required String rawPayload,
    required Function(String) onLog,
  }) async {
    Socket? remoteSocket;
    _SocketStreamReader? remoteReader;
    bool closed = false;

    void closeAll() {
      if (closed) return;
      closed = true;
      try {
        localClient.destroy();
      } catch (_) {}
      try {
        remoteReader?.close();
      } catch (_) {}
      try {
        remoteSocket?.destroy();
      } catch (_) {}
    }

    try {
      try {
        localClient.setOption(SocketOption.tcpNoDelay, true);
      } catch (_) {}

      remoteSocket = await Socket.connect(
        sshHost,
        sshPort,
        timeout: const Duration(seconds: 12),
      );
      _track(remoteSocket);
      try {
        remoteSocket.setOption(SocketOption.tcpNoDelay, true);
      } catch (_) {}
      remoteReader = _SocketStreamReader(remoteSocket);

      // Envoi du Payload HTTP/WebSocket si défini
      final segments = expandPayloadSegments(
        rawPayload: rawPayload,
        sshHost: sshHost,
        sshPort: sshPort,
      );

      if (segments.isNotEmpty) {
        onLog("Injection Payload Dark Tunnel (${segments.length} bloc(s))...");
        int expectedResponses = 0;
        for (int i = 0; i < segments.length; i++) {
          expectedResponses += RegExp(r'\r\n\r\n').allMatches(segments[i]).length;
          remoteSocket.add(utf8.encode(segments[i]));
          await remoteSocket.flush();
          if (i < segments.length - 1) {
            await Future.delayed(const Duration(milliseconds: 120));
          }
        }
        if (expectedResponses < 1) expectedResponses = 1;

        // Consommer proprement les réponses HTTP intermédiaires (ex: 400/403/200) jusqu'à 101 Switching Protocols ou SSH-2.0-
        final deadline = DateTime.now().add(const Duration(seconds: 12));
        bool upgraded = false;
        int responsesSeen = 0;
        while (!upgraded && DateTime.now().isBefore(deadline)) {
          if (remoteReader.buffer.isEmpty) {
            final got = await remoteReader.waitForData(
              timeout: Duration(
                milliseconds: responsesSeen < expectedResponses ? 2500 : 450,
              ),
            );
            if (!got) break;
          }

          final buf = remoteReader.buffer;

          // 1. Détection directe de la bannière SSH-2.0- n'importe où dans le flux
          final sshIdx = _indexOfAscii(buf, 'SSH-2.0-');
          if (sshIdx != -1) {
            if (sshIdx > 0) {
              final pre = latin1.decode(buf.sublist(0, sshIdx));
              final preMatches =
                  RegExp(r'HTTP/\d\.\d\s+\d+[^\r\n]*').allMatches(pre).toList();
              if (preMatches.isNotEmpty) {
                onLog("Réponse Proxy : ${preMatches.last.group(0)!.trim()}");
              }
              buf.removeRange(0, sshIdx);
            }
            upgraded = true;
            break;
          }

          // Resynchroniser si du HTML/bruit précède le prochain bloc HTTP/1.
          final firstHttpIdx = _indexOfAscii(buf, 'HTTP/1.');
          if (firstHttpIdx > 0) {
            buf.removeRange(0, firstHttpIdx);
          }

          // 2. Chercher fin d'en-tête HTTP \r\n\r\n uniquement si un en-tête HTTP est en tête
          final startsWithHttp = buf.length >= 5 &&
              latin1.decode(buf.sublist(0, 5)).toUpperCase() == 'HTTP/';
          final headerEnd = startsWithHttp ? _indexOfCrlfCrlf(buf) : -1;
          if (headerEnd != -1) {
            final headerBytes = buf.sublist(0, headerEnd);
            final headerStr = latin1.decode(headerBytes);
            final httpMatches = RegExp(r'HTTP/\d\.\d\s+(\d{3})[^\r\n]*')
                .allMatches(headerStr)
                .toList();
            final httpMatch = httpMatches.isNotEmpty ? httpMatches.last : null;
            final statusLine = httpMatch?.group(0)?.trim() ??
                headerStr.split('\r\n').first.trim();
            final statusCode = httpMatch?.group(1) ?? '';

            responsesSeen++;
            if (statusLine.isNotEmpty) {
              onLog("Réponse Proxy ($responsesSeen) : $statusLine");
            }
            buf.removeRange(0, headerEnd + 4);

            if (statusCode == '101' ||
                statusLine.toLowerCase().contains('switching protocols') ||
                statusLine.toLowerCase().contains('connection established')) {
              upgraded = true;
              break;
            }

            // Sauter un éventuel corps HTTP (Content-Length ou Chunked) avant la réponse suivante du pipeline
            int contentLen = 0;
            bool isChunked = false;
            for (final line in headerStr.split('\r\n')) {
              final lower = line.toLowerCase();
              if (lower.startsWith('content-length:')) {
                contentLen =
                    int.tryParse(line.substring('content-length:'.length).trim()) ??
                        0;
              } else if (lower.contains('transfer-encoding:') &&
                  lower.contains('chunked')) {
                isChunked = true;
              }
            }

            if (contentLen > 0 && contentLen <= 65536) {
              while (buf.length < contentLen && DateTime.now().isBefore(deadline)) {
                final gotBody = await remoteReader.waitForMoreData(
                  timeout: const Duration(milliseconds: 1200),
                );
                if (!gotBody) break;
              }
              final toRemove =
                  buf.length >= contentLen ? contentLen : buf.length;
              buf.removeRange(0, toRemove);
            } else if (isChunked) {
              final endChunkDeadline = DateTime.now().add(const Duration(seconds: 2));
              while (DateTime.now().isBefore(endChunkDeadline)) {
                final nextHttp = _indexOfAscii(buf, 'HTTP/1.');
                if (nextHttp != -1) {
                  buf.removeRange(0, nextHttp);
                  break;
                }
                final chunkEnd = _indexOfAscii(buf, '0\r\n\r\n');
                if (chunkEnd != -1) {
                  buf.removeRange(0, chunkEnd + 5);
                  break;
                }
                final gotMore = await remoteReader.waitForMoreData(
                  timeout: const Duration(milliseconds: 300),
                );
                if (!gotMore) break;
              }
            } else {
              // Si une page HTML d'erreur précède la prochaine réponse HTTP/1., resynchroniser
              final nextHttp = _indexOfAscii(buf, 'HTTP/1.');
              if (nextHttp > 0) {
                buf.removeRange(0, nextHttp);
              }
            }

            if (responsesSeen >= expectedResponses && buf.isEmpty) {
              await remoteReader.waitForData(
                timeout: const Duration(milliseconds: 250),
              );
              if (remoteReader.buffer.isEmpty) {
                upgraded = true;
                break;
              }
            }
          } else {
            final gotMore = await remoteReader.waitForMoreData(
              timeout: const Duration(milliseconds: 600),
            );
            if (!gotMore) {
              upgraded = true;
              break;
            }
          }
        }
      }

      // Flux bidirectionnel transparent vers SSHSocket
      remoteReader.attachPipeToSink(localClient, closeAll);
      localClient.listen(
        (Uint8List data) {
          try {
            remoteSocket?.add(data);
          } catch (_) {
            closeAll();
          }
        },
        onError: (_) => closeAll(),
        onDone: closeAll,
        cancelOnError: true,
      );
    } catch (e) {
      onLog("Erreur pont HTTP-Payload : $e");
      closeAll();
    }
  }

  static int _indexOfCrlfCrlf(List<int> data) {
    for (int i = 0; i <= data.length - 4; i++) {
      if (data[i] == 13 &&
          data[i + 1] == 10 &&
          data[i + 2] == 13 &&
          data[i + 3] == 10) {
        return i;
      }
    }
    return -1;
  }

  static int _indexOfAscii(List<int> data, String pattern) {
    final pat = ascii.encode(pattern);
    if (pat.isEmpty || data.length < pat.length) return -1;
    for (int i = 0; i <= data.length - pat.length; i++) {
      bool match = true;
      for (int j = 0; j < pat.length; j++) {
        if (data[i + j] != pat[j]) {
          match = false;
          break;
        }
      }
      if (match) return i;
    }
    return -1;
  }

  Future<void> _handleSocks5Client(
      Socket client, int udpgwPort, Function(String) onLog) async {
    try {
      client.setOption(SocketOption.tcpNoDelay, true);
    } catch (_) {}

    final reader = _SocketStreamReader(client);
    SSHForwardChannel? sshChannel;
    RawDatagramSocket? udpSocket;
    SSHForwardChannel? udpgwChannel;
    bool closed = false;

    void closeAll() {
      if (closed) return;
      closed = true;
      reader.close();
      try {
        sshChannel?.close();
      } catch (_) {}
      try {
        udpgwChannel?.close();
      } catch (_) {}
      try {
        udpSocket?.close();
      } catch (_) {}
    }

    try {
      // 1. SOCKS5 Greeting: [VER, NMETHODS]
      final greet = await reader.readExact(2);
      if (greet == null || greet[0] != 0x05) {
        closeAll();
        return;
      }
      final nMethods = greet[1];
      if (nMethods > 0) {
        final methods = await reader.readExact(nMethods);
        if (methods == null) {
          closeAll();
          return;
        }
      }
      client.add(Uint8List.fromList([0x05, 0x00]));

      // 2. SOCKS5 Request: [VER, CMD, RSV, ATYP]
      final req = await reader.readExact(4);
      if (req == null || req[0] != 0x05) {
        closeAll();
        return;
      }
      final cmd = req[1];
      final atyp = req[3];

      String destHost = '';
      if (atyp == 0x01) {
        final ipBytes = await reader.readExact(4);
        if (ipBytes == null) {
          closeAll();
          return;
        }
        destHost = ipBytes.join('.');
      } else if (atyp == 0x03) {
        final lenByte = await reader.readExact(1);
        if (lenByte == null) {
          closeAll();
          return;
        }
        final domainBytes = await reader.readExact(lenByte[0]);
        if (domainBytes == null) {
          closeAll();
          return;
        }
        destHost = utf8.decode(domainBytes, allowMalformed: true);
      } else if (atyp == 0x04) {
        final ip6Bytes = await reader.readExact(16);
        if (ip6Bytes == null) {
          closeAll();
          return;
        }
        destHost = InternetAddress.fromRawAddress(ip6Bytes).address;
      } else {
        closeAll();
        return;
      }

      final portBytes = await reader.readExact(2);
      if (portBytes == null) {
        closeAll();
        return;
      }
      final destPort = (portBytes[0] << 8) | portBytes[1];

      final ssh = _sshClient;
      if (ssh == null) {
        closeAll();
        return;
      }

      if (cmd == 0x01) {
        // TCP CONNECT via SSH direct-tcpip
        try {
          sshChannel = await ssh
              .forwardLocal(destHost, destPort)
              .timeout(const Duration(seconds: 12));
        } catch (_) {
          try {
            client.add(
                Uint8List.fromList([0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
          } catch (_) {}
          closeAll();
          return;
        }

        client.add(
            Uint8List.fromList([0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));

        reader.attachPipeToSink(sshChannel.sink, closeAll);
        sshChannel.stream.listen(
          (Uint8List data) {
            try {
              client.add(data);
            } catch (_) {
              closeAll();
            }
          },
          onError: (_) => closeAll(),
          onDone: closeAll,
          cancelOnError: true,
        );
      } else if (cmd == 0x03) {
        // UDP ASSOCIATE -> BadVPN udpgw sur le serveur SSH + Fallback DNS-over-TCP automatique
        udpSocket = await RawDatagramSocket.bind(InternetAddress.loopbackIPv4, 0);
        final uPort = udpSocket.port;
        client.add(Uint8List.fromList([
          0x05,
          0x00,
          0x00,
          0x01,
          127,
          0,
          0,
          1,
          (uPort >> 8) & 0xFF,
          uPort & 0xFF,
        ]));

        if (udpgwPort > 0) {
          try {
            udpgwChannel = await ssh
                .forwardLocal('127.0.0.1', udpgwPort)
                .timeout(const Duration(seconds: 6));
          } catch (_) {
            udpgwChannel = null;
            if (!_loggedUdpFallback) {
              _loggedUdpFallback = true;
              onLog(
                  "UDPGW:$udpgwPort indisponible -> relais DNS-over-TCP SSH activé ✓");
            }
          }
        }

        _bridgeUdpAssociateWithUdgpw(
          ssh: ssh,
          udpSocket: udpSocket,
          udpgwChannel: udpgwChannel,
          onClosed: closeAll,
        );
        // Maintenir le contrôle TCP ouvert jusqu'à fermeture du client SOCKS5
        reader.attachPipeToSink(_NullStreamSink(), closeAll);
      } else {
        client.add(
            Uint8List.fromList([0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
        closeAll();
      }
    } catch (_) {
      closeAll();
    }
  }

  static bool _isVirtualOrPrivateDnsIpv4(List<int> ip) {
    if (ip.length != 4) return false;
    final a = ip[0];
    final b = ip[1];
    if (a == 26 && b == 26) return true; // tun2socks / flutter_v2ray TUN gateway
    if (a == 10 || a == 127 || a == 0) return true;
    if (a == 192 && b == 168) return true;
    if (a == 172 && b >= 16 && b <= 31) return true;
    if (a == 169 && b == 254) return true;
    return false;
  }

  static Uint8List _buildMinimalDnsQuery(String domain) {
    final out = BytesBuilder();
    // Transaction ID, standard query RD=1, QDCOUNT=1
    out.add([0xAB, 0xCD, 0x01, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
    for (final label in domain.split('.')) {
      final bytes = ascii.encode(label);
      out.addByte(bytes.length);
      out.add(bytes);
    }
    out.add([0x00, 0x00, 0x01, 0x00, 0x01]); // QTYPE=A, QCLASS=IN
    return out.toBytes();
  }

  static Future<Uint8List?> _queryDnsOverTcpViaSsh({
    required SSHClient ssh,
    required Uint8List dnsQuery,
    required String serverIp,
    Duration timeout = const Duration(seconds: 5),
  }) async {
    SSHForwardChannel? ch;
    try {
      ch = await ssh.forwardLocal(serverIp, 53).timeout(timeout);
      final framed = BytesBuilder()
        ..addByte((dnsQuery.length >> 8) & 0xFF)
        ..addByte(dnsQuery.length & 0xFF)
        ..add(dnsQuery);
      ch.sink.add(framed.toBytes());

      final buf = <int>[];
      int? expectedLen;
      final completer = Completer<Uint8List?>();
      final timer = Timer(timeout, () {
        if (!completer.isCompleted) completer.complete(null);
      });

      late StreamSubscription<Uint8List> sub;
      sub = ch.stream.listen(
        (chunk) {
          buf.addAll(chunk);
          if (expectedLen == null && buf.length >= 2) {
            expectedLen = (buf[0] << 8) | buf[1];
          }
          if (expectedLen != null && buf.length >= 2 + expectedLen!) {
            timer.cancel();
            sub.cancel();
            if (!completer.isCompleted) {
              completer.complete(
                  Uint8List.fromList(buf.sublist(2, 2 + expectedLen!)));
            }
          }
        },
        onError: (_) {
          timer.cancel();
          if (!completer.isCompleted) completer.complete(null);
        },
        onDone: () {
          timer.cancel();
          if (!completer.isCompleted) completer.complete(null);
        },
      );

      final res = await completer.future;
      await sub.cancel();
      return res;
    } catch (_) {
      return null;
    } finally {
      try {
        ch?.close();
      } catch (_) {}
    }
  }

  /// Relais UDP SOCKS5 <-> BadVPN udpgw (flags corrigés: 0x00/0x08, jamais 0x01 KEEPALIVE) + secours DNS-over-TCP
  void _bridgeUdpAssociateWithUdgpw({
    required SSHClient ssh,
    required RawDatagramSocket udpSocket,
    required SSHForwardChannel? udpgwChannel,
    required VoidCallback onClosed,
  }) {
    InternetAddress? lastPeerAddr;
    int? lastPeerPort;
    final List<int> gwBuf = [];
    final Map<String, int> destToConId = {};
    final Map<int, ({int atyp, List<int> origAddr, List<int> portBytes})>
        conIdMeta = {};
    final Set<int> answeredConIds = {};
    int nextConId = 1;
    bool gwOpen = udpgwChannel != null;

    Future<void> sendDnsFallback({
      required InternetAddress peerAddr,
      required int peerPort,
      required int origAtyp,
      required List<int> origAddr,
      required List<int> portBytes,
      required List<int> upstreamIp,
      required Uint8List queryPayload,
    }) async {
      final serverIp = upstreamIp.length == 4 ? upstreamIp.join('.') : '1.1.1.1';
      Uint8List? resp = await _queryDnsOverTcpViaSsh(
        ssh: ssh,
        dnsQuery: queryPayload,
        serverIp: serverIp,
      );
      if (resp == null && serverIp != '8.8.8.8') {
        resp = await _queryDnsOverTcpViaSsh(
          ssh: ssh,
          dnsQuery: queryPayload,
          serverIp: '8.8.8.8',
        );
      }
      if (resp == null) return;
      final socksUdp = BytesBuilder()
        ..add([0x00, 0x00, 0x00])
        ..addByte(origAtyp)
        ..add(origAddr)
        ..add(portBytes)
        ..add(resp);
      try {
        udpSocket.send(socksUdp.toBytes(), peerAddr, peerPort);
      } catch (_) {}
    }

    udpSocket.listen(
      (RawSocketEvent event) {
        if (event == RawSocketEvent.read) {
          final dg = udpSocket.receive();
          if (dg == null || dg.data.length < 10) return;
          lastPeerAddr = dg.address;
          lastPeerPort = dg.port;

          // Parse SOCKS5 UDP header: [RSV(2), FRAG(1), ATYP(1), ADDR, PORT(2), PAYLOAD]
          final d = dg.data;
          if (d[2] != 0) return;
          final atyp = d[3];
          int offset = 4;
          bool isIpv6 = false;
          List<int> origAddrBytes = [];
          List<int> sendAddrBytes = [];

          if (atyp == 0x01 && d.length >= offset + 4 + 2) {
            origAddrBytes = d.sublist(offset, offset + 4);
            sendAddrBytes = List<int>.from(origAddrBytes);
            offset += 4;
          } else if (atyp == 0x04 && d.length >= offset + 16 + 2) {
            isIpv6 = true;
            origAddrBytes = d.sublist(offset, offset + 16);
            sendAddrBytes = List<int>.from(origAddrBytes);
            offset += 16;
          } else if (atyp == 0x03 && d.length >= offset + 1 + 2) {
            final dLen = d[offset];
            offset += 1;
            if (d.length < offset + dLen + 2) return;
            final domain = utf8.decode(
                d.sublist(offset, offset + dLen), allowMalformed: true);
            origAddrBytes = [dLen, ...d.sublist(offset, offset + dLen)];
            offset += dLen;
            final parsedIp = InternetAddress.tryParse(domain);
            if (parsedIp != null) {
              sendAddrBytes = parsedIp.rawAddress;
              isIpv6 = parsedIp.type == InternetAddressType.IPv6;
            } else {
              // Domaine non résolu en UDP : si DNS (port 53), utiliser 1.1.1.1
              sendAddrBytes = [1, 1, 1, 1];
            }
          } else {
            return;
          }

          final targetPortBytes = d.sublist(offset, offset + 2);
          final targetPort = (targetPortBytes[0] << 8) | targetPortBytes[1];
          offset += 2;
          final payload = Uint8List.fromList(d.sublist(offset));

          // Si requête DNS vers une IP TUN virtuelle/privée (ex: 26.26.26.2), router vers 1.1.1.1
          if (targetPort == 53 &&
              !isIpv6 &&
              _isVirtualOrPrivateDnsIpv4(sendAddrBytes)) {
            sendAddrBytes = [1, 1, 1, 1];
          }

          if (!gwOpen || udpgwChannel == null) {
            if (targetPort == 53 && lastPeerAddr != null && lastPeerPort != null) {
              sendDnsFallback(
                peerAddr: lastPeerAddr!,
                peerPort: lastPeerPort!,
                origAtyp: atyp,
                origAddr: origAddrBytes,
                portBytes: targetPortBytes,
                upstreamIp: sendAddrBytes,
                queryPayload: payload,
              );
            }
            return;
          }

          final flowKey =
              '${isIpv6 ? '6' : '4'}:${sendAddrBytes.join('.')}:$targetPort';
          final conId = destToConId.putIfAbsent(flowKey, () {
            final id = nextConId;
            nextConId = nextConId >= 65000 ? 1 : nextConId + 1;
            return id;
          });
          conIdMeta[conId] = (
            atyp: atyp,
            origAddr: origAddrBytes,
            portBytes: targetPortBytes,
          );

          // IMPORTANT BadVPN udpgw_proto.h :
          // 0x01 = KEEPALIVE (ignoré par le serveur !), 0x02 = REBIND, 0x04 = DNS, 0x08 = IPV6
          final int gwFlags = isIpv6 ? 0x08 : 0x00;

          // Format paquet BadVPN udpgw: [uint16 len LE][uint8 flags][uint16 conid LE][addr][port][payload]
          final inner = BytesBuilder()
            ..addByte(gwFlags)
            ..addByte(conId & 0xFF)
            ..addByte((conId >> 8) & 0xFF)
            ..add(sendAddrBytes)
            ..add(targetPortBytes)
            ..add(payload);
          final body = inner.toBytes();
          final pkt = BytesBuilder()
            ..addByte(body.length & 0xFF)
            ..addByte((body.length >> 8) & 0xFF)
            ..add(body);
          try {
            udpgwChannel.sink.add(pkt.toBytes());
          } catch (_) {
            gwOpen = false;
          }

          // Secours automatique si udpgw ne répond pas aux paquets DNS en 900ms
          if (targetPort == 53 &&
              !answeredConIds.contains(conId) &&
              lastPeerAddr != null &&
              lastPeerPort != null) {
            final pAddr = lastPeerAddr!;
            final pPort = lastPeerPort!;
            Future.delayed(const Duration(milliseconds: 900), () {
              if (!answeredConIds.contains(conId)) {
                sendDnsFallback(
                  peerAddr: pAddr,
                  peerPort: pPort,
                  origAtyp: atyp,
                  origAddr: origAddrBytes,
                  portBytes: targetPortBytes,
                  upstreamIp: sendAddrBytes,
                  queryPayload: payload,
                );
              }
            });
          }
        }
      },
      onError: (_) => onClosed(),
      onDone: onClosed,
    );

    udpgwChannel?.stream.listen(
      (Uint8List chunk) {
        gwBuf.addAll(chunk);
        while (gwBuf.length >= 2) {
          final len = gwBuf[0] | (gwBuf[1] << 8);
          if (gwBuf.length < 2 + len) break;
          final body = gwBuf.sublist(2, 2 + len);
          gwBuf.removeRange(0, 2 + len);

          if (body.length < 9 || lastPeerAddr == null || lastPeerPort == null) {
            continue;
          }
          final flags = body[0];
          final conId = body[1] | (body[2] << 8);
          answeredConIds.add(conId);

          final isIpv6 = (flags & 0x08) != 0;
          final addrLen = isIpv6 ? 16 : 4;
          if (body.length < 3 + addrLen + 2) continue;

          final meta = conIdMeta[conId];
          final outAtyp = meta?.atyp ?? (isIpv6 ? 0x04 : 0x01);
          final addr = meta?.origAddr ?? body.sublist(3, 3 + addrLen);
          final port = meta?.portBytes ??
              body.sublist(3 + addrLen, 3 + addrLen + 2);
          final payload = body.sublist(3 + addrLen + 2);

          final socksUdp = BytesBuilder()
            ..add([0x00, 0x00, 0x00])
            ..addByte(outAtyp)
            ..add(addr)
            ..add(port)
            ..add(payload);

          try {
            udpSocket.send(socksUdp.toBytes(), lastPeerAddr!, lastPeerPort!);
          } catch (_) {}
        }
      },
      onError: (_) {
        gwOpen = false;
      },
      onDone: () {
        gwOpen = false;
      },
    );
  }

  /// Génère la config Xray qui route tout le trafic TCP + UDP (y compris DNS) vers le SOCKS5 SSH Dark Tunnel
  String buildXraySshBridgeConfig(int socksPort) {
    // stats + policy + tag "proxy" sont indispensables pour que flutter_v2ray
    // remonte correctement upload / download / vitesses live.
    // Le tag "proxy" est celui que la plupart des builds natifs interrogent
    // (queryStats / queryAllOutboundTrafficStats).
    final configMap = {
      "log": {"loglevel": "warning"},
      "stats": {},
      "policy": {
        "levels": {
          "0": {
            "statsUserUplink": true,
            "statsUserDownlink": true,
          }
        },
        "system": {
          "statsInboundUplink": true,
          "statsInboundDownlink": true,
          "statsOutboundUplink": true,
          "statsOutboundDownlink": true,
        }
      },
      "dns": {
        "servers": ["1.1.1.1", "8.8.8.8"]
      },
      "inbounds": [
        {
          "tag": "socks-in",
          "port": 10808,
          "listen": "127.0.0.1",
          "protocol": "socks",
          "sniffing": {
            "enabled": true,
            "destOverride": ["http", "tls"]
          },
          "settings": {
            "auth": "noauth",
            "udp": true,
            "ip": "127.0.0.1"
          }
        },
        {
          "tag": "http-hotspot",
          "port": 10809,
          "listen": "127.0.0.1",
          "protocol": "http",
          "settings": {"allowTransparent": false}
        }
      ],
      "outbounds": [
        {
          "tag": "proxy",
          "protocol": "socks",
          "settings": {
            "servers": [
              {"address": "127.0.0.1", "port": socksPort}
            ]
          }
        },
        {
          "tag": "direct",
          "protocol": "freedom",
          "settings": {}
        },
        {
          "tag": "block",
          "protocol": "blackhole",
          "settings": {}
        }
      ],
      "routing": {
        "domainStrategy": "AsIs",
        "rules": [
          {
            "type": "field",
            "network": "tcp,udp",
            "outboundTag": "proxy"
          }
        ]
      }
    };
    return jsonEncode(configMap);
  }

  /// Démarre le tunnel SSH par-dessus le socket local créé par dnstt-client (SlowDNS)
  /// puis expose un proxy SOCKS5 local pour le VpnService Android (Xray TUN).
  Future<int> startSlowDns({
    required String localTunnelHost,
    required int localTunnelPort,
    required int remoteSshPort,
    required int udpgwPort,
    required String sshUser,
    required String sshPass,
    required Function(String) onLog,
    VoidCallback? onTunnelDropped,
  }) async {
    try {
      return await _startSlowDnsInternal(
        localTunnelHost: localTunnelHost,
        localTunnelPort: localTunnelPort,
        remoteSshPort: remoteSshPort,
        udpgwPort: udpgwPort,
        sshUser: sshUser,
        sshPass: sshPass,
        onLog: onLog,
        onTunnelDropped: onTunnelDropped,
      );
    } catch (_) {
      await stop();
      rethrow;
    }
  }

  Future<int> _startSlowDnsInternal({
    required String localTunnelHost,
    required int localTunnelPort,
    required int remoteSshPort,
    required int udpgwPort,
    required String sshUser,
    required String sshPass,
    required Function(String) onLog,
    VoidCallback? onTunnelDropped,
  }) async {
    await stop();
    _manualStop = false;
    _loggedUdpFallback = false;

    onLog(
        "Connexion SSH SlowDNS -> $localTunnelHost:$localTunnelPort (Port SSH cible: $remoteSshPort)...");
    _sshSocket = await SSHSocket.connect(
      localTunnelHost,
      localTunnelPort,
      timeout: const Duration(seconds: 25),
    );

    final client = SSHClient(
      _sshSocket!,
      username: sshUser,
      onPasswordRequest: () => sshPass,
      keepAliveInterval: const Duration(seconds: 20),
    );
    _sshClient = client;

    await client.authenticated.timeout(
      const Duration(seconds: 25),
      onTimeout: () {
        throw TimeoutException(
            "Délai d'authentification SSH SlowDNS dépassé");
      },
    );
    onLog("Authentification SSH SlowDNS réussie ✓");

    client.done.whenComplete(() {
      if (!_manualStop && _sshClient == client) {
        onTunnelDropped?.call();
      }
    });

    // Ouvrir le serveur SOCKS5 local pour le TUN VPN + relais UDPGW / DNS-over-TCP
    _socksServer = await ServerSocket.bind(InternetAddress.loopbackIPv4, 0);
    localSocksPort = _socksServer!.port;
    onLog("Proxy SOCKS5 SlowDNS actif sur 127.0.0.1:$localSocksPort");

    _socksServer!.listen((Socket clientSock) {
      _track(clientSock);
      _handleSocks5Client(clientSock, udpgwPort, onLog);
    });

    return localSocksPort!;
  }

  Future<void> stop() async {
    _manualStop = true;
    localSocksPort = null;
    try {
      _sshClient?.close();
    } catch (_) {}
    _sshClient = null;
    try {
      await _sshSocket?.close();
    } catch (_) {}
    _sshSocket = null;
    try {
      await _socksServer?.close();
    } catch (_) {}
    _socksServer = null;
    try {
      await _bridgeServer?.close();
    } catch (_) {}
    _bridgeServer = null;
    for (final s in _activeSockets.toList()) {
      try {
        s.destroy();
      } catch (_) {}
    }
    _activeSockets.clear();
  }
}

// ========== PONT NATIF ANDROID (METHODCHANNEL) POUR DNSTT-CLIENT (SLOWDNS) ==========
class SlowDnsNativeService {
  SlowDnsNativeService._() {
    _channel.setMethodCallHandler(_handleNativeCall);
  }

  static final SlowDnsNativeService instance = SlowDnsNativeService._();
  static const MethodChannel _channel =
      MethodChannel('com.shifu.shifu_vpn/slowdns');

  Function(String)? _logCallback;
  VoidCallback? _unexpectedStopCallback;
  int? activeLocalPort;

  Future<dynamic> _handleNativeCall(MethodCall call) async {
    if (call.method == 'onSlowDnsLog') {
      final msg = call.arguments?.toString() ?? '';
      if (msg.isNotEmpty) {
        _logCallback?.call("[SlowDNS] $msg");
      }
    } else if (call.method == 'onSlowDnsStopped') {
      activeLocalPort = null;
      _unexpectedStopCallback?.call();
    }
    return null;
  }

  /// Retourne 2222 s'il est disponible, sinon un port local libre.
  Future<int> findFreeLocalPort({int preferred = kDefaultSlowDnsLocalPort}) async {
    try {
      final s = await ServerSocket.bind(InternetAddress.loopbackIPv4, preferred);
      final p = s.port;
      await s.close();
      return p;
    } catch (_) {
      final s = await ServerSocket.bind(InternetAddress.loopbackIPv4, 0);
      final p = s.port;
      await s.close();
      return p;
    }
  }

  Future<int> start({
    required String nameserver,
    required String pubkey,
    required String resolver,
    required Function(String) onLog,
    VoidCallback? onUnexpectedStop,
    int preferredPort = kDefaultSlowDnsLocalPort,
  }) async {
    _logCallback = onLog;
    _unexpectedStopCallback = onUnexpectedStop;

    final localPort = await findFreeLocalPort(preferred: preferredPort);
    final effectiveResolver =
        resolver.trim().isEmpty ? kDefaultSlowDnsResolver : resolver.trim();

    onLog(
        "Démarrage dnstt-client (NS=$nameserver, Resolver=$effectiveResolver, Tunnel=127.0.0.1:$localPort)...");

    try {
      final res = await _channel.invokeMethod<dynamic>('startSlowDns', {
        'nameserver': nameserver.trim(),
        'pubkey': pubkey.trim(),
        'resolver': effectiveResolver,
        'localPort': localPort,
      });

      if (res is Map && res['localPort'] is int) {
        activeLocalPort = res['localPort'] as int;
      } else {
        activeLocalPort = localPort;
      }
      return activeLocalPort!;
    } on PlatformException catch (e) {
      activeLocalPort = null;
      throw Exception(e.message ?? "Erreur native SlowDNS (${e.code})");
    }
  }

  Future<void> stop() async {
    activeLocalPort = null;
    try {
      await _channel.invokeMethod('stopSlowDns');
    } catch (_) {}
  }
}

class _NullStreamSink implements StreamSink<List<int>> {
  @override
  void add(List<int> event) {}
  @override
  void addError(Object error, [StackTrace? stackTrace]) {}
  @override
  Future addStream(Stream<List<int>> stream) async {
    await stream.drain<void>();
  }

  @override
  Future close() async {}
  @override
  Future get done => Future.value();
}

// ========== HOME SCREEN ==========
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with TickerProviderStateMixin {
  late FlutterV2ray v2ray;
  late AnimationController _pulseController;
  late AnimationController _rotateController;
  late PageController _pageController;
  int _currentPageIndex = 0;

  String statut = "DÉCONNECTÉ";
  bool estConnecte = false;
  bool enCours = false;
  bool _autoReconnectActive = false;
  bool _isConnectLoopRunning = false;
  int _reconnectAttempts = 0;
  int? _lastPingMs;
  Timer? _livePingTimer;
  String modeSelectionne = kModeAutoConfig;
  bool isLocked = true;

  // Paramètres du mode SlowDNS (configurés dans la page dédiée)
  final TextEditingController _slowDnsHostCtrl = TextEditingController();
  final TextEditingController _slowDnsNsCtrl = TextEditingController();
  final TextEditingController _slowDnsPubKeyCtrl = TextEditingController();
  final TextEditingController _slowDnsResolverCtrl =
      TextEditingController(text: kDefaultSlowDnsResolver);
  final TextEditingController _slowDnsUserCtrl = TextEditingController();
  final TextEditingController _slowDnsPassCtrl = TextEditingController();
  final TextEditingController _slowDnsSshPortCtrl =
      TextEditingController(text: kDefaultSlowDnsSshPort.toString());

  DateTime? connectedAt;
  String connectionTime = "00:00";

  // Paramètres SSH - Payload (reçus uniquement depuis le Panel Admin, jamais saisis manuellement)
  String sshRemark = "";
  String sshHost = "";
  int sshPort = kDefaultSshPort;
  int udpgwPort = kDefaultUdpgwPort;
  String sshUser = "";
  String sshPass = "";
  String sshPayload = "";
  int sshLimit = kDefaultLimit;

  DateTime? lockedExpireDate;
  String profileName = "";
  bool hasConfig = false;
  int serverRevision = 0;
  String? lastServerNotice;

  String installationId = "";
  final List<String> logs = [];
  List<String> blockedApps = [];

  List<double> uploadPoints = [];
  List<double> downloadPoints = [];
  static const int maxGraphPoints = 60;
  int uploadTotal = 0;
  int downloadTotal = 0;
  double currentUpSpeed = 0;
  double currentDownSpeed = 0;
  int lastUpSession = 0;
  int lastDownSession = 0;

  String? usageKey;
  int? dataQuotaBytes; // null ou <= 0 = Datos: Ilimitado
  int consumedBytes = 0;
  bool get isQuotaExhausted =>
      dataQuotaBytes != null && dataQuotaBytes! > 0 && consumedBytes >= dataQuotaBytes!;


  // Langue & thème personnalisables
  String appLang = "fr";
  String themeId = "rose";
  Map<String, dynamic> get _theme {
    return kThemePresets.firstWhere(
      (t) => t["id"] == themeId,
      orElse: () => kThemePresets[0],
    );
  }
  String t(String key) => kLang[appLang]?[key] ?? kLang["fr"]![key] ?? key;

  String userName = "";
  bool hasUserName = false;
  String lastBroadcastId = "";
  bool hasShown200MoAlert = false;
  int lastNotified100MbThreshold = 0;
  Timer? _clockTimer;
  Timer? _broadcastPollTimer;
  Timer? _panelSyncTimer;
  Timer? _trafficUiTimer;
  bool _isPanelSuspended = false;
  bool _isSyncingPanel = false;

  static const String _panelProjectId = "intricate-mile-5v4kj";
  static const String _panelDatabaseId =
      "ai-studio-shifuvpn-3bae90a1-5be6-49ff-83b1-c3637101e8e0";
  static const String _panelApiKey =
      "AIzaSyCVE6ZByoNGhZKUwAVNQjawrANrYbrScbw";
  static const String _broadcastUrl =
      "https://raw.githubusercontent.com/meta-jeady/Versan/main/public/broadcast.json";
  static const String _updateUrl =
      "https://raw.githubusercontent.com/meta-jeady/Versan/main/public/app-update.json";
  static const int _threshold200Mo = 200 * 1024 * 1024;
  static const int _threshold100Mo = 100 * 1024 * 1024;

  static const List<List<int>> _expirationReminderTimes = [
    [5, 0],
    [12, 30],
    [14, 0],
    [20, 45],
    [22, 6],
  ];

  // Palette dynamique (thème clair + accent personnalisable)
  Color get bg => Color(_theme["bg"] as int);
  Color get card => Colors.white;
  Color get surface => Color(_theme["surface"] as int).withOpacity(0.55);
  Color get text => const Color(0xFF1E1019);
  Color get text2 => const Color(0xFF6B4C5E);
  Color get text3 => const Color(0xFF9D7A8F);
  Color get border => Color(_theme["border"] as int);
  Color get roseAccent => Color(_theme["accent"] as int);
  Color get roseDark => Color(_theme["dark"] as int);
  Color get green => const Color(0xFF10B981);
  Color get greenDark => const Color(0xFF059669);
  Color get red => const Color(0xFFF43F5E);

  Color get statusColor {
    if (estConnecte) return green;
    if (enCours) return roseAccent;
    return text3;
  }

  @override
  void initState() {
    super.initState();
    _pageController = PageController(initialPage: 0);
    _pulseController = AnimationController(
      duration: const Duration(milliseconds: 1600),
      vsync: this,
    );
    _rotateController = AnimationController(
      duration: const Duration(seconds: 2),
      vsync: this,
    );

    _clockTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (estConnecte && connectedAt != null && mounted) {
        final d = DateTime.now().difference(connectedAt!);
        setState(() {
          connectionTime =
              "${d.inMinutes.toString().padLeft(2, '0')}:${(d.inSeconds % 60).toString().padLeft(2, '0')}";
        });
      }
    });

    v2ray = FlutterV2ray(
      onStatusChanged: (status) {
        if (!mounted) return;
        final state = (status.state ?? '').toString().toUpperCase().trim();

        // Extraction robuste des compteurs (différentes versions du package)
        int sessionUp = 0;
        int sessionDown = 0;
        int nativeUpSpeed = 0;
        int nativeDownSpeed = 0;
        try {
          final dyn = status as dynamic;
          // Totaux (bytes depuis le démarrage de la session VPN)
          final u = dyn.upload ?? dyn.uploadTotal ?? dyn.uplink ?? dyn.tx;
          final d = dyn.download ?? dyn.downloadTotal ?? dyn.downlink ?? dyn.rx;
          if (u is int) {
            sessionUp = u;
          } else if (u is num) {
            sessionUp = u.toInt();
          } else if (u != null) {
            sessionUp = int.tryParse(u.toString()) ?? 0;
          }
          if (d is int) {
            sessionDown = d;
          } else if (d is num) {
            sessionDown = d.toInt();
          } else if (d != null) {
            sessionDown = int.tryParse(d.toString()) ?? 0;
          }
          // Vitesses natives (bytes/s)
          final us = dyn.uploadSpeed ?? dyn.upSpeed ?? dyn.uplinkSpeed;
          final ds = dyn.downloadSpeed ?? dyn.downSpeed ?? dyn.downlinkSpeed;
          if (us is int) {
            nativeUpSpeed = us;
          } else if (us is num) {
            nativeUpSpeed = us.toInt();
          } else if (us != null) {
            nativeUpSpeed = int.tryParse(us.toString()) ?? 0;
          }
          if (ds is int) {
            nativeDownSpeed = ds;
          } else if (ds is num) {
            nativeDownSpeed = ds.toInt();
          } else if (ds != null) {
            nativeDownSpeed = int.tryParse(ds.toString()) ?? 0;
          }
        } catch (_) {
          try {
            sessionUp = status.upload ?? 0;
            sessionDown = status.download ?? 0;
          } catch (_) {}
        }

        final bool isConnectedState = state == "CONNECTED" ||
            state == "RUNNING" ||
            (state.contains("CONNECT") &&
                !state.contains("DISCONNECT") &&
                !state.contains("CONNECTING"));

        if (isConnectedState ||
            (estConnecte &&
                state.isNotEmpty &&
                !state.contains("DISCONNECT") &&
                state != "CONNECTING")) {
          // Deltas strictement positifs depuis le dernier tick de CETTE session
          final int deltaUp =
              sessionUp >= lastUpSession ? (sessionUp - lastUpSession) : 0;
          final int deltaDown = sessionDown >= lastDownSession
              ? (sessionDown - lastDownSession)
              : 0;

          // Ne mettre à jour les baselines que si on a reçu des totaux cohérents
          if (sessionUp > 0 || sessionDown > 0 || lastUpSession == 0) {
            lastUpSession = sessionUp;
            lastDownSession = sessionDown;
          }

          // Cumul lifetime (ne repart jamais à 0 à la déconnexion)
          if (deltaUp > 0) uploadTotal += deltaUp;
          if (deltaDown > 0) downloadTotal += deltaDown;

          // Vitesse : priorité aux valeurs natives, sinon delta (approx. depuis le dernier tick)
          final double upKb =
              (nativeUpSpeed > 0 ? nativeUpSpeed : deltaUp) / 1024.0;
          final double downKb =
              (nativeDownSpeed > 0 ? nativeDownSpeed : deltaDown) / 1024.0;

          // Graphique = vitesses live (KB/s) — on ajoute toujours un point
          // pour que la courbe apparaisse dès la connexion
          if (uploadPoints.length >= maxGraphPoints) {
            uploadPoints.removeAt(0);
          }
          if (downloadPoints.length >= maxGraphPoints) {
            downloadPoints.removeAt(0);
          }
          uploadPoints.add(upKb);
          downloadPoints.add(downKb);

          // Consommation quota : persistée, ne retombe jamais à 0
          int previousConsumed = consumedBytes;
          if (usageKey != null && usageKey!.isNotEmpty) {
            final added = deltaUp + deltaDown;
            if (added > 0) {
              consumedBytes += added;
              _saveConsumedBytes();
              _checkAndNotify100MbThresholds(previousConsumed, consumedBytes);
              if (!hasShown200MoAlert &&
                  previousConsumed < _threshold200Mo &&
                  consumedBytes >= _threshold200Mo) {
                _trigger200MoAlert();
              }
            }
          }

          saveTrafficData();

          setState(() {
            currentUpSpeed = upKb;
            currentDownSpeed = downKb;

            if (statut != "CONNECTÉ") {
              addLog("→ Tunnel SHIFU VPN établi avec succès");
              statut = "CONNECTÉ";
              estConnecte = true;
              enCours = false;
              _reconnectAttempts = 0;
              connectedAt = DateTime.now();
              _pulseController.repeat(reverse: true);
              _rotateController.stop();
              showSnack(
                "SHIFU VPN connecté 🛡️",
                greenDark,
              );
              _startTrafficUiTimer();
              _startLivePingTimer();
            }
          });

          // Déconnexion auto dès que le quota est plein (mode Auto-Config uniquement)
          if (modeSelectionne == kModeAutoConfig && isQuotaExhausted) {
            _autoReconnectActive = false;
            Future.microtask(() async {
              _stopLivePingTimer();
              try {
                await v2ray.stopV2Ray();
                await SshPayloadTunnelService.instance.stop();
                await SlowDnsNativeService.instance.stop();
              } catch (_) {}
              if (mounted) {
                _stopTrafficUiTimer();
                setState(() {
                  estConnecte = false;
                  enCours = false;
                  statut = "QUOTA ÉPUISÉ";
                  currentUpSpeed = 0;
                  currentDownSpeed = 0;
                  _lastPingMs = null;
                  connectedAt = null;
                  connectionTime = "00:00";
                  _pulseController.stop();
                  _rotateController.stop();
                });
                showSnack(
                  "🚨 Quota de données épuisé. VPN déconnecté automatiquement.",
                  red,
                );
                addLog("🚨 Quota épuisé → déconnexion automatique");
              }
            });
          }
        } else if (state == "CONNECTING" || state.contains("CONNECTING")) {
          setState(() {
            statut = "CONNEXION...";
            enCours = true;
            estConnecte = false;
            _rotateController.repeat();
          });
        } else {
          // Déconnexion : si l'auto-reconnexion Dark Tunnel est active, relancer automatiquement
          _stopTrafficUiTimer();
          _stopLivePingTimer();
          if (_autoReconnectActive &&
              !(modeSelectionne == kModeAutoConfig &&
                  (isQuotaExhausted || _isPanelSuspended))) {
            final wasPreviouslyConnected = estConnecte;
            if (wasPreviouslyConnected) {
              unawaited(_stopActiveTunnel());
              addLog("🔄 Tunnel interrompu — relance automatique en cours...");
            }
            setState(() {
              statut = "CONNEXION...";
              estConnecte = false;
              enCours = true;
              currentUpSpeed = 0;
              currentDownSpeed = 0;
              _lastPingMs = null;
              connectedAt = null;
              connectionTime = "00:00";
              _pulseController.stop();
              _rotateController.repeat();
              lastUpSession = 0;
              lastDownSession = 0;
            });
            if (wasPreviouslyConnected && !_isConnectLoopRunning) {
              Future.delayed(const Duration(milliseconds: 1200), () {
                if (mounted && _autoReconnectActive && !estConnecte) {
                  _runAutoConnectLoop();
                }
              });
            }
            return;
          }

          if (estConnecte) {
            SshPayloadTunnelService.instance.stop();
            SlowDnsNativeService.instance.stop();
          }
          setState(() {
            statut = (modeSelectionne == kModeAutoConfig && isQuotaExhausted)
                ? "QUOTA ÉPUISÉ"
                : "DÉCONNECTÉ";
            estConnecte = false;
            enCours = false;
            currentUpSpeed = 0;
            currentDownSpeed = 0;
            _lastPingMs = null;
            connectedAt = null;
            connectionTime = "00:00";
            _pulseController.stop();
            _rotateController.stop();
            // Réinitialiser uniquement les compteurs de SESSION V2Ray
            lastUpSession = 0;
            lastDownSession = 0;
          });
        }
      },
    );

    initCore();
    _ensureInstallationId().then((_) {
      if (mounted) _startPanelSyncPolling();
    });
    loadTrafficData();
    loadSettingsData();
    _loadUserProfile();

    loadSavedConfig().then((_) {
      if (mounted) {
        _scheduleDailyExpirationNotification();
      }
    });

    WidgetsBinding.instance.addPostFrameCallback((_) {
      _checkForAppUpdate();
      _startBroadcastPolling();
      _showPendingNotificationDialog();
    });
  }

  @override
  void dispose() {
    _autoReconnectActive = false;
    _clockTimer?.cancel();
    _broadcastPollTimer?.cancel();
    _panelSyncTimer?.cancel();
    _trafficUiTimer?.cancel();
    _livePingTimer?.cancel();
    _pageController.dispose();
    _pulseController.dispose();
    _rotateController.dispose();
    _slowDnsHostCtrl.dispose();
    _slowDnsNsCtrl.dispose();
    _slowDnsPubKeyCtrl.dispose();
    _slowDnsResolverCtrl.dispose();
    _slowDnsUserCtrl.dispose();
    _slowDnsPassCtrl.dispose();
    _slowDnsSshPortCtrl.dispose();
    super.dispose();
  }

  void _startLivePingTimer() {
    _livePingTimer?.cancel();
    _measureAndLogLivePing();
    _livePingTimer = Timer.periodic(const Duration(seconds: 3), (_) {
      _measureAndLogLivePing();
    });
  }

  void _stopLivePingTimer() {
    _livePingTimer?.cancel();
    _livePingTimer = null;
  }

  Future<void> _measureAndLogLivePing() async {
    if (!mounted || !estConnecte) return;
    final ms = await SshPayloadTunnelService.instance.measureTunnelLatencyMs();
    if (!mounted || !estConnecte) return;
    final downStr = currentDownSpeed.toStringAsFixed(1);
    final upStr = currentUpSpeed.toStringAsFixed(1);
    if (ms != null) {
      setState(() => _lastPingMs = ms);
      addLog("Ping ${ms}ms  •  ↓ $downStr KB/s  ↑ $upStr KB/s");
    } else {
      setState(() => _lastPingMs = null);
      addLog("Ping timeout (connexion faible)  •  ↓ $downStr KB/s  ↑ $upStr KB/s");
    }
  }

  /// Garde le graphique et les vitesses vivants même si le plugin
  /// n'envoie pas de status à chaque seconde (certaines versions).
  void _startTrafficUiTimer() {
    _trafficUiTimer?.cancel();
    _trafficUiTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted || !estConnecte) return;
      // Réinjecte le dernier point connu pour que la courbe continue
      // de défiler (évite un graphique figé si le callback est rare).
      setState(() {
        if (uploadPoints.isNotEmpty || downloadPoints.isNotEmpty) {
          final lastUp = uploadPoints.isNotEmpty ? uploadPoints.last : 0.0;
          final lastDown =
              downloadPoints.isNotEmpty ? downloadPoints.last : 0.0;
          // Décroissance légère si pas de nouveau tick natif → courbe réaliste
          final decayedUp = lastUp > 0.05 ? lastUp * 0.72 : 0.0;
          final decayedDown = lastDown > 0.05 ? lastDown * 0.72 : 0.0;
          if (uploadPoints.length >= maxGraphPoints) {
            uploadPoints.removeAt(0);
          }
          if (downloadPoints.length >= maxGraphPoints) {
            downloadPoints.removeAt(0);
          }
          uploadPoints.add(decayedUp);
          downloadPoints.add(decayedDown);
          currentUpSpeed = decayedUp;
          currentDownSpeed = decayedDown;
        }
      });
    });
  }

  void _stopTrafficUiTimer() {
    _trafficUiTimer?.cancel();
    _trafficUiTimer = null;
  }

  Future<void> _loadUserProfile() async {
    final p = await SharedPreferences.getInstance();
    final name = p.getString('userName') ?? "";
    final lastId = p.getString('lastBroadcastId') ?? "";
    final shown200 = p.getBool('hasShown200MoAlert') ?? false;
    final last100 = p.getInt('lastNotified100MbThreshold') ?? 0;
    final savedLang = p.getString('appLang') ?? "fr";
    final savedTheme = p.getString('themeId') ?? "rose";
    if (mounted) {
      setState(() {
        userName = name;
        hasUserName = name.trim().isNotEmpty;
        lastBroadcastId = lastId;
        hasShown200MoAlert = shown200;
        lastNotified100MbThreshold = last100;
        appLang = (savedLang == "en") ? "en" : "fr";
        themeId = kThemePresets.any((e) => e["id"] == savedTheme)
            ? savedTheme
            : "rose";
      });
    }
  }

  Future<void> _saveLangAndTheme() async {
    final p = await SharedPreferences.getInstance();
    await p.setString('appLang', appLang);
    await p.setString('themeId', themeId);
  }

  /// Importe un token fourni par l'administrateur.
  /// Formats supportés :
  /// - SHIFU_VPN-P3LU-DSD6-GFEL (token panel lié à l'ID)
  /// - shifu://config/... | ssh://... | JSON
  Future<bool> _importAdminToken(String raw) async {
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return false;

    // Nouveau système : token opaque SHIFU_... (validation serveur)
    if (trimmed.startsWith('SHIFU_') && trimmed.length > 20) {
      final p = await SharedPreferences.getInstance();
      await p.setString('opaqueToken', trimmed);
      addLog("Token opaque enregistré — validation serveur...");

      // Appel HTTP à la Cloud Function validateToken
      try {
        final resp = await http.post(
          Uri.parse('https://us-central1-intricate-mile-5v4kj.cloudfunctions.net/validateToken'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'data': {
              'token': trimmed,
              'deviceId': installationId.isNotEmpty ? installationId : 'device-${DateTime.now().millisecondsSinceEpoch}',
            }
          }),
        );
        if (resp.statusCode == 200) {
          final body = jsonDecode(resp.body);
          final result = body['result'] as Map<String, dynamic>?;
          if (result != null && result['valid'] == true) {
            if (mounted) {
              setState(() {
                hasConfig = true;
                profileName = result['name']?.toString() ?? 'Token validé';
                // Stocker les infos de quota pour affichage
                if (result['quotaBytes'] != null) {
                  dataQuotaBytes = (result['quotaBytes'] as num).toInt();
                }
                if (result['consumedBytes'] != null) {
                  consumedBytes = (result['consumedBytes'] as num).toInt();
                }
              });
              showSnack(t("token_ok"), green);
            }
            addLog("Token validé côté serveur");
            return true;
          } else {
            addLog("Token refusé : ${result?['reason'] ?? 'inconnu'}");
            if (mounted) showSnack(t("token_bad"), red);
            return false;
          }
        } else {
          addLog("Erreur validation token (${resp.statusCode})");
        }
      } catch (e) {
        addLog("Erreur réseau validation token: $e");
      }

      // Fallback local si la fonction n'est pas encore déployée
      if (mounted) {
        setState(() {
          hasConfig = true;
          profileName = "Token importé (validation locale)";
        });
        showSnack(t("token_ok"), green);
      }
      return true;
    }

    // Token court type SHIFU_VPN-XXXX-XXXX-XXXX → active via panel / marque local (legacy)
    final shortToken = RegExp(r'^SHIFU_VPN-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$', caseSensitive: false);
    if (shortToken.hasMatch(trimmed)) {
      final p = await SharedPreferences.getInstance();
      await p.setString('adminToken', trimmed.toUpperCase());
      addLog("Token admin enregistré");
      // Tente une synchro panel immédiate
      await _syncFromVpsPanel(manual: true);
      if (mounted) {
        showSnack(t("token_ok"), green);
      }
      return true;
    }

    try {
      String? remark;
      String? host;
      int port = kDefaultSshPort;
      int udpgw = kDefaultUdpgwPort;
      String? user;
      String? pass;
      String? payload;
      int limit = kDefaultLimit;
      String? expireDate;
      int? quotaBytes;
      bool locked = true;
      String protocol = 'SSH-PAYLOAD';
      String? slowNs;
      String? slowPubkey;
      String slowResolver = kDefaultSlowDnsResolver;
      int slowSshPort = kDefaultSlowDnsSshPort;

      // shifu://config/ / xbtunnel:// / orange://  base64 JSON
      final prefixes = [
        'shifu://config/',
        'xbtunnel://config/',
        'orange://config/',
        'xv2ray://config/',
      ];
      String? b64;
      for (final pfx in prefixes) {
        if (trimmed.startsWith(pfx)) {
          b64 = trimmed.substring(pfx.length);
          break;
        }
      }
      Map<String, dynamic>? parsedMap;
      if (b64 != null) {
        var clean = b64
            .replaceFirst(RegExp(r'^(XB_|ORANGE_|TOM_)'), '')
            .replaceAll('-', '+')
            .replaceAll('_', '/');
        while (clean.length % 4 != 0) clean += '=';
        final jsonStr = utf8.decode(base64.decode(clean));
        parsedMap = json.decode(jsonStr) as Map<String, dynamic>;
      } else if (trimmed.startsWith('ssh://')) {
        // ssh://user:pass@host:port?udpgw=7300&payload=...#remark
        final uri = Uri.parse(trimmed);
        host = uri.host;
        port = uri.hasPort ? uri.port : 80;
        user = uri.userInfo.contains(':') ? uri.userInfo.split(':').first : uri.userInfo;
        pass = uri.userInfo.contains(':') ? uri.userInfo.split(':').sublist(1).join(':') : '';
        udpgw = int.tryParse(uri.queryParameters['udpgw'] ?? '') ?? kDefaultUdpgwPort;
        payload = uri.queryParameters['payload'] ?? kDefaultPayload;
        remark = uri.fragment.isNotEmpty ? Uri.decodeComponent(uri.fragment) : 'SHIFU VPN';
        locked = true;
      } else {
        // Try plain JSON
        parsedMap = json.decode(trimmed) as Map<String, dynamic>;
      }

      if (parsedMap != null) {
        final parsed = parsedMap;
        locked = parsed['locked'] != false;
        remark = (parsed['remark'] ?? parsed['name'] ?? 'SHIFU VPN').toString();
        if (parsed['sshHost'] != null) host = parsed['sshHost'].toString();
        if (parsed['host'] != null && (host == null || host!.isEmpty)) {
          host = parsed['host'].toString();
        }
        if (parsed['sshPort'] != null) port = int.tryParse('${parsed['sshPort']}') ?? port;
        if (parsed['port'] != null) port = int.tryParse('${parsed['port']}') ?? port;
        if (parsed['udpgwPort'] != null) udpgw = int.tryParse('${parsed['udpgwPort']}') ?? udpgw;
        if (parsed['sshUser'] != null) user = parsed['sshUser'].toString();
        if (parsed['user'] != null && (user == null || user!.isEmpty)) {
          user = parsed['user'].toString();
        }
        if (parsed['sshPass'] != null) pass = parsed['sshPass'].toString();
        if (parsed['pass'] != null && (pass == null || pass!.isEmpty)) {
          pass = parsed['pass'].toString();
        }
        if (parsed['payload'] != null) payload = parsed['payload'].toString();
        if (parsed['limit'] != null) limit = int.tryParse('${parsed['limit']}') ?? limit;
        if (parsed['expire_date'] != null) expireDate = parsed['expire_date'].toString();
        if (parsed['dataQuotaBytes'] != null) {
          final q = int.tryParse('${parsed['dataQuotaBytes']}');
          if (q != null && q > 0) quotaBytes = q;
        }
        final pRaw = (parsed['protocol'] ?? '').toString().toUpperCase();
        if (pRaw.contains('SLOW')) protocol = 'SLOWDNS';
        slowNs = (parsed['slowDnsNameserver'] ?? parsed['nameserver'] ?? '').toString();
        slowPubkey = (parsed['slowDnsPubkey'] ?? parsed['pubkey'] ?? '').toString();
        final res = (parsed['slowDnsResolver'] ?? parsed['resolver'] ?? '').toString();
        if (res.isNotEmpty) slowResolver = res;
        slowSshPort = int.tryParse('${parsed['slowDnsSshPort'] ?? parsed['sshPort'] ?? slowSshPort}') ??
            slowSshPort;
      }

      if (host == null || host.isEmpty || user == null || pass == null) {
        return false;
      }
      payload ??= kDefaultPayload;
      remark ??= 'SHIFU VPN';

      // SlowDNS : enregistrer la config dnstt + basculer le mode
      if (protocol == 'SLOWDNS' &&
          slowNs != null &&
          slowNs!.trim().isNotEmpty &&
          slowPubkey != null &&
          slowPubkey!.trim().isNotEmpty) {
        final p = await SharedPreferences.getInstance();
        await p.setString('vpn_mode', kModeSlowDns);
        await p.setString('slowdns_host', host);
        await p.setString('slowdns_ns', slowNs!.trim());
        await p.setString('slowdns_pubkey', slowPubkey!.trim());
        await p.setString('slowdns_resolver', slowResolver);
        await p.setString('slowdns_user', user);
        await p.setString('slowdns_pass', pass);
        await p.setInt('slowdns_ssh_port', slowSshPort);
        if (mounted) {
          setState(() {
            modeSelectionne = kModeSlowDns;
            _slowDnsHostCtrl.text = host!;
            _slowDnsNsCtrl.text = slowNs!.trim();
            _slowDnsPubKeyCtrl.text = slowPubkey!.trim();
            _slowDnsResolverCtrl.text = slowResolver;
            _slowDnsUserCtrl.text = user!;
            _slowDnsPassCtrl.text = pass!;
            _slowDnsSshPortCtrl.text = slowSshPort.toString();
            sshRemark = remark!;
            isLocked = locked;
            hasConfig = true;
            if (quotaBytes != null && quotaBytes! > 0) {
              dataQuotaBytes = quotaBytes;
            }
            if (expireDate != null && expireDate!.isNotEmpty) {
              lockedExpireDate = DateTime.tryParse(expireDate!);
            }
          });
        }
        addLog("Token SlowDNS importé (NS=${slowNs!.trim()})");
        if (mounted) showSnack(t("token_ok"), green);
        return true;
      }

      await _saveSshProfileToPrefs(
        remark: remark,
        host: host,
        port: port,
        udpgw: udpgw,
        user: user,
        pass: pass,
        payload: payload,
        limit: limit,
        locked: locked,
        expireDate: expireDate,
        quotaBytes: quotaBytes,
        usageKeyParam: installationId.isNotEmpty ? 'uk_token_$installationId' : null,
      );

      if (mounted) {
        setState(() {
          modeSelectionne = kModeAutoConfig;
          sshRemark = remark!;
          sshHost = host!;
          sshPort = port;
          udpgwPort = udpgw;
          sshUser = user!;
          sshPass = pass!;
          sshPayload = payload!;
          sshLimit = limit;
          isLocked = locked;
          hasConfig = true;
          lockedExpireDate = expireDate != null ? DateTime.tryParse(expireDate) : null;
          dataQuotaBytes = quotaBytes;
          usageKey = installationId.isNotEmpty ? 'uk_token_$installationId' : null;
          statut = "DÉCONNECTÉ";
        });
      }
      addLog("Token admin importé ($remark • $host:$port)");
      return true;
    } catch (e) {
      addLog("Échec import token : $e");
      return false;
    }
  }

  Future<void> _showImportTokenDialog() async {
    final ctrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Text(t("import_token"),
            style: TextStyle(color: text, fontWeight: FontWeight.w800)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t("import_token_hint"),
                style: TextStyle(color: text2, fontSize: 13, height: 1.4)),
            const SizedBox(height: 12),
            TextField(
              controller: ctrl,
              maxLines: 5,
              style: TextStyle(color: text, fontSize: 13),
              decoration: InputDecoration(
                hintText: "shifu://config/....",
                hintStyle: TextStyle(color: text3, fontSize: 12),
                filled: true,
                fillColor: surface,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(color: border),
                ),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(t("cancel"), style: TextStyle(color: text2)),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: roseAccent,
              foregroundColor: Colors.white,
            ),
            child: Text(t("import")),
          ),
        ],
      ),
    );
    if (ok == true) {
      final success = await _importAdminToken(ctrl.text);
      if (mounted) {
        showSnack(success ? t("token_ok") : t("token_bad"),
            success ? green : red);
      }
    }
  }

  Future<void> _showLanguageThemeDialog() async {
    String tmpLang = appLang;
    String tmpTheme = themeId;
    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          backgroundColor: card,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          title: Text("${t("language")} & ${t("theme_color")}",
              style: TextStyle(color: text, fontWeight: FontWeight.w800, fontSize: 16)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(t("language"),
                    style: TextStyle(color: text2, fontWeight: FontWeight.w700)),
                const SizedBox(height: 8),
                Row(
                  children: [
                    ChoiceChip(
                      label: Text(t("french")),
                      selected: tmpLang == "fr",
                      selectedColor: roseAccent.withOpacity(0.25),
                      onSelected: (_) => setLocal(() => tmpLang = "fr"),
                    ),
                    const SizedBox(width: 8),
                    ChoiceChip(
                      label: Text(t("english")),
                      selected: tmpLang == "en",
                      selectedColor: roseAccent.withOpacity(0.25),
                      onSelected: (_) => setLocal(() => tmpLang = "en"),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                Text(t("theme_color"),
                    style: TextStyle(color: text2, fontWeight: FontWeight.w700)),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: [
                    for (final preset in kThemePresets)
                      GestureDetector(
                        onTap: () => setLocal(() => tmpTheme = preset["id"] as String),
                        child: Container(
                          width: 42,
                          height: 42,
                          decoration: BoxDecoration(
                            color: Color(preset["accent"] as int),
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: tmpTheme == preset["id"]
                                  ? const Color(0xFF1E1019)
                                  : Colors.transparent,
                              width: 3,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Color(preset["accent"] as int).withOpacity(0.4),
                                blurRadius: 8,
                              ),
                            ],
                          ),
                          child: tmpTheme == preset["id"]
                              ? const Icon(Icons.check, color: Colors.white, size: 20)
                              : null,
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text(t("cancel"), style: TextStyle(color: text2)),
            ),
            ElevatedButton(
              onPressed: () async {
                setState(() {
                  appLang = tmpLang;
                  themeId = tmpTheme;
                });
                await _saveLangAndTheme();
                if (ctx.mounted) Navigator.pop(ctx);
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: roseAccent,
                foregroundColor: Colors.white,
              ),
              child: Text(t("save")),
            ),
          ],
        ),
      ),
    );
  }

  String get _displayName =>
      userName.trim().isEmpty ? "Client SHIFU" : userName.trim();

  Future<void> _trigger200MoAlert() async {
    if (hasShown200MoAlert) return;
    hasShown200MoAlert = true;
    final p = await SharedPreferences.getInstance();
    await p.setBool('hasShown200MoAlert', true);

    final savedName = (p.getString('userName') ?? "").trim();
    final displayName = savedName.isEmpty ? "Utilisateur" : savedName;

    String remaining = t("quota_unlimited");
    if (dataQuotaBytes != null && dataQuotaBytes! > 0) {
      final left = (dataQuotaBytes! - consumedBytes).clamp(0, dataQuotaBytes!);
      remaining = formatBytes(left);
    }

    const title = "SHIFU VPN • Consommation";
    final body =
        "Cher $displayName, vous venez de consommer 200 Mo ! Reste : $remaining.";

    await _showSystemNotification(id: 200, title: title, body: body);

    if (mounted) {
      showSnack(body, roseAccent);
      addLog("📊 Alerte 200 Mo déclenchée pour $displayName");
    }
  }

  Future<void> _showSystemNotification({
    required int id,
    required String title,
    required String body,
    String? payload,
  }) async {
    final p = await SharedPreferences.getInstance();
    final savedName = (p.getString('userName') ?? "").trim();
    final displayName = savedName.isEmpty ? "Utilisateur" : savedName;

    String finalBody = body;
    if (savedName.isNotEmpty) {
      finalBody = body.replaceAllMapped(
        RegExp(r'Cher\s+[^,]+'),
        (m) => "Cher $displayName",
      );
    }

    final String finalPayload = (payload != null && payload.startsWith('http'))
        ? payload
        : "$title|||$finalBody";

    final AndroidNotificationDetails androidDetails =
        AndroidNotificationDetails(
      'xb_tunnel_channel',
      'SHIFU VPN',
      channelDescription:
          'Notifications SHIFU VPN (expiration, quota, broadcast)',
      importance: Importance.max,
      priority: Priority.max,
      showWhen: true,
      icon: '@mipmap/ic_launcher',
      color: const Color(0xFFEC4899),
      playSound: true,
      enableVibration: true,
      autoCancel: true,
      ongoing: false,
      category: AndroidNotificationCategory.message,
      visibility: NotificationVisibility.public,
      channelShowBadge: true,
      styleInformation: BigTextStyleInformation(
        finalBody,
        contentTitle: title,
        summaryText: 'SHIFU VPN • Touchez pour lire',
      ),
    );

    final NotificationDetails details =
        NotificationDetails(android: androidDetails);

    await flutterLocalNotificationsPlugin.show(
      id,
      title,
      finalBody,
      details,
      payload: finalPayload,
    );
  }

  void _startBroadcastPolling() {
    _checkBroadcastOnce();
    _broadcastPollTimer?.cancel();
    _broadcastPollTimer = Timer.periodic(const Duration(seconds: 45), (_) {
      _checkBroadcastOnce();
    });
  }

  Future<void> _checkBroadcastOnce() async {
    try {
      final resp = await http
          .get(Uri.parse(_broadcastUrl))
          .timeout(const Duration(seconds: 8));
      if (resp.statusCode != 200) return;
      final map = jsonDecode(resp.body) as Map<String, dynamic>;
      final id = map['id']?.toString() ?? "";
      if (id.isEmpty || id == lastBroadcastId) return;

      final title = map['title']?.toString() ?? "SHIFU VPN • Info";
      final message = map['message']?.toString() ?? "";
      final actionUrl = map['actionUrl']?.toString();

      lastBroadcastId = id;
      final p = await SharedPreferences.getInstance();
      await p.setString('lastBroadcastId', id);

      await _showSystemNotification(
        id: 100 + (id.hashCode % 900),
        title: title,
        body: message.isNotEmpty
            ? message
            : "Nouveau message de diffusion SHIFU VPN",
        payload: actionUrl,
      );

      if (mounted) {
        addLog("📡 Broadcast reçu : $id");
        showSnack("$title\n$message", roseAccent);
      }
    } catch (_) {}
  }

  // ========== SYNCHRONISATION TEMPS RÉEL AVEC LE PANEL VPS ==========
  String _fsString(Map<String, dynamic> fields, String key) {
    final val = fields[key];
    if (val is Map && val['stringValue'] != null) {
      return val['stringValue'].toString();
    }
    return '';
  }

  int _fsInt(Map<String, dynamic> fields, String key) {
    final val = fields[key];
    if (val is Map) {
      if (val['integerValue'] != null) {
        return int.tryParse(val['integerValue'].toString()) ?? 0;
      }
      if (val['doubleValue'] != null) {
        final d = double.tryParse(val['doubleValue'].toString()) ?? 0.0;
        return d.round();
      }
    }
    return 0;
  }

  void _startPanelSyncPolling() {
    _syncFromVpsPanel(manual: false);
    _panelSyncTimer?.cancel();
    _panelSyncTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      _syncFromVpsPanel(manual: false);
    });
  }

  Future<void> _syncFromVpsPanel({bool manual = false}) async {
    if (installationId.isEmpty || _isSyncingPanel) return;
    _isSyncingPanel = true;
    try {
      final url = Uri.parse(
        "https://firestore.googleapis.com/v1/projects/$_panelProjectId/databases/$_panelDatabaseId/documents/vpn_clients/$installationId?key=$_panelApiKey",
      );
      final resp = await http.get(url).timeout(const Duration(seconds: 8));
      final p = await SharedPreferences.getInstance();

      if (resp.statusCode == 404) {
        final wasPanelManaged = p.getBool('isPanelManaged') ?? false;
        if (wasPanelManaged) {
          if (modeSelectionne == kModeAutoConfig &&
              (_autoReconnectActive || estConnecte || enCours)) {
            _autoReconnectActive = false;
            _stopLivePingTimer();
            _stopTrafficUiTimer();
            await _stopActiveTunnel();
          }
          await p.setBool('isPanelManaged', false);
          await p.remove('ssh_has_config');
          await p.remove('panelLastRevision');
          await p.remove('panelLastServerRevision');
          if (mounted) {
            setState(() {
              hasConfig = false;
              isLocked = true;
              sshRemark = "";
              profileName = "";
              sshHost = "";
              sshUser = "";
              sshPass = "";
              sshPayload = "";
              lockedExpireDate = null;
              dataQuotaBytes = null;
              if (modeSelectionne == kModeAutoConfig) {
                estConnecte = false;
                enCours = false;
                statut = "EN ATTENTE D'ACTIVATION";
              }
            });
          }
        }
        if (manual && mounted) {
          showSnack(
              t("send_id_to_activate").replaceAll("{id}", installationId),
              roseAccent);
        }

        return;
      }

      if (resp.statusCode != 200) {
        if (manual && mounted) {
          showSnack("Serveur Panel inaccessible (${resp.statusCode})", red);
        }
        return;
      }

      final decoded = jsonDecode(resp.body);
      if (decoded is! Map<String, dynamic> || decoded['fields'] is! Map) return;
      final fields = Map<String, dynamic>.from(decoded['fields'] as Map);

      final status = _fsString(fields, 'status');
      final clientName = _fsString(fields, 'clientName').trim();
      final remoteRemark = _fsString(fields, 'remark').trim();
      final remoteHost = _fsString(fields, 'sshHost').trim();
      final remotePort = _fsInt(fields, 'sshPort');
      final remoteUdpgw = _fsInt(fields, 'udpgwPort');
      final remoteUser = _fsString(fields, 'sshUser').trim();
      final remotePass = _fsString(fields, 'sshPass').trim();
      final remotePayload = _fsString(fields, 'payload').trim();
      final remoteLimit = _fsInt(fields, 'maxConnections');
      final quotaBytes = _fsInt(fields, 'quotaBytes');
      final expireDateStr = _fsString(fields, 'expireDate').trim();
      final remoteUsageKey = _fsString(fields, 'usageKey').trim();
      final remoteRev = _fsInt(fields, 'configRevision');
      final remoteServerRevRaw = _fsInt(fields, 'serverRevision');
      final remoteServerRev = remoteServerRevRaw > 0 ? remoteServerRevRaw : 1;
      final remoteServerNotice = _fsString(fields, 'serverNotice').trim();
      final remoteProtocol = _fsString(fields, 'protocol').trim().toUpperCase();
      final remoteSlowNs = _fsString(fields, 'slowDnsNameserver').trim();
      final remoteSlowPubkey = _fsString(fields, 'slowDnsPubkey').trim();
      final remoteSlowResolver = _fsString(fields, 'slowDnsResolver').trim();
      final remoteSlowSshPort = _fsInt(fields, 'slowDnsSshPort');
      final isSlowDnsProtocol =
          remoteProtocol.contains('SLOW') && remoteSlowNs.isNotEmpty && remoteSlowPubkey.isNotEmpty;

      if (status == 'suspended') {
        final alreadySuspended = _isPanelSuspended;
        if (modeSelectionne == kModeAutoConfig &&
            (_autoReconnectActive || estConnecte || enCours)) {
          _autoReconnectActive = false;
          _stopLivePingTimer();
          _stopTrafficUiTimer();
          await _stopActiveTunnel();
        }
        if (mounted) {
          setState(() {
            _isPanelSuspended = true;
            if (modeSelectionne == kModeAutoConfig) {
              estConnecte = false;
              enCours = false;
              statut = "SUSPENDU";
            }
          });
          if (!alreadySuspended || manual) {
            addLog("⛔ Accès VPN Auto-Config suspendu par l'administrateur");
            showSnack("⛔ Accès Auto-Config suspendu par l'administrateur.", red);
          }
        }
        return;
      }

      final lastRev = p.getInt('panelLastRevision') ?? 0;
      final lastServerRev = p.getInt('panelLastServerRevision') ?? 0;
      final prevHost = p.getString('ssh_host') ?? "";
      final prevUser = p.getString('ssh_user') ?? "";
      final prevPass = p.getString('ssh_pass') ?? "";
      final prevPayload = p.getString('ssh_payload') ?? "";

      final wasSuspended = _isPanelSuspended;
      if (_isPanelSuspended && mounted) {
        setState(() {
          _isPanelSuspended = false;
          if (!estConnecte && !enCours) statut = "DÉCONNECTÉ";
        });
      }

      if (remoteHost.isEmpty || remoteUser.isEmpty) return;

      final effectiveRemark =
          remoteRemark.isNotEmpty ? remoteRemark : kDefaultRemark;
      final effectivePort = remotePort > 0 ? remotePort : kDefaultSshPort;
      final effectiveUdpgw =
          remoteUdpgw >= 0 ? remoteUdpgw : kDefaultUdpgwPort;
      final effectivePayload =
          remotePayload.isNotEmpty ? remotePayload : kDefaultPayload;

      final bool serverCredentialsChanged = prevHost.isNotEmpty &&
          (remoteHost != prevHost ||
              remoteUser != prevUser ||
              remotePass != prevPass ||
              effectivePayload != prevPayload);
      final bool serverChanged = (lastServerRev > 0 && remoteServerRev > lastServerRev) ||
          (hasConfig && serverCredentialsChanged);

      final shouldApply = remoteRev != lastRev ||
          remoteServerRev != lastServerRev ||
          serverCredentialsChanged ||
          wasSuspended ||
          !hasConfig ||
          manual;
      if (!shouldApply) return;

      final wasTunnelRunning = estConnecte || enCours;

      await p.setBool('isPanelManaged', true);
      await p.setInt('panelLastRevision', remoteRev);
      await p.setInt('panelLastServerRevision', remoteServerRev);

      if (clientName.isNotEmpty) {
        await p.setString('userName', clientName);
        if (mounted) {
          setState(() {
            userName = clientName;
            hasUserName = true;
          });
        }
      }

      final parsedExpire =
          expireDateStr.isNotEmpty ? DateTime.tryParse(expireDateStr) : null;
      final effectiveUsageKey = remoteUsageKey.isNotEmpty
          ? remoteUsageKey
          : "uk_panel_$installationId";
      await _loadConsumedBytes(effectiveUsageKey);

      // Protocole SlowDNS provisionné par le Panel Admin
      if (isSlowDnsProtocol) {
        final slowPort =
            remoteSlowSshPort > 0 ? remoteSlowSshPort : kDefaultSlowDnsSshPort;
        final resolver = remoteSlowResolver.isNotEmpty
            ? remoteSlowResolver
            : kDefaultSlowDnsResolver;
        await p.setString('vpn_mode', kModeSlowDns);
        await p.setString('slowdns_host', remoteHost);
        await p.setString('slowdns_ns', remoteSlowNs);
        await p.setString('slowdns_pubkey', remoteSlowPubkey);
        await p.setString('slowdns_resolver', resolver);
        await p.setString('slowdns_user', remoteUser);
        await p.setString('slowdns_pass', remotePass);
        await p.setInt('slowdns_ssh_port', slowPort);
        await p.setBool('ssh_has_config', true);
        if (quotaBytes > 0) {
          await p.setInt('data_quota_bytes', quotaBytes);
        } else {
          await p.remove('data_quota_bytes');
        }
        if (parsedExpire != null) {
          await p.setString('ssh_expire_date', parsedExpire.toIso8601String());
        }
        if (mounted) {
          setState(() {
            modeSelectionne = kModeSlowDns;
            _slowDnsHostCtrl.text = remoteHost;
            _slowDnsNsCtrl.text = remoteSlowNs;
            _slowDnsPubKeyCtrl.text = remoteSlowPubkey;
            _slowDnsResolverCtrl.text = resolver;
            _slowDnsUserCtrl.text = remoteUser;
            _slowDnsPassCtrl.text = remotePass;
            _slowDnsSshPortCtrl.text = slowPort.toString();
            sshRemark = effectiveRemark;
            profileName = clientName.isNotEmpty ? clientName : effectiveRemark;
            hasConfig = true;
            isLocked = true;
            lockedExpireDate = parsedExpire;
            dataQuotaBytes = quotaBytes > 0 ? quotaBytes : null;
            serverRevision = remoteServerRev;
            if (remoteServerNotice.isNotEmpty) lastServerNotice = remoteServerNotice;
            if (!estConnecte && !enCours) statut = "DÉCONNECTÉ";
          });
        }
        addLog(
            "Panel → SlowDNS activé (NS=$remoteSlowNs • $remoteHost:$slowPort)");
        if (manual && mounted) {
          showSnack("Config SlowDNS reçue du Panel Admin.", green);
        }
        return;
      }

      // Toujours verrouillé (locked: true) — protocole SSH-Payload
      await _saveSshProfileToPrefs(
        remark: effectiveRemark,
        host: remoteHost,
        port: effectivePort,
        udpgw: effectiveUdpgw,
        user: remoteUser,
        pass: remotePass,
        payload: effectivePayload,
        limit: remoteLimit > 0 ? remoteLimit : kDefaultLimit,
        locked: true,
        expireDate: expireDateStr,
        quotaBytes: quotaBytes > 0 ? quotaBytes : null,
        usageKeyParam: effectiveUsageKey,
      );

      if (mounted) {
        setState(() {
          isLocked = true;
          hasConfig = true;
          serverRevision = remoteServerRev;
          sshRemark = effectiveRemark;
          profileName = effectiveRemark;
          sshHost = remoteHost;
          sshPort = effectivePort;
          udpgwPort = effectiveUdpgw;
          sshUser = remoteUser;
          sshPass = remotePass;
          sshPayload = effectivePayload;
          sshLimit = remoteLimit > 0 ? remoteLimit : kDefaultLimit;
          lockedExpireDate = parsedExpire;
          dataQuotaBytes = quotaBytes > 0 ? quotaBytes : null;
          usageKey = effectiveUsageKey;
          if (!wasTunnelRunning && statut == "EN ATTENTE D'ACTIVATION") {
            statut = "DÉCONNECTÉ";
          }
        });
      }

      if (parsedExpire != null) {
        await _scheduleDailyExpirationNotification();
      }

      if (serverChanged) {
        final noticeBody = remoteServerNotice.isNotEmpty
            ? remoteServerNotice
            : "Nouveau serveur SSH #$remoteServerRev activé ! Basculement automatique en cours.";
        if (mounted) {
          setState(() => lastServerNotice = noticeBody);
        }
        await _showSystemNotification(
          id: 778,
          title: "SHIFU VPN • Nouveau Serveur #$remoteServerRev",
          body: noticeBody,
        );
        if (mounted) {
          addLog("🔄 Nouveau serveur #$remoteServerRev reçu ($effectiveRemark)");
          showSnack("🔄 $noticeBody", greenDark);
        }
        // Reconnexion automatique sur le nouveau serveur si le VPN Auto-Config tournait déjà
        if (wasTunnelRunning && modeSelectionne == kModeAutoConfig) {
          addLog("🔄 Reconnexion automatique sur le nouveau serveur #$remoteServerRev...");
          _autoReconnectActive = false;
          _stopLivePingTimer();
          _stopTrafficUiTimer();
          await _stopActiveTunnel();
          if (mounted) {
            setState(() {
              estConnecte = false;
              enCours = false;
            });
          }
          await Future.delayed(const Duration(milliseconds: 650));
          if (mounted) {
            await toggle();
          }
        }
      } else if (remoteRev != lastRev) {
        final quotaText =
            quotaBytes > 0 ? formatBytes(quotaBytes) : "Ilimitado";
        await _showSystemNotification(
          id: 777,
          title: "SHIFU VPN • Compte Activé",
          body:
              "Bonjour ${clientName.isNotEmpty ? clientName : effectiveRemark}, votre accès verrouillé ($quotaText) est prêt. Touchez START.",
        );
        if (mounted) {
          addLog("☁️ Compte activé & verrouillé ($effectiveRemark • $quotaText)");
          showSnack("✅ Compte activé ($effectiveRemark). Appuyez sur START !", greenDark);
        }
      } else if (manual && mounted) {
        showSnack("Compte synchronisé (Serveur #$remoteServerRev).", greenDark);
      }
    } catch (_) {
      if (manual && mounted) {
        showSnack("Erreur réseau lors de la synchronisation.", red);
      }
    } finally {
      _isSyncingPanel = false;
    }
  }

  Future<void> _checkForAppUpdate({bool manual = false}) async {
    try {
      final resp = await http
          .get(Uri.parse(_updateUrl))
          .timeout(const Duration(seconds: 8));
      if (resp.statusCode != 200) {
        if (manual && mounted) showSnack(t("no_update"), text2);
        return;
      }
      final map = jsonDecode(resp.body) as Map<String, dynamic>;
      final remoteVersion = map['currentVersion']?.toString() ?? "";
      final force = map['forceUpdate'] == true;
      final notes = map['releaseNotes']?.toString() ?? "";
      final downloadUrl = map['downloadUrl']?.toString() ?? "";

      if (remoteVersion.isEmpty) {
        if (manual && mounted) showSnack(t("no_update"), text2);
        return;
      }

      final packageInfo = await PackageInfo.fromPlatform();
      final localVersion = packageInfo.version;

      if (_isVersionGreater(remoteVersion, localVersion)) {
        if (!mounted) return;
        showDialog(
          context: context,
          barrierDismissible: !force,
          builder: (ctx) => AlertDialog(
            backgroundColor: card,
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
            title: Text(
              t("update_available"),
              style: TextStyle(color: text, fontWeight: FontWeight.w800),
            ),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  "Version $remoteVersion (installée : $localVersion)",
                  style: TextStyle(color: text2, fontSize: 14),
                ),
                if (notes.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Text(notes,
                      style: TextStyle(color: text, fontSize: 13, height: 1.4)),
                ],
              ],
            ),
            actions: [
              if (!force)
                TextButton(
                  onPressed: () => Navigator.pop(ctx),
                  child: Text(t("later"), style: TextStyle(color: text3)),
                ),
              ElevatedButton(
                onPressed: () async {
                  Navigator.pop(ctx);
                  await _openDownloadUrl(downloadUrl);
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: roseAccent,
                  foregroundColor: Colors.white,
                ),
                child: Text(t("update_now")),
              ),
            ],
          ),
        );
      } else if (manual && mounted) {
        showSnack(t("no_update"), green);
      }
    } catch (_) {
      if (manual && mounted) showSnack(t("no_update"), text2);
    }
  }

  Future<void> _openDownloadUrl(String? rawUrl) async {
    const fallbackUrl =
        "https://github.com/meta-jeady/Versan/releases/latest";
    final url = (rawUrl != null && rawUrl.trim().isNotEmpty)
        ? rawUrl.trim()
        : fallbackUrl;
    final uri = Uri.tryParse(url);
    if (uri == null) return;
    try {
      final launched =
          await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched) {
        await launchUrl(uri, mode: LaunchMode.platformDefault);
      }
    } catch (_) {
      await Clipboard.setData(ClipboardData(text: url));
      if (mounted) {
        showSnack("Lien copié dans le presse-papier.", roseAccent);
      }
    }
  }

  bool _isVersionGreater(String remote, String local) {
    try {
      final r = remote.split('.').map((e) => int.tryParse(e) ?? 0).toList();
      final l = local.split('.').map((e) => int.tryParse(e) ?? 0).toList();
      for (int i = 0; i < 3; i++) {
        final rv = i < r.length ? r[i] : 0;
        final lv = i < l.length ? l[i] : 0;
        if (rv > lv) return true;
        if (rv < lv) return false;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  tz.TZDateTime _nextInstanceOfTime(int hour, int minute) {
    final now = tz.TZDateTime.now(tz.local);
    var scheduled = tz.TZDateTime(
      tz.local,
      now.year,
      now.month,
      now.day,
      hour,
      minute,
    );
    if (scheduled.isBefore(now) || scheduled.isAtSameMomentAs(now)) {
      scheduled = scheduled.add(const Duration(days: 1));
    }
    return scheduled;
  }

  Future<Map<String, String>> _buildExpirationMessage() async {
    final expire = lockedExpireDate!;
    final now = DateTime.now();
    final daysLeft = expire.difference(now).inDays;
    final dateStr =
        "${expire.day.toString().padLeft(2, '0')}/${expire.month.toString().padLeft(2, '0')}/${expire.year}";

    final p = await SharedPreferences.getInstance();
    final savedName = (p.getString('userName') ?? "").trim();
    final displayName = savedName.isEmpty ? "Utilisateur" : savedName;

    const title = "SHIFU VPN • Expiration";
    final body =
        "Cher $displayName, votre compte SSH SHIFU VPN expire le $dateStr (dans $daysLeft jour${daysLeft > 1 ? 's' : ''}).";
    return {"title": title, "body": body};
  }

  Future<void> _scheduleDailyExpirationNotification() async {
    if (lockedExpireDate == null) return;

    final expire = lockedExpireDate!;
    final now = DateTime.now();
    if (expire.isBefore(now)) {
      for (int i = 0; i < _expirationReminderTimes.length; i++) {
        await flutterLocalNotificationsPlugin.cancel(60 + i);
      }
      return;
    }

    final msg = await _buildExpirationMessage();
    final title = msg["title"]!;
    final body = msg["body"]!;

    final p = await SharedPreferences.getInstance();
    final lastDay = p.getString('lastExpirationNotifDay') ?? "";
    final today = "${now.year}-${now.month}-${now.day}";
    if (lastDay != today) {
      await p.setString('lastExpirationNotifDay', today);
      await _showSystemNotification(id: 50, title: title, body: body);
    }

    final androidDetails = AndroidNotificationDetails(
      'xb_tunnel_channel',
      'SHIFU VPN',
      channelDescription:
          'Notifications SHIFU VPN (expiration, quota, broadcast)',
      importance: Importance.max,
      priority: Priority.max,
      icon: '@mipmap/ic_launcher',
      color: const Color(0xFFEC4899),
      playSound: true,
      enableVibration: true,
      autoCancel: true,
      styleInformation: BigTextStyleInformation(
        body,
        contentTitle: title,
        summaryText: 'SHIFU VPN • Touchez pour lire',
      ),
    );
    final details = NotificationDetails(android: androidDetails);
    final payload = "$title|||$body";

    for (int i = 0; i < _expirationReminderTimes.length; i++) {
      final hour = _expirationReminderTimes[i][0];
      final minute = _expirationReminderTimes[i][1];
      final scheduledDate = _nextInstanceOfTime(hour, minute);
      final notifId = 60 + i;
      try {
        await flutterLocalNotificationsPlugin.cancel(notifId);
        await flutterLocalNotificationsPlugin.zonedSchedule(
          notifId,
          title,
          body,
          scheduledDate,
          details,
          androidScheduleMode: AndroidScheduleMode.exactAllowWhileIdle,
          uiLocalNotificationDateInterpretation:
              UILocalNotificationDateInterpretation.absoluteTime,
          matchDateTimeComponents: DateTimeComponents.time,
          payload: payload,
        );
      } catch (_) {}
    }
  }

  Future<void> _checkAndNotify100MbThresholds(
      int previousBytes, int currentBytes) async {
    final prevThreshold = previousBytes ~/ _threshold100Mo;
    final currThreshold = currentBytes ~/ _threshold100Mo;
    if (currThreshold <= prevThreshold) return;
    if (currThreshold <= lastNotified100MbThreshold) return;

    for (int t = prevThreshold + 1; t <= currThreshold; t++) {
      if (t <= lastNotified100MbThreshold) continue;
      final consumedMb = t * 100;
      final p = await SharedPreferences.getInstance();
      final savedName = (p.getString('userName') ?? "").trim();
      final displayName = savedName.isEmpty ? "Utilisateur" : savedName;

      String remainingInfo = "";
      if (dataQuotaBytes != null && dataQuotaBytes! > 0) {
        final left =
            (dataQuotaBytes! - currentBytes).clamp(0, dataQuotaBytes!);
        remainingInfo = " Il vous reste ${formatBytes(left)}.";
      }

      const title = "SHIFU VPN • Consommation";
      final body =
          "Cher $displayName, vous venez de consommer $consumedMb Mo.$remainingInfo";

      await _showSystemNotification(
        id: 300 + (t % 100),
        title: title,
        body: body,
      );

      lastNotified100MbThreshold = t;
      await p.setInt('lastNotified100MbThreshold', t);

      if (mounted) {
        addLog("📊 Alerte $consumedMb Mo déclenchée pour $displayName");
        showSnack(body, roseAccent);
      }
    }
  }

  void _showWelcomeDialog({bool canDismissForever = false}) {
    bool dontShowAgain = false;
    showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          backgroundColor: card,
          surfaceTintColor: Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(24),
            side: BorderSide(color: border),
          ),
          contentPadding: const EdgeInsets.fromLTRB(24, 24, 24, 16),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const ShifuShield(size: 56, isGlowing: true),
                const SizedBox(height: 14),
                Text(
                  "SHIFU VPN",
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                    color: text,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  t("powered_by"),
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: roseAccent,
                  ),
                ),
                const SizedBox(height: 16),

                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: surface,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        appLang == "en" ? "How it works" : "Fonctionnement automatique",
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w800,
                          color: text,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        appLang == "en"
                            ? "1. Copy your unique ID ($installationId) and send it to the administrator."
                            : "1. Importez le token opaque fourni par votre revendeur ou administrateur.",
                        style:
                            TextStyle(fontSize: 12, height: 1.4, color: text2),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        appLang == "en"
                            ? "2. Your locked configuration is received automatically (server updated in real time)."
                            : "2. Votre configuration verrouillée est reçue automatiquement (serveur mis à jour en temps réel).",
                        style:
                            TextStyle(fontSize: 12, height: 1.4, color: text2),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        appLang == "en"
                            ? "3. Simply press START to activate the VPN tunnel."
                            : "3. Appuyez simplement sur START pour activer le tunnel VPN.",
                        style:
                            TextStyle(fontSize: 12, height: 1.4, color: text2),
                      ),

                    ],
                  ),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: TextButton.icon(
                        onPressed: () async {
                          const url = "https://wa.me/237654145540";
                          final uri = Uri.parse(url);
                          try {
                            await launchUrl(uri,
                                mode: LaunchMode.externalApplication);
                          } catch (_) {
                            await Clipboard.setData(
                                const ClipboardData(text: "+237654145540"));
                            if (mounted) {
                              showSnack("Numéro DEV copié : +237654145540", roseAccent);
                            }
                          }
                        },
                        icon: const Icon(Icons.support_agent_rounded,
                            size: 17, color: Color(0xFF059669)),
                        label: const Text(
                          "Support DEV",
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF059669),
                          ),
                        ),
                        style: TextButton.styleFrom(
                          backgroundColor:
                              const Color(0xFF10B981).withOpacity(0.10),
                          padding: const EdgeInsets.symmetric(vertical: 11),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextButton.icon(
                        onPressed: () {
                          Navigator.pop(ctx);
                          _openWhatsAppGroup();
                        },
                        icon: const Icon(Icons.groups_rounded,
                            size: 17, color: Color(0xFF059669)),
                        label: const Text(
                          "Communauté",
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF059669),
                          ),
                        ),
                        style: TextButton.styleFrom(
                          backgroundColor: surface,
                          padding: const EdgeInsets.symmetric(vertical: 11),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
                if (canDismissForever) ...[
                  const SizedBox(height: 10),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Checkbox(
                        value: dontShowAgain,
                        activeColor: roseAccent,
                        onChanged: (v) {
                          setDialogState(() => dontShowAgain = v ?? false);
                        },
                      ),
                      Text(
                        "Ne plus afficher au démarrage",
                        style: TextStyle(fontSize: 11.5, color: text3),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
          actionsAlignment: MainAxisAlignment.center,
          actionsPadding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
          actions: [
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () async {
                  if (dontShowAgain) {
                    final p = await SharedPreferences.getInstance();
                    await p.setBool('xb_welcome_seen', true);
                  }
                  Navigator.pop(ctx);
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: roseAccent,
                  foregroundColor: Colors.white,
                  elevation: 0,
                  padding: const EdgeInsets.symmetric(vertical: 13),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
                child: const Text(
                  "Commencer",
                  style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showAboutDialog() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: card,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(24),
          side: BorderSide(color: border),
        ),
        contentPadding: const EdgeInsets.fromLTRB(22, 22, 22, 14),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const ShifuShield(size: 58, isGlowing: true),
              const SizedBox(height: 12),
              Text(
                "SHIFU VPN",
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w900,
                  color: text,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                "Version 1.0.0",
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w700,
                  color: roseAccent,
                ),
              ),
              const SizedBox(height: 14),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: surface,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: border),
                ),
                child: Text(
                  t("about_body"),
                  style: TextStyle(
                    fontSize: 12,
                    height: 1.48,
                    color: text2,
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: card,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: roseAccent.withOpacity(0.35)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      "DÉVELOPPEUR & SUPPORT OFFICIEL",
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.6,
                        color: roseAccent,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Icon(Icons.code_rounded, size: 17, color: roseAccent),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            t("dev_name"),
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w800,
                              color: text,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    InkWell(
                      onTap: () async {
                        final uri = Uri.parse("https://wa.me/237654145540");
                        try {
                          await launchUrl(uri,
                              mode: LaunchMode.externalApplication);
                        } catch (_) {
                          await Clipboard.setData(
                              const ClipboardData(text: "+237654145540"));
                          if (mounted) {
                            showSnack("Numéro copié : +237654145540", green);
                          }
                        }
                      },
                      borderRadius: BorderRadius.circular(8),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          children: [
                            const Icon(Icons.phone_rounded,
                                size: 17, color: Color(0xFF10B981)),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                "Numéro : +237654145540",
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: text,
                                ),
                              ),
                            ),
                            Icon(Icons.open_in_new_rounded,
                                size: 14, color: text3),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 6),
                    InkWell(
                      onTap: () async {
                        final uri = Uri.parse("https://t.me/SHIFU_VPN2");
                        try {
                          await launchUrl(uri,
                              mode: LaunchMode.externalApplication);
                        } catch (_) {
                          await Clipboard.setData(
                              const ClipboardData(text: "https://t.me/SHIFU_VPN2"));
                          if (mounted) {
                            showSnack("Telegram copié : t.me/SHIFU_VPN2", roseAccent);
                          }
                        }
                      },
                      borderRadius: BorderRadius.circular(8),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 4),
                        child: Row(
                          children: [
                            const Icon(Icons.send_rounded,
                                size: 17, color: Color(0xFF0EA5E9)),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                "Telegram : t.me/SHIFU_VPN2",
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: text,
                                ),
                              ),
                            ),
                            Icon(Icons.open_in_new_rounded,
                                size: 14, color: text3),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        actionsPadding: const EdgeInsets.fromLTRB(22, 0, 22, 18),
        actions: [
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: () => Navigator.pop(ctx),
              style: ElevatedButton.styleFrom(
                backgroundColor: roseAccent,
                foregroundColor: Colors.white,
                elevation: 0,
                padding: const EdgeInsets.symmetric(vertical: 12),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              child: const Text(
                "Fermer",
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _ensureInstallationId() async {
    final p = await SharedPreferences.getInstance();
    String? id = p.getString('installationId');
    if (id == null || id.isEmpty) {
      id = _generateInstallationId();
      await p.setString('installationId', id);
      addLog("Nouvel identifiant SHIFU VPN généré : $id");
    } else if (id.startsWith('XB-')) {
      // Migration ancien préfixe XB → SHIFU
      id = 'SHIFU-${id.substring(3)}';
      await p.setString('installationId', id);
    }
    if (mounted) {
      setState(() => installationId = id!);
    }
  }

  void showSnack(String msg, Color color) {
    ScaffoldMessenger.of(context).hideCurrentSnackBar();
    final isSuccess = color == green || color == greenDark;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            Icon(
              isSuccess ? Icons.check_circle_rounded : Icons.info_outline_rounded,
              color: color,
              size: 20,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                msg,
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: isSuccess ? const Color(0xFFA7F3D0) : Colors.white,
                ),
              ),
            ),
          ],
        ),
        backgroundColor:
            isSuccess ? const Color(0xFF064E3B) : const Color(0xFF1A1221),
        behavior: SnackBarBehavior.floating,
        margin: const EdgeInsets.all(16),
        duration: Duration(seconds: msg.length > 40 ? 4 : 2),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: color.withOpacity(0.45), width: 1),
        ),
      ),
    );
  }

  void addDataPoint(List<double> list, double value) {
    setState(() {
      list.add(value);
      if (list.length > maxGraphPoints) list.removeAt(0);
    });
  }

  Future<void> saveTrafficData() async {
    final p = await SharedPreferences.getInstance();
    await p.setInt('uploadTotal', uploadTotal);
    await p.setInt('downloadTotal', downloadTotal);
  }

  Future<void> loadTrafficData() async {
    final p = await SharedPreferences.getInstance();
    setState(() {
      uploadTotal = p.getInt('uploadTotal') ?? 0;
      downloadTotal = p.getInt('downloadTotal') ?? 0;
      // lastUp/DownSession = compteurs de la session V2Ray en cours (partent de 0)
      // NE PAS les initialiser avec les totaux lifetime, sinon les deltas deviennent négatifs
      // et les vitesses / la consommation restent bloqués à 0.
      lastUpSession = 0;
      lastDownSession = 0;
    });
  }

  Future<void> loadSettingsData() async {
    final p = await SharedPreferences.getInstance();
    setState(() => blockedApps = p.getStringList('blockedApps') ?? []);
  }

  String formatBytes(int bytes) {
    if (bytes < 1024) return "$bytes B";
    if (bytes < 1024 * 1024) return "${(bytes / 1024).toStringAsFixed(1)} KB";
    if (bytes < 1024 * 1024 * 1024) {
      return "${(bytes / 1024 / 1024).toStringAsFixed(2)} MB";
    }
    return "${(bytes / 1024 / 1024 / 1024).toStringAsFixed(2)} GB";
  }

  String _usageStorageKey(String key) => 'xb_usage_$key';

  Future<void> _saveConsumedBytes() async {
    if (usageKey == null || usageKey!.isEmpty) return;
    final p = await SharedPreferences.getInstance();
    await p.setInt(_usageStorageKey(usageKey!), consumedBytes);
  }

  Future<void> _loadConsumedBytes(String key) async {
    final p = await SharedPreferences.getInstance();
    final saved = p.getInt(_usageStorageKey(key)) ?? 0;
    final existingThreshold = p.getInt('lastNotified100MbThreshold') ?? 0;
    final computedThreshold = saved ~/ _threshold100Mo;
    final syncedThreshold =
        existingThreshold > computedThreshold ? existingThreshold : computedThreshold;
    if (mounted) {
      setState(() {
        usageKey = key;
        consumedBytes = saved;
        lastNotified100MbThreshold = syncedThreshold;
      });
    }
  }

  double get quotaProgress {
    if (dataQuotaBytes == null || dataQuotaBytes! <= 0) return 0.0;
    return (consumedBytes / dataQuotaBytes!).clamp(0.0, 1.0);
  }

  Future<void> initCore() async {
    addLog("Initialisation SHIFU VPN Core...");
    await v2ray.initializeV2Ray();
    try {
      final v = await v2ray.getCoreVersion();
      addLog("Noyau TUN opérationnel (v$v)");
    } catch (e) {
      addLog("Core: $e");
    }
  }


  Future<void> _saveSshProfileToPrefs({
    required String remark,
    required String host,
    required int port,
    required int udpgw,
    required String user,
    required String pass,
    required String payload,
    required int limit,
    required bool locked,
    String? expireDate,
    int? quotaBytes,
    String? usageKeyParam,
  }) async {
    final p = await SharedPreferences.getInstance();
    await p.setBool('ssh_has_config', true);
    await p.setBool('isLocked', locked);
    await p.setString('ssh_remark', remark);
    await p.setString('ssh_host', host);
    await p.setInt('ssh_port', port);
    await p.setInt('ssh_udpgw', udpgw);
    await p.setString('ssh_user', user);
    await p.setString('ssh_pass', pass);
    await p.setString('ssh_payload', payload);
    await p.setInt('ssh_limit', limit);

    if (expireDate != null && expireDate.isNotEmpty) {
      await p.setString('lockedExpireDate', expireDate);
    } else {
      await p.remove('lockedExpireDate');
    }
    if (quotaBytes != null && quotaBytes > 0) {
      await p.setInt('lockedQuotaBytes', quotaBytes);
    } else {
      await p.remove('lockedQuotaBytes');
    }
    if (usageKeyParam != null && usageKeyParam.isNotEmpty) {
      await p.setString('lockedUsageKey', usageKeyParam);
    } else {
      await p.remove('lockedUsageKey');
    }
  }

  Future<void> _saveSlowDnsConfigToPrefs() async {
    final p = await SharedPreferences.getInstance();
    await p.setString('vpn_mode', modeSelectionne);
    await p.setString('slowdns_host', _slowDnsHostCtrl.text.trim());
    await p.setString('slowdns_ns', _slowDnsNsCtrl.text.trim());
    await p.setString('slowdns_pubkey', _slowDnsPubKeyCtrl.text.trim());
    await p.setString(
      'slowdns_resolver',
      _slowDnsResolverCtrl.text.trim().isEmpty
          ? kDefaultSlowDnsResolver
          : _slowDnsResolverCtrl.text.trim(),
    );
    await p.setString('slowdns_user', _slowDnsUserCtrl.text.trim());
    await p.setString('slowdns_pass', _slowDnsPassCtrl.text);
    final port = int.tryParse(_slowDnsSshPortCtrl.text.trim()) ??
        kDefaultSlowDnsSshPort;
    await p.setInt('slowdns_ssh_port', port);
  }

  Future<void> _switchMode(String nextMode) async {
    if (modeSelectionne == nextMode) return;
    if (estConnecte || enCours) {
      showSnack(
          "Déconnectez d'abord le tunnel VPN avant de changer de mode.", red);
      return;
    }
    setState(() {
      modeSelectionne = nextMode;
      if (nextMode == kModeSlowDns && statut == "EN ATTENTE D'ACTIVATION") {
        statut = "DÉCONNECTÉ";
      } else if (nextMode == kModeAutoConfig && !hasConfig) {
        statut = "EN ATTENTE D'ACTIVATION";
      }
    });
    final p = await SharedPreferences.getInstance();
    await p.setString('vpn_mode', nextMode);
    addLog("Mode de connexion sélectionné : $nextMode");
  }

  Future<void> loadSavedConfig() async {
    final p = await SharedPreferences.getInstance();
    final savedMode = p.getString('vpn_mode');
    if (savedMode == kModeSlowDns || savedMode == kModeAutoConfig) {
      modeSelectionne = savedMode!;
    }
    _slowDnsHostCtrl.text = p.getString('slowdns_host') ?? '';
    _slowDnsNsCtrl.text = p.getString('slowdns_ns') ?? '';
    _slowDnsPubKeyCtrl.text = p.getString('slowdns_pubkey') ?? '';
    _slowDnsResolverCtrl.text =
        p.getString('slowdns_resolver') ?? kDefaultSlowDnsResolver;
    _slowDnsUserCtrl.text = p.getString('slowdns_user') ?? '';
    _slowDnsPassCtrl.text = p.getString('slowdns_pass') ?? '';
    _slowDnsSshPortCtrl.text =
        (p.getInt('slowdns_ssh_port') ?? kDefaultSlowDnsSshPort).toString();

    final hasSaved = p.getBool('ssh_has_config') ?? false;
    final savedServerRev = p.getInt('panelLastServerRevision') ?? 1;

    if (!hasSaved) {
      setState(() {
        isLocked = true;
        hasConfig = false;
        serverRevision = 0;
        sshRemark = "";
        profileName = "";
        sshHost = "";
        sshPort = kDefaultSshPort;
        udpgwPort = kDefaultUdpgwPort;
        sshUser = "";
        sshPass = "";
        sshPayload = "";
        sshLimit = kDefaultLimit;
        lockedExpireDate = null;
        dataQuotaBytes = null;
        statut = modeSelectionne == kModeSlowDns
            ? "DÉCONNECTÉ"
            : "EN ATTENTE D'ACTIVATION";
      });
      addLog(modeSelectionne == kModeSlowDns
          ? "Application prête — Mode SlowDNS sélectionné"
          : "Application prête — En attente d'activation depuis le Panel Admin");
      return;
    }

    final expStr = p.getString('lockedExpireDate');
    final savedQuota = p.getInt('lockedQuotaBytes');
    final savedUsageKey = p.getString('lockedUsageKey');

    final effectiveKey = (savedUsageKey != null && savedUsageKey.isNotEmpty)
        ? savedUsageKey
        : (installationId.isNotEmpty ? "uk_panel_$installationId" : null);

    setState(() {
      isLocked = true;
      hasConfig = true;
      serverRevision = savedServerRev;
      sshRemark = p.getString('ssh_remark') ?? kDefaultRemark;
      profileName = sshRemark;
      sshHost = p.getString('ssh_host') ?? "";
      sshPort = p.getInt('ssh_port') ?? kDefaultSshPort;
      udpgwPort = p.getInt('ssh_udpgw') ?? kDefaultUdpgwPort;
      sshUser = p.getString('ssh_user') ?? "";
      sshPass = p.getString('ssh_pass') ?? "";
      sshPayload = p.getString('ssh_payload') ?? "";
      sshLimit = p.getInt('ssh_limit') ?? kDefaultLimit;
      lockedExpireDate = expStr != null ? DateTime.tryParse(expStr) : null;
      dataQuotaBytes = (savedQuota != null && savedQuota > 0) ? savedQuota : null;
      usageKey = effectiveKey;
    });

    if (effectiveKey != null && effectiveKey.isNotEmpty) {
      await _loadConsumedBytes(effectiveKey);
    }
    addLog("Profil VPN verrouillé chargé : $sshRemark (Serveur #$serverRevision)");
  }

  void addLog(String msg) {
    String safe = msg;
    if (sshHost.isNotEmpty) safe = safe.replaceAll(sshHost, "*******");
    if (sshUser.isNotEmpty) safe = safe.replaceAll(sshUser, "*******");
    if (sshPass.isNotEmpty) safe = safe.replaceAll(sshPass, "*******");
    final sdUser = _slowDnsUserCtrl.text.trim();
    final sdPass = _slowDnsPassCtrl.text;
    if (sdUser.isNotEmpty) safe = safe.replaceAll(sdUser, "*******");
    if (sdPass.isNotEmpty) safe = safe.replaceAll(sdPass, "*******");
    // Masquer infos techniques (protocole / serveur) côté client
    final lower = safe.toLowerCase();
    final sensitive = lower.contains('ssh') ||
        lower.contains('payload') ||
        lower.contains('slowdns') ||
        lower.contains('dnstt') ||
        lower.contains('vless') ||
        lower.contains('vmess') ||
        lower.contains('trojan') ||
        lower.contains('socks') ||
        lower.contains('udpgw') ||
        lower.contains('tun2socks') ||
        lower.contains('host=') ||
        lower.contains('serveur #') ||
        lower.contains('server #') ||
        lower.contains('auto-config') ||
        lower.contains('pubkey') ||
        RegExp(r'\bport\s*[:=]?\s*\d+').hasMatch(lower);
    if (sensitive) {
      final keep = lower.contains('token') ||
          lower.contains('activation') ||
          lower.contains('attente') ||
          lower.contains('id ') ||
          lower.contains('quota') ||
          lower.contains('expir');
      if (!keep) {
        if (estConnecte) {
          safe = "Connexion active";
        } else if (enCours) {
          safe = "Connexion en cours...";
        } else {
          safe = "Événement réseau";
        }
      }
    }
    final ts = DateTime.now();
    final line =
        "[${ts.hour.toString().padLeft(2, '0')}:${ts.minute.toString().padLeft(2, '0')}:${ts.second.toString().padLeft(2, '0')}] $safe";
    if (mounted) {
      setState(() {
        logs.insert(0, line);
        if (logs.length > 200) logs.removeLast();
      });
    }
  }

  Future<void> _stopActiveTunnel() async {
    try {
      await v2ray.stopV2Ray();
    } catch (_) {}
    try {
      await SshPayloadTunnelService.instance.stop();
    } catch (_) {}
    try {
      await SlowDnsNativeService.instance.stop();
    } catch (_) {}
  }

  /// Démarre ou arrête le vrai tunnel VPN Android (avec recherche & reconnexion auto style Dark Tunnel)
  Future<void> toggle() async {
    if (_autoReconnectActive || estConnecte || enCours) {
      addLog("Arrêt manuel du tunnel SHIFU VPN ($modeSelectionne)...");
      _autoReconnectActive = false;
      _reconnectAttempts = 0;
      _stopLivePingTimer();
      _stopTrafficUiTimer();
      await _stopActiveTunnel();
      // IMPORTANT : on ne touche PAS à consumedBytes ni à la barre de quota
      setState(() {
        estConnecte = false;
        enCours = false;
        statut = (modeSelectionne == kModeAutoConfig && isQuotaExhausted)
            ? "QUOTA ÉPUISÉ"
            : "DÉCONNECTÉ";
        currentUpSpeed = 0;
        currentDownSpeed = 0;
        _lastPingMs = null;
        connectedAt = null;
        connectionTime = "00:00";
        lastUpSession = 0;
        lastDownSession = 0;
        _pulseController.stop();
        _rotateController.stop();
      });
      addLog(
          "Déconnecté - Consommé : ${formatBytes(consumedBytes)} • Session lifetime : ${formatBytes(uploadTotal + downloadTotal)}");
      return;
    }

    // ========== VALIDATION INITIALE SELON LE MODE ==========
    if (modeSelectionne == kModeSlowDns) {
      final sdHost = _slowDnsHostCtrl.text.trim();
      final ns = _slowDnsNsCtrl.text.trim();
      final pubkey = _slowDnsPubKeyCtrl.text.trim();
      final sdUser = _slowDnsUserCtrl.text.trim();
      final sdPass = _slowDnsPassCtrl.text;
      final sdPort = int.tryParse(_slowDnsSshPortCtrl.text.trim()) ??
          kDefaultSlowDnsSshPort;

      if (sdHost.isEmpty ||
          ns.isEmpty ||
          pubkey.isEmpty ||
          sdUser.isEmpty ||
          sdPass.isEmpty ||
          sdPort < 1 ||
          sdPort > 65535) {
        showSnack(
          "Configurez d'abord vos paramètres SlowDNS avant de démarrer.",
          roseAccent,
        );
        await _openSlowDnsConfigPage();
        return;
      }
      await _saveSlowDnsConfigToPrefs();
    } else {
      if (_isPanelSuspended) {
        addLog("Connexion bloquée : accès suspendu par le Panel Admin");
        setState(() => statut = "SUSPENDU");
        showSnack("⛔ Accès suspendu depuis le Panel administrateur.", red);
        return;
      }

      if (!hasConfig || sshHost.isEmpty || sshUser.isEmpty || sshPass.isEmpty) {
        await _syncFromVpsPanel(manual: false);
      }

      if (!hasConfig || sshHost.isEmpty || sshUser.isEmpty || sshPass.isEmpty) {
        addLog("En attente d'activation pour l'ID $installationId");
        showSnack(
          "Compte non activé. Envoyez votre ID ($installationId) à l'administrateur.",
          roseAccent,
        );
        return;
      }

      if (lockedExpireDate != null && DateTime.now().isAfter(lockedExpireDate!)) {
        addLog("Compte VPN expiré");
        setState(() => statut = "EXPIRÉ");
        showSnack("🚨 Compte expiré. Contactez l'administrateur.", red);
        return;
      }

      if (isQuotaExhausted) {
        addLog("Quota de données épuisé");
        setState(() => statut = "QUOTA ÉPUISÉ");
        showSnack("🚨 Quota de données épuisé.", red);
        return;
      }
    }

    // Activer la boucle de recherche/reconnexion persistante (Dark Tunnel style)
    _autoReconnectActive = true;
    _reconnectAttempts = 0;
    lastUpSession = 0;
    lastDownSession = 0;
    uploadPoints.clear();
    downloadPoints.clear();

    setState(() {
      enCours = true;
      estConnecte = false;
      statut = "CONNEXION...";
      currentUpSpeed = 0;
      currentDownSpeed = 0;
      _lastPingMs = null;
    });
    _rotateController.repeat();
    unawaited(_runAutoConnectLoop());
  }

  Future<void> _openSlowDnsConfigPage() async {
    await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => SlowDnsConfigPage(
          hostCtrl: _slowDnsHostCtrl,
          nsCtrl: _slowDnsNsCtrl,
          pubKeyCtrl: _slowDnsPubKeyCtrl,
          resolverCtrl: _slowDnsResolverCtrl,
          userCtrl: _slowDnsUserCtrl,
          passCtrl: _slowDnsPassCtrl,
          sshPortCtrl: _slowDnsSshPortCtrl,
          editable: !(estConnecte || enCours),
          onSave: () async {
            await _saveSlowDnsConfigToPrefs();
            if (mounted) setState(() {});
          },
        ),
      ),
    );
    if (mounted) setState(() {});
  }

  void _handleTunnelDropFromSsh() {
    if (!mounted || !_autoReconnectActive) return;
    if (modeSelectionne == kModeAutoConfig &&
        (_isPanelSuspended || isQuotaExhausted)) {
      return;
    }
    _stopLivePingTimer();
    _stopTrafficUiTimer();
    addLog("🔄 Tunnel SSH fermé — relance automatique en cours...");
    unawaited(_stopActiveTunnel());
    setState(() {
      estConnecte = false;
      enCours = true;
      statut = "CONNEXION...";
      currentUpSpeed = 0;
      currentDownSpeed = 0;
      _lastPingMs = null;
      connectedAt = null;
      connectionTime = "00:00";
      _pulseController.stop();
      _rotateController.repeat();
    });
    Future.delayed(const Duration(milliseconds: 1200), () {
      if (mounted && _autoReconnectActive && !estConnecte) {
        _runAutoConnectLoop();
      }
    });
  }

  /// Boucle persistante : cherche le tunnel jusqu'à connexion établie (et relance si coupure)
  Future<void> _runAutoConnectLoop() async {
    if (_isConnectLoopRunning) return;
    _isConnectLoopRunning = true;

    try {
      while (mounted && _autoReconnectActive && !estConnecte) {
        if (modeSelectionne == kModeAutoConfig &&
            (_isPanelSuspended ||
                isQuotaExhausted ||
                (lockedExpireDate != null &&
                    DateTime.now().isAfter(lockedExpireDate!)))) {
          _autoReconnectActive = false;
          break;
        }

        _reconnectAttempts++;
        if (mounted) {
          setState(() {
            enCours = true;
            estConnecte = false;
            statut = "CONNEXION...";
          });
          _rotateController.repeat();
        }

        if (_reconnectAttempts == 1) {
          addLog(modeSelectionne == kModeSlowDns
              ? "Démarrage SHIFU VPN • Mode SlowDNS (recherche tunnel...)"
              : "Démarrage SHIFU VPN • Serveur #$serverRevision (recherche tunnel...)");
        } else {
          addLog(
              "🔄 Tentative automatique #$_reconnectAttempts : recherche du tunnel...");
        }

        try {
          final ok = await v2ray.requestPermission();
          if (!ok) {
            addLog("Permission VPN Android refusée par l'utilisateur");
            _autoReconnectActive = false;
            if (mounted) {
              setState(() {
                enCours = false;
                estConnecte = false;
                statut = "PERMISSION REFUSÉE";
              });
              _rotateController.stop();
            }
            break;
          }

          if (!_autoReconnectActive || !mounted) break;

          final pkgInfo = await PackageInfo.fromPlatform();
          final effectiveBlocked = <String>{
            ...blockedApps,
            pkgInfo.packageName,
          }.toList();

          if (modeSelectionne == kModeSlowDns) {
            final sdHost = _slowDnsHostCtrl.text.trim();
            final ns = _slowDnsNsCtrl.text.trim();
            final pubkey = _slowDnsPubKeyCtrl.text.trim();
            final resolver = _slowDnsResolverCtrl.text.trim().isEmpty
                ? kDefaultSlowDnsResolver
                : _slowDnsResolverCtrl.text.trim();
            final sdUser = _slowDnsUserCtrl.text.trim();
            final sdPass = _slowDnsPassCtrl.text;
            final sdPort = int.tryParse(_slowDnsSshPortCtrl.text.trim()) ??
                kDefaultSlowDnsSshPort;

            addLog("SlowDNS -> Host=$sdHost, NS=$ns, Port SSH=$sdPort");

            final localTunnelPort = await SlowDnsNativeService.instance.start(
              nameserver: ns,
              pubkey: pubkey,
              resolver: resolver,
              preferredPort: kDefaultSlowDnsLocalPort,
              onLog: addLog,
              onUnexpectedStop: () {
                if (mounted && _autoReconnectActive) {
                  addLog(
                      "⚠️ dnstt-client interrompu — relance automatique...");
                  _handleTunnelDropFromSsh();
                }
              },
            );

            if (!_autoReconnectActive || !mounted) {
              await _stopActiveTunnel();
              break;
            }

            final localSocks =
                await SshPayloadTunnelService.instance.startSlowDns(
              localTunnelHost: '127.0.0.1',
              localTunnelPort: localTunnelPort,
              remoteSshPort: sdPort,
              udpgwPort: udpgwPort,
              sshUser: sdUser,
              sshPass: sdPass,
              onLog: addLog,
              onTunnelDropped: _handleTunnelDropFromSsh,
            );

            if (!_autoReconnectActive || !mounted) {
              await _stopActiveTunnel();
              break;
            }

            final xrayJson = SshPayloadTunnelService.instance
                .buildXraySshBridgeConfig(localSocks);
            HotspotProxyService.instance
                .setUpstreamPorts(httpPort: 10809, socksPort: 10808);

            addLog(
                "Activation VPN Android TUN SlowDNS (tun2socks -> SOCKS5:$localSocks -> dnstt:$localTunnelPort)...");
            await v2ray.startV2Ray(
              remark: "SHIFU VPN • SlowDNS ($ns)",
              config: xrayJson,
              blockedApps: effectiveBlocked,
            );
            unawaited(SshPayloadTunnelService.instance
                .verifyInternetReachability(addLog));
          } else {
            final localSocks = await SshPayloadTunnelService.instance.start(
              sshHost: sshHost,
              sshPort: sshPort,
              udpgwPort: udpgwPort,
              sshUser: sshUser,
              sshPass: sshPass,
              payload: sshPayload,
              onLog: addLog,
              onTunnelDropped: _handleTunnelDropFromSsh,
            );

            if (!_autoReconnectActive || !mounted) {
              await _stopActiveTunnel();
              break;
            }

            final xrayJson = SshPayloadTunnelService.instance
                .buildXraySshBridgeConfig(localSocks);
            HotspotProxyService.instance
                .setUpstreamPorts(httpPort: 10809, socksPort: 10808);

            addLog(
                "Activation VPN Android TUN (tun2socks -> SSH SOCKS5:$localSocks)...");
            await v2ray.startV2Ray(
              remark: "SHIFU VPN • $sshRemark",
              config: xrayJson,
              blockedApps: effectiveBlocked,
            );
            unawaited(SshPayloadTunnelService.instance
                .verifyInternetReachability(addLog));
          }

          // Attendre jusqu'à 5s que le callback natif confirme CONNECTED
          for (int i = 0; i < 20; i++) {
            if (!mounted || !_autoReconnectActive || estConnecte) break;
            await Future.delayed(const Duration(milliseconds: 250));
          }
          if (estConnecte || !_autoReconnectActive || !mounted) break;

          addLog("⚠️ Tunnel non confirmé — nouvelle tentative automatique...");
          await _stopActiveTunnel();
        } catch (e) {
          await _stopActiveTunnel();
          addLog("⚠️ Échec tentative #$_reconnectAttempts : $e");
        }

        if (mounted && _autoReconnectActive && !estConnecte) {
          await Future.delayed(const Duration(milliseconds: 1500));
        }
      }
    } finally {
      _isConnectLoopRunning = false;
    }
  }

  Future<void> _resetEntireApp_DEPRECATED() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Text(t("reset_confirm_title"),
            style: TextStyle(color: text, fontWeight: FontWeight.w700)),
        content: Text(
          t("reset_confirm_body"),
          style: TextStyle(color: text2, height: 1.4),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(t("cancel"), style: TextStyle(color: text2)),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: red,
              foregroundColor: Colors.white,
            ),
            child: Text(t("reset")),
          ),
        ],

      ),
    );
    if (confirm != true) return;

    if (estConnecte || enCours) await _stopActiveTunnel();
    final p = await SharedPreferences.getInstance();
    final keepId = p.getString('installationId');
    await p.clear();
    if (keepId != null) await p.setString('installationId', keepId);

    setState(() {
      uploadTotal = 0;
      downloadTotal = 0;
      lastUpSession = 0;
      lastDownSession = 0;
      currentUpSpeed = 0;
      currentDownSpeed = 0;
      uploadPoints.clear();
      downloadPoints.clear();
      consumedBytes = 0;
      logs.clear();
      blockedApps = [];
      lastServerNotice = null;
    });
    await loadSavedConfig();
    await _syncFromVpsPanel(manual: false);
    showSnack("SHIFU VPN réinitialisé.", green);
  }

  void _copyInstallationId() {
    if (installationId.isEmpty) return;
    Clipboard.setData(ClipboardData(text: installationId));
    showSnack("ID copié : $installationId", green);
  }

  Future<void> _openWhatsAppGroup() async {
    const url =
        "https://chat.whatsapp.com/Dfo1dmJI1iRCCx6nPK3Nln?s=cl&p=a&iam=2";
    final uri = Uri.parse(url);
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      await Clipboard.setData(const ClipboardData(text: url));
      if (mounted) {
        showSnack("Lien WhatsApp copié", roseAccent);
      }
    }
  }

  // ========== BUILD UI ==========
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: bg,
      floatingActionButtonLocation: FloatingActionButtonLocation.endFloat,
      floatingActionButton: _currentPageIndex == 0
          ? ValueListenableBuilder<bool>(
              valueListenable: HotspotProxyService.instance.isRunningNotifier,
              builder: (context, isHotspotActive, _) {
                return FloatingActionButton.extended(
                  heroTag: 'hotspot_share_fab',
                  onPressed: () {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                        builder: (_) => HotspotSharePage(
                          isVpnConnected: estConnecte,
                          onLog: addLog,
                        ),
                      ),
                    );
                  },
                  backgroundColor: isHotspotActive ? green : roseAccent,
                  foregroundColor: Colors.white,
                  elevation: 4,
                  icon: const Icon(Icons.wifi_tethering_rounded, size: 20),
                  label: Text(
                    isHotspotActive ? t("hotspot_active") : t("share_vpn"),
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 12.5,
                    ),
                  ),

                );
              },
            )
          : null,
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 10, 14, 4),
              child: _buildHeader(),
            ),
            // Indicateur discret de navigation par balayage (Accueil <-> Logs)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    width: _currentPageIndex == 0 ? 18 : 6,
                    height: 5,
                    decoration: BoxDecoration(
                      color: _currentPageIndex == 0 ? roseAccent : border,
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                  const SizedBox(width: 5),
                  Container(
                    width: _currentPageIndex == 1 ? 18 : 6,
                    height: 5,
                    decoration: BoxDecoration(
                      color: _currentPageIndex == 1 ? roseAccent : border,
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: PageView(
                controller: _pageController,
                onPageChanged: (index) {
                  setState(() => _currentPageIndex = index);
                },
                children: [
                  _buildMainPage(),
                  _buildLogsPage(),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMainPage() {
    return SingleChildScrollView(
      physics: const ClampingScrollPhysics(),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            _buildDeviceIdCard(),
            if (lastServerNotice != null) ...[
              const SizedBox(height: 12),
              _buildServerNoticeBanner(),
            ],
            const SizedBox(height: 12),
            _buildModeAndSpeedBar(),
            if (modeSelectionne == kModeSlowDns) ...[
              const SizedBox(height: 12),
              _buildSlowDnsSummaryCard(),
            ],
            const SizedBox(height: 20),
            _buildPowerButtonSection(),
            const SizedBox(height: 20),
            _buildQuotaAndTrafficSection(),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.swipe_left_rounded, size: 15, color: text3),
                const SizedBox(width: 6),
                Text(
                  t("swipe_logs"),
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: text3,
                  ),
                ),

              ],
            ),
            const SizedBox(height: 18),
            _buildFooter(),
            const SizedBox(height: 76),
          ],
        ),
      ),
    );
  }

  Color _logLineColor(String log) {
    final pingMatch = RegExp(r'Ping\s+(\d+)\s*ms', caseSensitive: false)
        .firstMatch(log);
    if (pingMatch != null) {
      final ms = int.tryParse(pingMatch.group(1) ?? '') ?? 999;
      return ms <= 250 ? const Color(0xFF10B981) : const Color(0xFFF43F5E);
    }
    if (log.contains("Ping timeout") || log.contains("connexion faible")) {
      return const Color(0xFFF43F5E);
    }
    if (log.contains("succès") ||
        log.contains("établi") ||
        log.contains("réussie") ||
        log.contains("chargé")) {
      return const Color(0xFF10B981);
    }
    if (log.contains("Erreur") ||
        log.contains("Échec") ||
        log.contains("invalide") ||
        log.contains("refusée") ||
        log.contains("suspendu") ||
        log.contains("🚨")) {
      return const Color(0xFFF43F5E);
    }
    if (log.contains("Payload") ||
        log.contains("SSH") ||
        log.contains("SlowDNS") ||
        log.contains("dnstt") ||
        log.contains("SHIFU VPN") ||
        log.contains("Tentative")) {
      return const Color(0xFFEC4899);
    }
    return const Color(0xFF6B4C5E);
  }


  /// Ligne de ping compacte sur UNE seule ligne :
  /// [heure]  ● 685 ms   ↓ 9.0   ↑ 25.0 KB/s
  /// Retourne null si l'entrée n'est pas une ligne de ping.
  Widget? _buildPingLogRow(String entry) {
    final m = RegExp(
      r'^\[?([\d:]+)\]?\s*Ping\s+(\d+)\s*ms.*?↓\s*([\d.]+)\s*KB/s\s*↑\s*([\d.]+)\s*KB/s',
    ).firstMatch(entry);
    final mt = RegExp(
      r'^\[?([\d:]+)\]?\s*Ping timeout.*?↓\s*([\d.]+)\s*KB/s\s*↑\s*([\d.]+)\s*KB/s',
    ).firstMatch(entry);
    if (m == null && mt == null) return null;

    final time = (m ?? mt)!.group(1)!;
    final int? ms = m != null ? int.tryParse(m.group(2)!) : null;
    final down = m != null ? m.group(3)! : mt!.group(2)!;
    final up = m != null ? m.group(4)! : mt!.group(3)!;

    final Color pingColor = ms == null
        ? const Color(0xFFF43F5E)
        : ms <= 250
            ? const Color(0xFF10B981)
            : (ms <= 500 ? const Color(0xFFF59E0B) : const Color(0xFFF43F5E));

    const mono = TextStyle(fontFamily: 'monospace', fontSize: 11.5);

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        alignment: Alignment.centerLeft,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(time,
                style: mono.copyWith(
                    color: text3, fontWeight: FontWeight.w600)),
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
              decoration: BoxDecoration(
                color: pingColor.withOpacity(0.12),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 6,
                    height: 6,
                    decoration:
                        BoxDecoration(color: pingColor, shape: BoxShape.circle),
                  ),
                  const SizedBox(width: 5),
                  SizedBox(
                    width: 52,
                    child: Text(
                      ms != null ? "${ms} ms" : "timeout",
                      textAlign: TextAlign.right,
                      style: mono.copyWith(
                          color: pingColor, fontWeight: FontWeight.w800),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Text("↓", style: mono.copyWith(color: green, fontWeight: FontWeight.w900)),
            SizedBox(
              width: 44,
              child: Text(down,
                  textAlign: TextAlign.right,
                  style: mono.copyWith(color: text, fontWeight: FontWeight.w700)),
            ),
            const SizedBox(width: 10),
            Text("↑", style: mono.copyWith(color: roseAccent, fontWeight: FontWeight.w900)),
            SizedBox(
              width: 44,
              child: Text(up,
                  textAlign: TextAlign.right,
                  style: mono.copyWith(color: text, fontWeight: FontWeight.w700)),
            ),
            const SizedBox(width: 4),
            Text("KB/s", style: mono.copyWith(color: text3, fontSize: 10)),
          ],
        ),
      ),
    );
  }

  Widget _buildLogsPage() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 6, 16, 16),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: card,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: border),
            ),
            child: Row(
              children: [
                Icon(Icons.terminal_rounded, color: roseAccent, size: 19),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "Journaux & Débit Temps Réel",
                        style: TextStyle(
                          color: text,
                          fontSize: 13.5,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      Text(
                        estConnecte
                            ? (_lastPingMs != null
                                ? "Ping actuel : ${_lastPingMs}ms • ↓ ${currentDownSpeed.toStringAsFixed(1)} KB/s"
                                : "Mesure du ping en direct...")
                            : "Glissez vers la droite pour revenir à l'accueil",
                        style: TextStyle(
                          color: _lastPingMs != null
                              ? (_lastPingMs! <= 250 ? green : red)
                              : text3,
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                if (logs.isNotEmpty)
                  TextButton(
                    onPressed: () => setState(() => logs.clear()),
                    child: Text(
                      "EFFACER",
                      style: TextStyle(
                        color: red,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Expanded(
            child: Container(
              width: double.infinity,
              decoration: BoxDecoration(
                color: card,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: border),
              ),
              child: logs.isEmpty
                  ? Center(
                      child: Text(
                        "Aucun événement enregistré",
                        style: TextStyle(color: text3, fontSize: 13),
                      ),
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.all(14),
                      itemCount: logs.length,
                      separatorBuilder: (_, __) => const Divider(
                        height: 1,
                        color: Color(0xFFFBCFE8),
                      ),
                      itemBuilder: (_, i) {
                        final entry = logs[logs.length - 1 - i];
                        final pingRow = _buildPingLogRow(entry);
                        if (pingRow != null) return pingRow;
                        return Padding(
                          padding: const EdgeInsets.symmetric(vertical: 7),
                          child: Text(
                            entry,
                            style: TextStyle(
                              fontSize: 11.5,
                              fontFamily: 'monospace',
                              fontWeight: entry.contains("Ping")
                                  ? FontWeight.w700
                                  : FontWeight.w500,
                              color: _logLineColor(entry),
                            ),
                          ),
                        );
                      },
                    ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHeader() {
    return Row(
      children: [
        // Bouton À propos positionné à gauche de l'écran
        InkWell(
          onTap: _showAboutDialog,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 7),
            decoration: BoxDecoration(
              color: roseAccent.withOpacity(0.12),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: roseAccent.withOpacity(0.35)),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.info_outline_rounded, color: roseAccent, size: 18),
                const SizedBox(width: 4),
                Text(
                  t("info"),
                  style: TextStyle(
                    color: roseAccent,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(width: 10),
        // Petit logo SHIFU (panda)
        Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(
              color: estConnecte ? green : roseAccent,
              width: 1.8,
            ),
            boxShadow: [
              BoxShadow(
                color: (estConnecte ? green : roseAccent).withOpacity(0.35),
                blurRadius: 8,
              ),
            ],
          ),
          child: ClipOval(
            child: Image.asset(
              'assets/logo.png',
              fit: BoxFit.cover,
              filterQuality: FilterQuality.high,
            ),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                "SHIFU VPN",
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontWeight: FontWeight.w900,
                  color: text,
                  fontSize: 18.5,
                  letterSpacing: 0.4,
                ),
              ),
              Row(
                children: [
                  Container(
                    width: 7,
                    height: 7,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: statusColor,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      estConnecte
                          ? t("protected_vpn_active")
                          : enCours
                              ? (_reconnectAttempts > 1
                                  ? "${t("connecting")} (#$_reconnectAttempts)"
                                  : t("connecting"))
                              : _isPanelSuspended
                                  ? t("account_suspended")
                                  : (!hasConfig &&
                                          modeSelectionne == kModeAutoConfig)
                                      ? t("waiting_activation")
                                      : t("ready_to_start"),
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: statusColor,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        IconButton(
          icon: Icon(Icons.settings_rounded, color: text2, size: 21),
          tooltip: t("tooltip_settings"),
          onPressed: () async {
            await Navigator.push(
              context,
              MaterialPageRoute(
                builder: (_) => SettingsPage(
                  v2ray: v2ray,
                  installationId: installationId,
                  onCopyId: _copyInstallationId,
                ),
              ),
            );
            loadSettingsData();
          },
        ),
        PopupMenuButton<String>(
          icon: Icon(Icons.more_vert_rounded, color: text2),
          color: card,
          shape:
              RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          onSelected: (v) {
            if (v == 'sync') _syncFromVpsPanel(manual: true);
            if (v == 'import_token') _showImportTokenDialog();
            if (v == 'lang_theme') _showLanguageThemeDialog();
            if (v == 'whatsapp') _openWhatsAppGroup();
            if (v == 'about') _showAboutDialog();
            if (v == 'check_update') _checkForAppUpdate(manual: true);
          },
          itemBuilder: (_) => [
            PopupMenuItem(
              value: 'sync',
              child: Row(
                children: [
                  Icon(Icons.sync_rounded, size: 18, color: roseAccent),
                  const SizedBox(width: 12),
                  Text(t("refresh_account"),
                      style: TextStyle(color: text, fontSize: 13.5)),
                ],
              ),
            ),
            PopupMenuItem(
              value: 'import_token',
              child: Row(
                children: [
                  Icon(Icons.key_rounded, size: 18, color: roseAccent),
                  const SizedBox(width: 12),
                  Text(t("import_token"),
                      style: TextStyle(color: text, fontSize: 13.5)),
                ],
              ),
            ),
            PopupMenuItem(
              value: 'lang_theme',
              child: Row(
                children: [
                  Icon(Icons.palette_rounded, size: 18, color: roseAccent),
                  const SizedBox(width: 12),
                  Text("${t("language")} / ${t("theme_color")}",
                      style: TextStyle(color: text, fontSize: 13.5)),
                ],
              ),
            ),
            PopupMenuItem(
              value: 'check_update',
              child: Row(
                children: [
                  Icon(Icons.system_update_rounded, size: 18, color: roseAccent),
                  const SizedBox(width: 12),
                  Text(t("check_update"),
                      style: TextStyle(color: text, fontSize: 13.5)),
                ],
              ),
            ),
            PopupMenuItem(
              value: 'about',
              child: Row(
                children: [
                  Icon(Icons.info_outline_rounded, size: 18, color: roseAccent),
                  const SizedBox(width: 12),
                  Text(t("about_app"),
                      style: TextStyle(color: text, fontSize: 13.5)),
                ],
              ),
            ),
            PopupMenuItem(
              value: 'whatsapp',
              child: Row(
                children: [
                  const Icon(Icons.chat_rounded,
                      size: 18, color: Color(0xFF25D366)),
                  const SizedBox(width: 12),
                  Text(t("whatsapp_group"),
                      style: TextStyle(color: text, fontSize: 13.5)),
                ],
              ),
            ),
            const PopupMenuDivider(),
            PopupMenuItem(
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildServerNoticeBanner() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: green.withOpacity(0.12),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: green.withOpacity(0.4)),
      ),
      child: Row(
        children: [
          Icon(Icons.sync_lock_rounded, color: green, size: 18),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              lastServerNotice ?? "",
              style: TextStyle(
                color: text,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          IconButton(
            icon: Icon(Icons.close_rounded, size: 16, color: text2),
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
            onPressed: () => setState(() => lastServerNotice = null),
          ),
        ],
      ),
    );
  }

  Widget _buildDeviceIdCard() {
    String subtitle;
    if (_isPanelSuspended) {
      subtitle = "Accès suspendu • Contactez l'administrateur";
    } else if (!hasConfig) {
      subtitle = "Copiez cet ID et envoyez-le pour activer votre accès";
    } else if (lockedExpireDate != null) {
      final daysLeft = lockedExpireDate!.difference(DateTime.now()).inDays;
      final d = lockedExpireDate!;
      final dateStr =
          "${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}";
      subtitle = daysLeft >= 0
          ? "Actif ($sshRemark) • Expire $dateStr (${daysLeft}j)"
          : "Expiré le $dateStr";
    } else {
      subtitle = "Actif ($sshRemark) • Configuration verrouillée";
    }

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: hasConfig && !_isPanelSuspended
              ? green.withOpacity(0.45)
              : border,
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: hasConfig && !_isPanelSuspended
                    ? [green, greenDark]
                    : [roseAccent, roseDark],
              ),
              borderRadius: BorderRadius.circular(10),
            ),
            alignment: Alignment.center,
            child: Icon(
              hasConfig ? Icons.lock_rounded : Icons.vpn_key_rounded,
              color: Colors.white,
              size: 19,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  hasUserName ? "Compte : $_displayName" : "Mon ID Appareil",
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: text,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: text2,
                    fontSize: 11.2,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          InkWell(
            onTap: _copyInstallationId,
            borderRadius: BorderRadius.circular(10),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
              decoration: BoxDecoration(
                color: roseAccent.withOpacity(0.12),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: roseAccent.withOpacity(0.35)),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    installationId.isEmpty ? "..." : installationId,
                    style: TextStyle(
                      color: roseAccent,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w800,
                      fontFamily: 'monospace',
                    ),
                  ),
                  const SizedBox(width: 5),
                  Icon(Icons.copy_rounded, size: 13, color: roseAccent),
                ],
              ),
            ),
          ),
          const SizedBox(width: 2),
          IconButton(
            onPressed: () => _syncFromVpsPanel(manual: true),
            tooltip: "Actualiser depuis le Panel",
            icon: Icon(Icons.sync_rounded, color: roseAccent, size: 20),
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
          ),
        ],
      ),
    );
  }

  /// Sélecteur de mode (VPN Auto-Config vs SlowDNS) + débits live
  Widget _buildModeAndSpeedBar() {
    // Modes techniques masqués pour le client — débit uniquement
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: card,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: border),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: [
          _speedTag(Icons.arrow_upward_rounded, currentUpSpeed, roseAccent),
          Container(width: 1, height: 28, color: border),
          _speedTag(Icons.arrow_downward_rounded, currentDownSpeed, green),
        ],
      ),
    );
  }

  Widget _modeChip({
    required String label,
    required IconData icon,
    required bool selected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          gradient: selected ? LinearGradient(colors: [roseAccent, roseDark]) : null,
          color: selected ? null : surface,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: selected ? Colors.transparent : border,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 14, color: selected ? Colors.white : text2),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                label,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: selected ? Colors.white : text,
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSlowDnsSummaryCard() {
    final bool configured = _slowDnsHostCtrl.text.trim().isNotEmpty &&
        _slowDnsNsCtrl.text.trim().isNotEmpty &&
        _slowDnsPubKeyCtrl.text.trim().isNotEmpty &&
        _slowDnsUserCtrl.text.trim().isNotEmpty &&
        _slowDnsPassCtrl.text.isNotEmpty;

    return InkWell(
      onTap: _openSlowDnsConfigPage,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: card,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: configured ? roseAccent.withOpacity(0.45) : border,
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: roseAccent.withOpacity(0.12),
                borderRadius: BorderRadius.circular(10),
              ),
              alignment: Alignment.center,
              child: Icon(Icons.dns_rounded, color: roseAccent, size: 20),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    appLang == "en" ? "Advanced configuration" : "Configuration avancée",
                    style: TextStyle(
                      color: text,
                      fontSize: 13,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    configured
                        ? (appLang == "en" ? "Configured" : "Configuré")
                        : (appLang == "en" ? "Tap to configure" : "Touchez ici pour configurer"),
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: configured ? greenDark : text2,
                      fontSize: 11.2,
                      fontWeight: FontWeight.w600,
                    ),
                  ),

                ],
              ),
            ),
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: roseAccent,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                appLang == "en" ? "Configure" : "Configurer",
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w800,
                ),
              ),

            ),
          ],
        ),
      ),
    );
  }

  Widget _speedTag(IconData icon, double speed, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withOpacity(0.12),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: color),
          const SizedBox(width: 4),
          Text(
            "${speed.toStringAsFixed(1)} KB/s",
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPowerButtonSection() {
    final bool isActive = estConnecte || enCours;
    final Color ringColor =
        estConnecte ? green : (enCours ? roseAccent : border);
    final String startLabel = estConnecte
        ? t("stop")
        : enCours
            ? t("connecting")
            : t("start");
    final String statusPill = estConnecte
        ? t("vpn_active")
        : enCours
            ? t("connecting")
            : t("press_start");

    return Column(
      children: [
        // Bouton rond avec anneaux animés selon l'état
        SizedBox(
          width: 260,
          height: 260,
          child: AnimatedBuilder(
            animation: Listenable.merge([_pulseController, _rotateController]),
            builder: (context, _) {
              final pulse = estConnecte ? _pulseController.value : 0.0;
              final spin = enCours ? _rotateController.value : 0.0;
              final connectPulse = enCours
                  ? (0.55 + 0.45 * (0.5 + 0.5 *
                      (1 - (2 * (_rotateController.value % 1.0) - 1).abs())))
                  : 1.0;

              return Stack(
                alignment: Alignment.center,
                children: [
                  // Anneau externe expansif (connecté = pulse vert, connexion = pulse rose)
                  if (isActive)
                    ...List.generate(3, (i) {
                      final t = estConnecte
                          ? ((pulse + i / 3) % 1.0)
                          : ((spin + i / 3) % 1.0);
                      final scale = 1.0 + t * 0.38;
                      final opacity = (1.0 - t).clamp(0.0, 1.0) * 0.45;
                      return Transform.scale(
                        scale: scale,
                        child: Container(
                          width: 220,
                          height: 220,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: ringColor.withOpacity(opacity),
                              width: 2.2,
                            ),
                          ),
                        ),
                      );
                    }),

                  // Halo doux derrière le bouton
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 450),
                    curve: Curves.easeOutCubic,
                    width: 232,
                    height: 232,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(
                          color: isActive
                              ? ringColor.withOpacity(0.35 + pulse * 0.25)
                              : roseAccent.withOpacity(0.10),
                          blurRadius: isActive ? 28 + pulse * 18 : 14,
                          spreadRadius: isActive ? 2 + pulse * 4 : 0,
                        ),
                      ],
                    ),
                  ),

                  // Bouton principal rond
                  GestureDetector(
                    onTap: toggle,
                    child: AnimatedScale(
                      scale: enCours ? (0.96 + 0.04 * connectPulse) : 1.0,
                      duration: const Duration(milliseconds: 180),
                      curve: Curves.easeOut,
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 420),
                        curve: Curves.easeOutCubic,
                        width: 210,
                        height: 210,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: card,
                          border: Border.all(
                            color: isActive
                                ? ringColor.withOpacity(0.95)
                                : border,
                            width: isActive ? 4.5 : 2.5,
                          ),
                          gradient: isActive
                              ? null
                              : null,
                        ),
                        child: ClipOval(
                          child: Stack(
                            fit: StackFit.expand,
                            children: [
                              // Image on/off avec cross-fade + scale
                              AnimatedSwitcher(
                                duration: const Duration(milliseconds: 480),
                                switchInCurve: Curves.easeOutCubic,
                                switchOutCurve: Curves.easeInCubic,
                                transitionBuilder: (child, anim) {
                                  return FadeTransition(
                                    opacity: anim,
                                    child: ScaleTransition(
                                      scale: Tween<double>(begin: 0.88, end: 1.0)
                                          .animate(anim),
                                      child: child,
                                    ),
                                  );
                                },
                                child: Image.asset(
                                  isActive
                                      ? 'assets/character_on.png'
                                      : 'assets/character_off.png',
                                  key: ValueKey(isActive ? 'on' : 'off'),
                                  fit: BoxFit.cover,
                                  filterQuality: FilterQuality.high,
                                ),
                              ),

                              // Voile coloré selon état
                              AnimatedContainer(
                                duration: const Duration(milliseconds: 400),
                                color: estConnecte
                                    ? green.withOpacity(0.08)
                                    : enCours
                                        ? roseAccent.withOpacity(0.12)
                                        : Colors.black.withOpacity(0.05),
                              ),

                              // Arc rotatif pendant connexion
                              if (enCours)
                                Transform.rotate(
                                  angle: spin * 6.28318530718,
                                  child: CustomPaint(
                                    painter: _ConnectingArcPainter(
                                      color: roseAccent,
                                    ),
                                    size: const Size(210, 210),
                                  ),
                                ),

                              // Badge START / état en bas
                              Positioned(
                                left: 0,
                                right: 0,
                                bottom: 0,
                                child: AnimatedContainer(
                                  duration: const Duration(milliseconds: 350),
                                  padding:
                                      const EdgeInsets.symmetric(vertical: 11),
                                  decoration: BoxDecoration(
                                    gradient: LinearGradient(
                                      begin: Alignment.topCenter,
                                      end: Alignment.bottomCenter,
                                      colors: [
                                        Colors.transparent,
                                        (estConnecte
                                                ? greenDark
                                                : enCours
                                                    ? roseDark
                                                    : Colors.black)
                                            .withOpacity(0.78),
                                      ],
                                    ),
                                  ),
                                  child: AnimatedSwitcher(
                                    duration: const Duration(milliseconds: 280),
                                    child: Row(
                                      key: ValueKey(startLabel),
                                      mainAxisAlignment:
                                          MainAxisAlignment.center,
                                      children: [
                                        Icon(
                                          estConnecte
                                              ? Icons.stop_rounded
                                              : enCours
                                                  ? Icons.sync_rounded
                                                  : Icons.play_arrow_rounded,
                                          color: Colors.white,
                                          size: 18,
                                        ),
                                        const SizedBox(width: 4),
                                        Text(
                                          startLabel,
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 13,
                                            fontWeight: FontWeight.w900,
                                            letterSpacing: 1.2,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),

        // Pastille d'état animée
        AnimatedContainer(
          duration: const Duration(milliseconds: 380),
          curve: Curves.easeOutCubic,
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 9),
          decoration: BoxDecoration(
            color: isActive ? ringColor.withOpacity(0.14) : surface,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(
              color: isActive ? ringColor.withOpacity(0.50) : border,
              width: 1.4,
            ),
            boxShadow: isActive
                ? [
                    BoxShadow(
                      color: ringColor.withOpacity(0.22),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ]
                : null,
          ),
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 280),
            child: Row(
              key: ValueKey(statusPill),
              mainAxisSize: MainAxisSize.min,
              children: [
                AnimatedContainer(
                  duration: const Duration(milliseconds: 300),
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: isActive ? ringColor : text3,
                    boxShadow: isActive
                        ? [
                            BoxShadow(
                              color: ringColor.withOpacity(0.7),
                              blurRadius: 6,
                            ),
                          ]
                        : null,
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  statusPill,
                  style: TextStyle(
                    color: isActive ? ringColor : text2,
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.6,
                  ),
                ),
              ],
            ),
          ),
        ),

        // Timer de connexion avec apparition animée
        AnimatedSize(
          duration: const Duration(milliseconds: 350),
          curve: Curves.easeOutCubic,
          child: estConnecte
              ? Container(
                  margin: const EdgeInsets.only(top: 12),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  decoration: BoxDecoration(
                    color: green.withOpacity(0.12),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: green.withOpacity(0.35)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.timer_outlined, size: 16, color: greenDark),
                      const SizedBox(width: 6),
                      Text(
                        "Tunnel VPN  $connectionTime",
                        style: TextStyle(
                          color: greenDark,
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          fontFamily: 'monospace',
                          letterSpacing: 1.0,
                        ),
                      ),
                    ],
                  ),
                )
              : const SizedBox.shrink(),
        ),

        const SizedBox(height: 8),
        AnimatedDefaultTextStyle(
          duration: const Duration(milliseconds: 300),
          style: TextStyle(
            color: estConnecte ? green : (enCours ? roseAccent : text2),
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
          ),
          textAlign: TextAlign.center,
          child: Text(
            estConnecte
                ? t("tunnel_active")
                : enCours
                    ? (_reconnectAttempts > 1
                        ? "${t("connecting")} (#$_reconnectAttempts)"
                        : t("connecting_server"))
                    : hasConfig
                        ? t("press_start_to_connect")
                        : t("send_id_to_activate").replaceAll("{id}", installationId),
            textAlign: TextAlign.center,
          ),
        ),
      ],
    );
  }

  Widget _buildQuotaAndTrafficSection() {
    final totalSession = uploadTotal + downloadTotal;
    final hasQuota = dataQuotaBytes != null && dataQuotaBytes! > 0;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: card,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                hasQuota ? "${t("quota_label")} : ${formatBytes(dataQuotaBytes!)}" : t("quota_unlimited"),
                style: TextStyle(
                  color: roseAccent,
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.7,
                ),
              ),
              Text(
                formatBytes(hasQuota ? consumedBytes : totalSession),
                style: TextStyle(
                  color: text,
                  fontSize: 13,
                  fontWeight: FontWeight.w800,
                  fontFamily: 'monospace',
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (hasQuota) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  isQuotaExhausted ? t("quota_exhausted") : t("quota_remaining"),
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: isQuotaExhausted ? red : text2,
                  ),
                ),

                Text(
                  "${formatBytes(consumedBytes)} / ${formatBytes(dataQuotaBytes!)}",
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w800,
                    color: isQuotaExhausted ? red : text,
                    fontFamily: 'monospace',
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                value: quotaProgress,
                minHeight: 10,
                backgroundColor: surface,
                valueColor: AlwaysStoppedAnimation<Color>(
                  isQuotaExhausted
                      ? red
                      : (quotaProgress > 0.85 ? Colors.amber : roseAccent),
                ),
              ),
            ),
            const SizedBox(height: 14),
          ],
          if (uploadPoints.isNotEmpty || downloadPoints.isNotEmpty) ...[
            Text(
              "DÉBIT LIVE (KB/s)",
              style: TextStyle(
                color: roseAccent,
                fontSize: 10.5,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.7,
              ),
            ),
            const SizedBox(height: 8),
            SizedBox(
              height: 96,
              width: double.infinity,
              child: CustomPaint(
                painter: _TrafficGraphPainter(
                  uploadPoints: List.from(uploadPoints),
                  downloadPoints: List.from(downloadPoints),
                  upColor: roseAccent,
                  downColor: green,
                ),
              ),
            ),
            const SizedBox(height: 4),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(width: 10, height: 3, color: roseAccent),
                const SizedBox(width: 4),
                Text(t("upload"), style: TextStyle(fontSize: 9.5, color: text3)),
                const SizedBox(width: 14),
                Container(width: 10, height: 3, color: green),
                const SizedBox(width: 4),
                Text(t("download"), style: TextStyle(fontSize: 9.5, color: text3)),

              ],
            ),
          ] else ...[
            Center(
              child: Text(
                t("graph_will_appear"),
                style: TextStyle(fontSize: 11, color: text3),
              ),
            ),

          ],
        ],
      ),
    );
  }



  Widget _buildFooter() {
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const ShifuShield(size: 14),
            const SizedBox(width: 6),
            Text(
              t("powered_by"),
              style: TextStyle(
                color: roseAccent,
                fontSize: 11.5,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.5,
              ),
            ),
          ],
        ),
        const SizedBox(height: 4),
        Text(
          t("version_label"),
          style: TextStyle(
            color: text3,
            fontSize: 10,
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }
}


// ========== PARAMÈTRES (SETTINGS) ==========

/// Arc rotatif affiché pendant l'état "connexion en cours"
class _ConnectingArcPainter extends CustomPainter {
  final Color color;
  _ConnectingArcPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.5
      ..strokeCap = StrokeCap.round
      ..color = color.withOpacity(0.95);
    const start = -1.2;
    const sweep = 1.6;
    canvas.drawArc(rect.deflate(3), start, sweep, false, paint);
    final paint2 = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.0
      ..strokeCap = StrokeCap.round
      ..color = color.withOpacity(0.35);
    canvas.drawArc(rect.deflate(3), start + 3.2, 1.1, false, paint2);
  }

  @override
  bool shouldRepaint(covariant _ConnectingArcPainter oldDelegate) =>
      oldDelegate.color != color;
}


class SettingsPage extends StatefulWidget {
  final FlutterV2ray v2ray;
  final String installationId;
  final VoidCallback onCopyId;

  const SettingsPage({
    super.key,
    required this.v2ray,
    required this.installationId,
    required this.onCopyId,
  });

  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends State<SettingsPage> {
  // Palette Pearl Rose (clair uniquement)
  Color get bg => const Color(0xFFFDF7FA);
  Color get card => Colors.white;
  Color get text => const Color(0xFF1E1019);
  Color get text2 => const Color(0xFF6B4C5E);
  Color get border => const Color(0xFFFBCFE8);
  Color get roseAccent => const Color(0xFFEC4899);

  String _lang = "fr";

  @override
  void initState() {
    super.initState();
    SharedPreferences.getInstance().then((p) {
      final saved = p.getString('appLang') ?? "fr";
      if (mounted) setState(() => _lang = (saved == "en") ? "en" : "fr");
    });
  }

  String t(String key) => kLang[_lang]?[key] ?? kLang["fr"]![key] ?? key;

  Future<void> _clearAll() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: card,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Text(t("reset_confirm_title"),
            style: TextStyle(color: text, fontWeight: FontWeight.w700)),
        content: Text(
          t("reset_confirm_body"),
          style: TextStyle(color: text2, height: 1.4),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(t("cancel"), style: TextStyle(color: text2)),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFFF43F5E),
              foregroundColor: Colors.white,
            ),
            child: Text(t("reset")),
          ),
        ],

      ),
    );
    if (ok == true) {
      try {
        await widget.v2ray.stopV2Ray();
        await SshPayloadTunnelService.instance.stop();
        await SlowDnsNativeService.instance.stop();
      } catch (_) {}

      final p = await SharedPreferences.getInstance();
      final keepId = p.getString('installationId');
      await p.clear();
      if (keepId != null) await p.setString('installationId', keepId);
      if (mounted) Navigator.pop(context);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: bg,
      appBar: AppBar(
        title: Text(
          "${t("settings")} SHIFU VPN",
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: text),
        ),

        backgroundColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: text),
      ),
      body: ListView(
        padding: const EdgeInsets.all(18),
        children: [
          _sectionTitle("Identifiant Appareil SHIFU VPN"),
          const SizedBox(height: 8),
          Container(
            decoration: BoxDecoration(
              color: card,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: border),
            ),
            child: ListTile(
              leading: const ShifuShield(size: 28),
              title: Text(
                widget.installationId.isEmpty
                    ? "Chargement..."
                    : widget.installationId,
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  fontFamily: 'monospace',
                  color: roseAccent,
                ),
              ),
              subtitle: Text(
                "Identifiant unique à envoyer à l'administrateur pour activation",
                style: TextStyle(fontSize: 11, color: text2),
              ),
              trailing: IconButton(
                icon: Icon(Icons.copy_rounded, color: roseAccent, size: 20),
                onPressed: widget.onCopyId,
              ),
            ),
          ),
          const SizedBox(height: 24),
          _sectionTitle("Maintenance", color: const Color(0xFFF43F5E)),
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: _clearAll,
              icon: const Icon(Icons.restart_alt_rounded, size: 22),
              label: const Text(
                "Réinitialiser l'application",
                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFF43F5E).withOpacity(0.12),
                foregroundColor: const Color(0xFFF43F5E),
                side: const BorderSide(color: Color(0xFFF43F5E), width: 1.2),
                padding: const EdgeInsets.symmetric(vertical: 15),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
              ),
            ),
          ),
          const SizedBox(height: 32),
          Center(
            child: Column(
              children: [
                const ShifuShield(size: 24),
                const SizedBox(height: 6),
                Text(
                  t("version_label"),
                  style: TextStyle(
                      color: text, fontWeight: FontWeight.w700, fontSize: 13),
                ),
                const SizedBox(height: 4),
                Text(
                  t("powered_by"),
                  style: TextStyle(
                    color: roseAccent,
                    fontWeight: FontWeight.w800,
                    fontSize: 11.5,
                  ),
                ),

              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _sectionTitle(String t, {Color? color}) {
    return Text(
      t,
      style: TextStyle(
        color: color ?? roseAccent,
        fontWeight: FontWeight.w800,
        fontSize: 12,
        letterSpacing: 0.5,
      ),
    );
  }
}

// ========== PAGE SÉPARÉE : CONFIGURATION SLOWDNS ==========
class SlowDnsConfigPage extends StatefulWidget {
  final TextEditingController hostCtrl;
  final TextEditingController nsCtrl;
  final TextEditingController pubKeyCtrl;
  final TextEditingController resolverCtrl;
  final TextEditingController userCtrl;
  final TextEditingController passCtrl;
  final TextEditingController sshPortCtrl;
  final bool editable;
  final Future<void> Function() onSave;

  const SlowDnsConfigPage({
    super.key,
    required this.hostCtrl,
    required this.nsCtrl,
    required this.pubKeyCtrl,
    required this.resolverCtrl,
    required this.userCtrl,
    required this.passCtrl,
    required this.sshPortCtrl,
    required this.editable,
    required this.onSave,
  });

  @override
  State<SlowDnsConfigPage> createState() => _SlowDnsConfigPageState();
}

class _SlowDnsConfigPageState extends State<SlowDnsConfigPage> {
  bool _hidePass = true;

  Color get bg => const Color(0xFFFDF7FA);
  Color get card => Colors.white;
  Color get surface => const Color(0xFFFCE7F3).withOpacity(0.55);
  Color get text => const Color(0xFF1E1019);
  Color get text2 => const Color(0xFF6B4C5E);
  Color get text3 => const Color(0xFF9D7A8F);
  Color get border => const Color(0xFFFBCFE8);
  Color get roseAccent => const Color(0xFFEC4899);

  InputDecoration _dec(String label, String hint, {Widget? suffix}) {
    return InputDecoration(
      labelText: label,
      hintText: hint,
      labelStyle:
          TextStyle(color: text2, fontSize: 12.5, fontWeight: FontWeight.w600),
      hintStyle: TextStyle(color: text3, fontSize: 12),
      filled: true,
      fillColor: surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      suffixIcon: suffix,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: roseAccent, width: 1.5),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: bg,
      appBar: AppBar(
        title: Row(
          children: [
            Icon(Icons.dns_rounded, color: roseAccent, size: 22),
            const SizedBox(width: 8),
            Text(
              "Configuration SlowDNS",
              style: TextStyle(
                fontSize: 17.5,
                fontWeight: FontWeight.w800,
                color: text,
              ),
            ),
          ],
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: text),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(18),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: card,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: border),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (!widget.editable)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.only(bottom: 14),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: roseAccent.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    "Déconnectez d'abord le tunnel VPN pour modifier ces paramètres.",
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: roseAccent,
                    ),
                  ),
                ),
              TextField(
                controller: widget.hostCtrl,
                enabled: widget.editable,
                style: TextStyle(
                    color: text, fontSize: 13, fontFamily: 'monospace'),
                decoration: _dec("SSH HOST", "ex: bh1.vpnjantit.com"),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: widget.nsCtrl,
                enabled: widget.editable,
                style: TextStyle(
                    color: text, fontSize: 13, fontFamily: 'monospace'),
                decoration: _dec("Name Server (NS)", "ex: ns.mondomaine.com"),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: widget.pubKeyCtrl,
                enabled: widget.editable,
                style: TextStyle(
                    color: text, fontSize: 12.5, fontFamily: 'monospace'),
                decoration:
                    _dec("Public Key", "Clé publique hexadécimale dnstt"),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: widget.resolverCtrl,
                      enabled: widget.editable,
                      style: TextStyle(
                          color: text, fontSize: 13, fontFamily: 'monospace'),
                      decoration: _dec("DNS Resolver", "1.1.1.1"),
                    ),
                  ),
                  const SizedBox(width: 8),
                  for (final preset in ['1.1.1.1', '8.8.8.8']) ...[
                    InkWell(
                      onTap: widget.editable
                          ? () => setState(() {
                                widget.resolverCtrl.text = preset;
                              })
                          : null,
                      borderRadius: BorderRadius.circular(10),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 12),
                        decoration: BoxDecoration(
                          color: widget.resolverCtrl.text.trim() == preset
                              ? roseAccent.withOpacity(0.15)
                              : surface,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                            color: widget.resolverCtrl.text.trim() == preset
                                ? roseAccent
                                : border,
                          ),
                        ),
                        child: Text(
                          preset,
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            fontFamily: 'monospace',
                            color: widget.resolverCtrl.text.trim() == preset
                                ? roseAccent
                                : text2,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 4),
                  ],
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    flex: 3,
                    child: TextField(
                      controller: widget.userCtrl,
                      enabled: widget.editable,
                      style: TextStyle(
                          color: text, fontSize: 13, fontFamily: 'monospace'),
                      decoration: _dec("Username SSH", "ex: root ou user"),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    flex: 2,
                    child: TextField(
                      controller: widget.sshPortCtrl,
                      enabled: widget.editable,
                      keyboardType: TextInputType.number,
                      style: TextStyle(
                          color: text, fontSize: 13, fontFamily: 'monospace'),
                      decoration: _dec("Port SSH", "22"),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextField(
                controller: widget.passCtrl,
                enabled: widget.editable,
                obscureText: _hidePass,
                style: TextStyle(
                    color: text, fontSize: 13, fontFamily: 'monospace'),
                decoration: _dec(
                  "Password SSH",
                  "Mot de passe SSH",
                  suffix: IconButton(
                    icon: Icon(
                      _hidePass
                          ? Icons.visibility_off_rounded
                          : Icons.visibility_rounded,
                      size: 20,
                      color: text2,
                    ),
                    onPressed: () => setState(() => _hidePass = !_hidePass),
                  ),
                ),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () async {
                    await widget.onSave();
                    if (mounted) Navigator.pop(context);
                  },
                  icon: const Icon(Icons.check_circle_rounded, size: 20),
                  label: const Text(
                    "Enregistrer & Retourner",
                    style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: roseAccent,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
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

// ========== LOGS SCREEN ==========
class LogsScreen extends StatelessWidget {
  final List<String> logs;
  final VoidCallback onClear;

  const LogsScreen({
    super.key,
    required this.logs,
    required this.onClear,
  });

  Color get bg => const Color(0xFFFDF7FA);
  Color get text => const Color(0xFF1E1019);

  Color _color(String log) {
    final pingMatch = RegExp(r'Ping\s+(\d+)\s*ms', caseSensitive: false)
        .firstMatch(log);
    if (pingMatch != null) {
      final ms = int.tryParse(pingMatch.group(1) ?? '') ?? 999;
      return ms <= 250 ? const Color(0xFF10B981) : const Color(0xFFF43F5E);
    }
    if (log.contains("Ping timeout") || log.contains("connexion faible")) {
      return const Color(0xFFF43F5E);
    }
    if (log.contains("succès") ||
        log.contains("établi") ||
        log.contains("réussie") ||
        log.contains("chargé")) {
      return const Color(0xFF10B981);
    }
    if (log.contains("Erreur") ||
        log.contains("Échec") ||
        log.contains("invalide") ||
        log.contains("refusée")) {
      return const Color(0xFFF43F5E);
    }
    if (log.contains("Payload") ||
        log.contains("SSH") ||
        log.contains("SlowDNS") ||
        log.contains("dnstt") ||
        log.contains("SHIFU VPN")) {
      return const Color(0xFFEC4899);
    }
    return const Color(0xFF6B4C5E);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: bg,
      appBar: AppBar(
        title: Text(
          "Logs SHIFU VPN",
          style: TextStyle(color: text, fontSize: 17, fontWeight: FontWeight.w800),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: text),
        actions: [
          if (logs.isNotEmpty)
            TextButton(
              onPressed: () {
                onClear();
                Navigator.pop(context);
              },
              child: const Text(
                "EFFACER",
                style: TextStyle(
                  color: Color(0xFFF43F5E),
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
        ],
      ),
      body: logs.isEmpty
          ? const Center(
              child: Text(
                "Aucun événement enregistré",
                style: TextStyle(
                  color: Color(0xFF9D7A8F),
                  fontSize: 13,
                ),
              ),
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: logs.length,
              separatorBuilder: (_, __) => const Divider(
                height: 1,
                color: Color(0xFFFBCFE8),
              ),
              itemBuilder: (_, i) => Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Text(
                  logs[i],
                  style: TextStyle(
                    fontSize: 11.5,
                    fontFamily: 'monospace',
                    color: _color(logs[i]),
                  ),
                ),
              ),
            ),
    );
  }
}



// ========== GRAPHIQUE DE TRAFIC ==========
/// Graphique de débit lissé :
///  - courbes douces (spline monotone, sans dépassement sous 0)
///  - remplissage en dégradé vertical
///  - grille discrète + valeur max en haut à droite
///  - point lumineux sur la dernière valeur
class _TrafficGraphPainter extends CustomPainter {
  final List<double> uploadPoints;
  final List<double> downloadPoints;
  final Color upColor;
  final Color downColor;

  _TrafficGraphPainter({
    required this.uploadPoints,
    required this.downloadPoints,
    required this.upColor,
    required this.downColor,
  });

  static const double _topPad = 14;
  static const double _bottomPad = 2;

  /// Lissage léger (moyenne glissante pondérée) pour éviter les pics en dents de scie.
  List<double> _smooth(List<double> pts) {
    if (pts.length < 3) return pts;
    final out = <double>[];
    for (int i = 0; i < pts.length; i++) {
      final prev = pts[i == 0 ? 0 : i - 1];
      final next = pts[i == pts.length - 1 ? i : i + 1];
      out.add(prev * 0.25 + pts[i] * 0.5 + next * 0.25);
    }
    return out;
  }

  /// Construit une courbe monotone (Fritsch–Carlson) : douce et sans rebond.
  Path _monotonePath(List<Offset> p) {
    final path = Path()..moveTo(p.first.dx, p.first.dy);
    if (p.length == 2) {
      path.lineTo(p[1].dx, p[1].dy);
      return path;
    }
    final n = p.length;
    final dx = List<double>.generate(n - 1, (i) => p[i + 1].dx - p[i].dx);
    final m = List<double>.generate(
        n - 1, (i) => dx[i] == 0 ? 0 : (p[i + 1].dy - p[i].dy) / dx[i]);
    final t = List<double>.filled(n, 0);
    t[0] = m[0];
    t[n - 1] = m[n - 2];
    for (int i = 1; i < n - 1; i++) {
      t[i] = (m[i - 1] * m[i] <= 0) ? 0 : (m[i - 1] + m[i]) / 2;
    }
    for (int i = 0; i < n - 1; i++) {
      if (m[i] == 0) {
        t[i] = 0;
        t[i + 1] = 0;
        continue;
      }
      final a = t[i] / m[i];
      final b = t[i + 1] / m[i];
      final h = a * a + b * b;
      if (h > 9) {
        final k = 3 / sqrt(h);
        t[i] = k * a * m[i];
        t[i + 1] = k * b * m[i];
      }
    }
    for (int i = 0; i < n - 1; i++) {
      final h = dx[i] / 3;
      path.cubicTo(
        p[i].dx + h, p[i].dy + t[i] * h,
        p[i + 1].dx - h, p[i + 1].dy - t[i + 1] * h,
        p[i + 1].dx, p[i + 1].dy,
      );
    }
    return path;
  }

  @override
  void paint(Canvas canvas, Size size) {
    if (uploadPoints.isEmpty && downloadPoints.isEmpty) return;

    final up = _smooth(uploadPoints);
    final down = _smooth(downloadPoints);

    // Échelle arrondie (min 10 KB/s) pour une grille lisible
    double maxVal = [...up, ...down, 10.0].reduce((a, b) => a > b ? a : b);
    final steps = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
    maxVal = steps
        .firstWhere((s) => s >= maxVal, orElse: () => maxVal.ceil())
        .toDouble();

    final chartH = size.height - _topPad - _bottomPad;
    double yOf(double v) => _topPad + chartH - (v / maxVal) * chartH;

    // --- Grille horizontale en pointillés ---
    final gridPaint = Paint()
      ..color = const Color(0xFF94A3B8).withOpacity(0.22)
      ..strokeWidth = 1;
    for (int g = 0; g <= 2; g++) {
      final y = _topPad + chartH * g / 2;
      double x = 0;
      while (x < size.width) {
        canvas.drawLine(Offset(x, y), Offset(min(x + 4, size.width), y), gridPaint);
        x += 8;
      }
    }

    // --- Étiquette de l'échelle max ---
    final label = maxVal >= 1000
        ? "${(maxVal / 1024).toStringAsFixed(1)} MB/s"
        : "${maxVal.toInt()} KB/s";
    final tp = TextPainter(
      text: TextSpan(
        text: label,
        style: const TextStyle(
          fontSize: 8.5,
          color: Color(0xFF94A3B8),
          fontWeight: FontWeight.w700,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, Offset(size.width - tp.width, 0));

    void drawSeries(List<double> pts, Color color) {
      if (pts.isEmpty) return;
      final n = pts.length;
      final stepX = n <= 1 ? 0.0 : size.width / (n - 1);
      final offs = List<Offset>.generate(
          n, (i) => Offset(i * stepX, yOf(pts[i].clamp(0.0, maxVal).toDouble())));

      if (n == 1) {
        canvas.drawCircle(offs[0], 3, Paint()..color = color);
        return;
      }

      final line = _monotonePath(offs);

      // Remplissage dégradé
      final fillPath = Path.from(line)
        ..lineTo(offs.last.dx, size.height)
        ..lineTo(offs.first.dx, size.height)
        ..close();
      final fill = Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [color.withOpacity(0.30), color.withOpacity(0.0)],
        ).createShader(Rect.fromLTWH(0, _topPad, size.width, chartH));
      canvas.drawPath(fillPath, fill);

      // Lueur douce sous la ligne
      canvas.drawPath(
        line,
        Paint()
          ..color = color.withOpacity(0.25)
          ..strokeWidth = 5
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 3),
      );

      // Ligne principale
      canvas.drawPath(
        line,
        Paint()
          ..color = color
          ..strokeWidth = 2.2
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );

      // Point sur la dernière valeur
      final last = offs.last;
      canvas.drawCircle(last, 6, Paint()..color = color.withOpacity(0.20));
      canvas.drawCircle(last, 3.2, Paint()..color = Colors.white);
      canvas.drawCircle(last, 2.2, Paint()..color = color);
    }

    drawSeries(down, downColor);
    drawSeries(up, upColor);
  }

  @override
  bool shouldRepaint(covariant _TrafficGraphPainter oldDelegate) => true;
}

// ========== SERVICE RELAIS PROXY HOTSPOT ==========
class HotspotProxyService {
  HotspotProxyService._();
  static final HotspotProxyService instance = HotspotProxyService._();

  final ValueNotifier<bool> isRunningNotifier = ValueNotifier<bool>(false);
  final ValueNotifier<int> activeClientsNotifier = ValueNotifier<int>(0);
  final ValueNotifier<int> relayedBytesNotifier = ValueNotifier<int>(0);

  ServerSocket? _server;
  int listenPort = 8080;
  String protocolMode = 'HTTP';
  int upstreamHttpPort = 10809;
  int upstreamSocksPort = 10808;

  bool get isRunning => isRunningNotifier.value;

  void setUpstreamPorts({required int httpPort, required int socksPort}) {
    upstreamHttpPort = httpPort;
    upstreamSocksPort = socksPort;
  }

  Future<String> detectHotspotIp() async {
    try {
      final interfaces = await NetworkInterface.list(
        includeLoopback: false,
        type: InternetAddressType.IPv4,
      );
      for (final iface in interfaces) {
        final name = iface.name.toLowerCase();
        for (final addr in iface.addresses) {
          final ip = addr.address;
          if (ip.startsWith('192.168.43.') ||
              ip.startsWith('192.168.49.') ||
              ip.startsWith('192.168.137.')) {
            return ip;
          }
          if ((name.contains('ap') ||
                  name.contains('swlan') ||
                  name.contains('rndis')) &&
              ip.startsWith('192.168.')) {
            return ip;
          }
        }
      }
      for (final iface in interfaces) {
        final name = iface.name.toLowerCase();
        if (name.contains('tun') || name.contains('rmnet')) continue;
        for (final addr in iface.addresses) {
          final ip = addr.address;
          if (ip.startsWith('192.168.') || ip.startsWith('10.')) return ip;
        }
      }
    } catch (_) {}
    return '192.168.43.1';
  }

  Future<void> start({required int port, required String mode}) async {
    await stop();
    listenPort = port;
    protocolMode = mode;
    _server = await ServerSocket.bind(InternetAddress.anyIPv4, listenPort, shared: true);
    isRunningNotifier.value = true;
    _server!.listen(
      (Socket client) => _handleClient(client),
      onError: (_) {},
      onDone: () => isRunningNotifier.value = false,
    );
  }

  Future<void> _handleClient(Socket client) async {
    activeClientsNotifier.value = activeClientsNotifier.value + 1;
    Socket? upstream;
    bool closed = false;

    void closeBoth() {
      if (closed) return;
      closed = true;
      activeClientsNotifier.value =
          (activeClientsNotifier.value - 1).clamp(0, 9999);
      try {
        client.destroy();
      } catch (_) {}
      try {
        upstream?.destroy();
      } catch (_) {}
    }

    try {
      final targetPort =
          protocolMode == 'SOCKS5' ? upstreamSocksPort : upstreamHttpPort;
      upstream = await Socket.connect(
        InternetAddress.loopbackIPv4,
        targetPort,
        timeout: const Duration(seconds: 6),
      );
      client.listen(
        (Uint8List data) {
          relayedBytesNotifier.value = relayedBytesNotifier.value + data.length;
          try {
            upstream?.add(data);
          } catch (_) {
            closeBoth();
          }
        },
        onError: (_) => closeBoth(),
        onDone: closeBoth,
        cancelOnError: true,
      );
      upstream.listen(
        (Uint8List data) {
          relayedBytesNotifier.value = relayedBytesNotifier.value + data.length;
          try {
            client.add(data);
          } catch (_) {
            closeBoth();
          }
        },
        onError: (_) => closeBoth(),
        onDone: closeBoth,
        cancelOnError: true,
      );
    } catch (_) {
      closeBoth();
    }
  }

  Future<void> stop() async {
    try {
      await _server?.close();
    } catch (_) {}
    _server = null;
    isRunningNotifier.value = false;
    activeClientsNotifier.value = 0;
  }
}

// ========== PAGE PARTAGE VPN VIA HOTSPOT ==========
class HotspotSharePage extends StatefulWidget {
  final bool isVpnConnected;
  final Function(String) onLog;

  const HotspotSharePage({
    super.key,
    required this.isVpnConnected,
    required this.onLog,
  });

  @override
  State<HotspotSharePage> createState() => _HotspotSharePageState();
}

class _HotspotSharePageState extends State<HotspotSharePage> {
  final TextEditingController _portCtrl = TextEditingController(text: '8080');
  String _hotspotIp = '192.168.43.1';
  String _protocolMode = 'HTTP';
  bool _detectingIp = false;

  // Palette Pearl Rose (clair uniquement)
  Color get bg => const Color(0xFFFDF7FA);
  Color get card => Colors.white;
  Color get surface => const Color(0xFFFCE7F3).withOpacity(0.55);
  Color get text => const Color(0xFF1E1019);
  Color get text2 => const Color(0xFF6B4C5E);
  Color get border => const Color(0xFFFBCFE8);
  Color get roseAccent => const Color(0xFFEC4899);
  Color get green => const Color(0xFF10B981);

  @override
  void initState() {
    super.initState();
    _loadPrefsAndIp();
  }

  Future<void> _loadPrefsAndIp() async {
    final p = await SharedPreferences.getInstance();
    final savedPort = p.getInt('hotspot_proxy_port') ?? 8080;
    final savedMode = p.getString('hotspot_proxy_mode') ?? 'HTTP';
    if (mounted) {
      setState(() {
        _portCtrl.text = savedPort.toString();
        _protocolMode = savedMode == 'SOCKS5' ? 'SOCKS5' : 'HTTP';
      });
    }
    await _refreshIp();
  }

  Future<void> _refreshIp() async {
    if (mounted) setState(() => _detectingIp = true);
    final ip = await HotspotProxyService.instance.detectHotspotIp();
    if (mounted) {
      setState(() {
        _hotspotIp = ip;
        _detectingIp = false;
      });
    }
  }

  Future<void> _toggleHotspotRelay() async {
    final service = HotspotProxyService.instance;
    if (service.isRunning) {
      await service.stop();
      widget.onLog("Partage Hotspot VPN arrêté");
      return;
    }
    final parsedPort = int.tryParse(_portCtrl.text.trim());
    if (parsedPort == null || parsedPort < 1024 || parsedPort > 65535) return;

    final p = await SharedPreferences.getInstance();
    await p.setInt('hotspot_proxy_port', parsedPort);
    await p.setString('hotspot_proxy_mode', _protocolMode);
    await service.start(port: parsedPort, mode: _protocolMode);
    await _refreshIp();
    widget.onLog("Partage Hotspot actif sur $_hotspotIp:$parsedPort ($_protocolMode)");
  }

  @override
  void dispose() {
    _portCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: bg,
      appBar: AppBar(
        title: Row(
          children: [
            const ShifuShield(size: 26),
            const SizedBox(width: 10),
            Text("Partage VPN via Hotspot",
                style: TextStyle(
                    fontSize: 16.5, fontWeight: FontWeight.w800, color: text)),
          ],
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        iconTheme: IconThemeData(color: text),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(18),
        child: ValueListenableBuilder<bool>(
          valueListenable: HotspotProxyService.instance.isRunningNotifier,
          builder: (context, isRunning, _) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: card,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(
                        color: isRunning ? green.withOpacity(0.5) : border),
                  ),
                  child: Column(
                    children: [
                      Icon(Icons.wifi_tethering_rounded,
                          size: 40, color: isRunning ? green : roseAccent),
                      const SizedBox(height: 10),
                      Text(
                        isRunning
                            ? "Relais Hotspot Actif ($_hotspotIp:${_portCtrl.text})"
                            : "Partager SHIFU VPN via Hotspot",
                        style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: text),
                      ),
                      const SizedBox(height: 12),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton.icon(
                          onPressed: _toggleHotspotRelay,
                          icon: Icon(isRunning
                              ? Icons.stop_circle_rounded
                              : Icons.play_circle_fill_rounded),
                          label: Text(isRunning
                              ? "Arrêter le partage"
                              : "Activer le partage"),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: isRunning
                                ? const Color(0xFFF43F5E)
                                : roseAccent,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14)),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: card,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: border),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _detectingIp
                            ? "Détection IP..."
                            : "Hôte Proxy : $_hotspotIp",
                        style: TextStyle(
                            color: roseAccent,
                            fontWeight: FontWeight.w800,
                            fontFamily: 'monospace'),
                      ),
                      const SizedBox(height: 10),
                      TextField(
                        controller: _portCtrl,
                        enabled: !isRunning,
                        keyboardType: TextInputType.number,
                        style: TextStyle(color: text, fontFamily: 'monospace'),
                        decoration: InputDecoration(
                          labelText: "Port Proxy",
                          filled: true,
                          fillColor: surface,
                          border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                              borderSide: BorderSide.none),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
