import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';

/// Visor WebGL nativo para Android/iOS usando `webview_flutter`.
class VisorUrlAdaptativo extends StatefulWidget {
  final String url;
  final Color colorFondo;
  final void Function(String mensaje)? alRecibirMensajeJs;
  final VoidCallback? alTerminarCarga;

  const VisorUrlAdaptativo({
    super.key,
    required this.url,
    required this.colorFondo,
    this.alRecibirMensajeJs,
    this.alTerminarCarga,
  });

  @override
  State<VisorUrlAdaptativo> createState() => _VisorUrlAdaptativoState();
}

class _VisorUrlAdaptativoState extends State<VisorUrlAdaptativo> {
  late final WebViewController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(widget.colorFondo)
      ..addJavaScriptChannel(
        'NorthNativo',
        onMessageReceived: (msg) => widget.alRecibirMensajeJs?.call(msg.message),
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageFinished: (_) => widget.alTerminarCarga?.call(),
        ),
      )
      ..loadRequest(Uri.parse(widget.url));
  }

  @override
  void didUpdateWidget(covariant VisorUrlAdaptativo oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.url != widget.url) {
      _ctrl.loadRequest(Uri.parse(widget.url));
    }
  }

  @override
  Widget build(BuildContext context) {
    return WebViewWidget(controller: _ctrl);
  }
}
