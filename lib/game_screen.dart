import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import 'catalog.dart';

class GameScreen extends StatefulWidget {
  const GameScreen({super.key, required this.launch});
  final Launch launch;
  @override
  State<GameScreen> createState() => _GameScreenState();
}

class _GameScreenState extends State<GameScreen> {
  static const entry = 'assets/game/index.html';
  late final WebViewController controller;
  bool ready = false;
  bool failed = false;
  Timer? timeout;

  @override
  void initState() {
    super.initState();
    controller = WebViewController();
    _configure();
  }

  Future<void> _configure() async {
    try {
      await controller.setBackgroundColor(const Color(0xff101814));
      await controller.setJavaScriptMode(JavaScriptMode.unrestricted);
      await controller.addJavaScriptChannel(
        'MasaApp',
        onMessageReceived: (message) {
          if (!mounted || ModalRoute.of(context)?.isCurrent != true) return;
          switch (message.message) {
            case 'ready':
              timeout?.cancel();
              setState(() {
                ready = true;
                failed = false;
              });
            case 'error':
              _failure();
            case 'back':
              Navigator.of(context).pop();
            case 'catalog':
              Navigator.of(context).popUntil((route) => route.isFirst);
          }
        },
      );
      await controller.setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (request) {
            final uri = Uri.tryParse(request.url);
            return uri?.scheme == 'file' && uri!.path.endsWith('/$entry')
                ? NavigationDecision.navigate
                : NavigationDecision.prevent;
          },
          onPageFinished: (_) async {
            if (!mounted) return;
            try {
              await controller.runJavaScript(
                'window.masaStart(${jsonEncode(widget.launch.toJson())});',
              );
            } catch (_) {
              _failure();
            }
          },
          onWebResourceError: (error) {
            if (error.isForMainFrame == true) _failure();
          },
        ),
      );
      await _load();
    } catch (_) {
      _failure();
    }
  }

  Future<void> _load() async {
    if (!mounted) return;
    setState(() {
      ready = false;
      failed = false;
    });
    timeout?.cancel();
    timeout = Timer(const Duration(seconds: 12), _failure);
    try {
      await controller.loadFlutterAsset(entry);
    } catch (_) {
      _failure();
    }
  }

  void _failure() {
    timeout?.cancel();
    if (mounted) {
      setState(() {
        ready = false;
        failed = true;
      });
    }
  }

  @override
  void dispose() {
    timeout?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(widget.launch.game.name),
      actions: [
        IconButton(
          tooltip: 'Necə oynanır?',
          onPressed: ready
              ? () => controller.runJavaScript(
                  "document.dispatchEvent(new Event('masa:help'));",
                )
              : null,
          icon: const Icon(Icons.help_outline_rounded),
        ),
      ],
    ),
    body: SafeArea(
      top: false,
      child: Stack(
        fit: StackFit.expand,
        children: [
          WebViewWidget(controller: controller),
          if (!ready)
            ColoredBox(
              color: Theme.of(context).scaffoldBackgroundColor,
              child: Center(
                child: failed
                    ? Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Text('Oyun açıla bilmədi.'),
                          const SizedBox(height: 12),
                          FilledButton(
                            onPressed: _load,
                            child: const Text('Yenidən yoxla'),
                          ),
                        ],
                      )
                    : const CircularProgressIndicator(),
              ),
            ),
        ],
      ),
    ),
  );
}
