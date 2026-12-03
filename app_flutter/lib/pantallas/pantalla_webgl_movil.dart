import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../servicios/puente_nativo_kotlin.dart';

/// Contenedor WebGL 3D adaptado a teléfono para las experiencias `#inicio` (Galería 3D)
/// y `#juego` (Atraco Nocturno en primera persona), conectado a háptica Kotlin.
class PantallaWebglMovil extends StatefulWidget {
  final String urlDestino;
  final bool esModoJuego;

  const PantallaWebglMovil({
    super.key,
    required this.urlDestino,
    required this.esModoJuego,
  });

  @override
  State<PantallaWebglMovil> createState() => _PantallaWebglMovilState();
}

class _PantallaWebglMovilState extends State<PantallaWebglMovil> {
  late final WebViewController _ctrl;
  bool _cargando = true;

  @override
  void initState() {
    super.initState();
    if (widget.esModoJuego) {
      PuenteNativoKotlin.mantenerPantallaEncendida(true);
    }

    _ctrl = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFF08080A))
      ..addJavaScriptChannel(
        'NorthNativo',
        onMessageReceived: (msg) {
          PuenteNativoKotlin.vibrar(msg.message);
        },
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageFinished: (_) {
            if (mounted) setState(() => _cargando = false);
          },
        ),
      )
      ..loadRequest(Uri.parse(widget.urlDestino));
  }

  @override
  void didUpdateWidget(covariant PantallaWebglMovil oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.esModoJuego != widget.esModoJuego) {
      PuenteNativoKotlin.mantenerPantallaEncendida(widget.esModoJuego);
    }
    if (oldWidget.urlDestino != widget.urlDestino) {
      setState(() => _cargando = true);
      _ctrl.loadRequest(Uri.parse(widget.urlDestino));
    }
  }

  @override
  void dispose() {
    if (widget.esModoJuego) {
      PuenteNativoKotlin.mantenerPantallaEncendida(false);
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        WebViewWidget(controller: _ctrl),
        if (_cargando)
          const ColoredBox(
            color: Color(0xFF08080A),
            child: Center(
              child: CircularProgressIndicator(color: Color(0xFFD8C7B4)),
            ),
          ),
      ],
    );
  }
}
