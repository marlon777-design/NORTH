import 'package:material_ui/material_ui.dart';

/// Visor WebGL para Flutter Web usando `HtmlElementView.fromTagName` (`iframe`).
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
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      widget.alTerminarCarga?.call();
    });
  }

  @override
  Widget build(BuildContext context) {
    return HtmlElementView.fromTagName(
      key: ValueKey(widget.url),
      tagName: 'iframe',
      onElementCreated: (el) {
        final dynamic iframe = el;
        iframe.src = widget.url;
        iframe.style.border = 'none';
        iframe.style.width = '100%';
        iframe.style.height = '100%';
      },
    );
  }
}
