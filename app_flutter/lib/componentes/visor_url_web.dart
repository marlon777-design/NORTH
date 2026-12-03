import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'package:material_ui/material_ui.dart';

/// Visor WebGL para Flutter Web usando `HtmlElementView.fromTagName` (`iframe`)
/// con `dart:js_interop_unsafe` compatible con compilación release y Wasm.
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
        final obj = el as JSObject;
        obj.setProperty('src'.toJS, widget.url.toJS);
        final style = obj.getProperty('style'.toJS) as JSObject?;
        if (style != null) {
          style.setProperty('border'.toJS, 'none'.toJS);
          style.setProperty('width'.toJS, '100%'.toJS);
          style.setProperty('height'.toJS, '100%'.toJS);
        }
      },
    );
  }
}
