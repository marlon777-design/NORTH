import 'package:material_ui/material_ui.dart';
import 'package:webview_flutter/webview_flutter.dart';
import '../datos/catalogo_north.dart';
import '../servicios/puente_nativo_kotlin.dart';

/// Visor 3D 360° en pantalla completa dentro de Flutter, usando el motor WebGL local
/// para inspeccionar costuras, botones y tipografía `North` directamente en el teléfono.
class PantallaVisor360Movil extends StatefulWidget {
  final PrendaNorth prendaInicial;
  final String urlBaseServidor;
  final void Function(PrendaNorth prenda, String talla) alAgregarCarrito;

  const PantallaVisor360Movil({
    super.key,
    required this.prendaInicial,
    required this.urlBaseServidor,
    required this.alAgregarCarrito,
  });

  @override
  State<PantallaVisor360Movil> createState() => _PantallaVisor360MovilState();
}

class _PantallaVisor360MovilState extends State<PantallaVisor360Movil> {
  late PrendaNorth _prendaActual;
  late final WebViewController _ctrl;
  bool _cargando = true;

  @override
  void initState() {
    super.initState();
    _prendaActual = widget.prendaInicial;
    _ctrl = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFFC8B9A6))
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageFinished: (_) {
            if (mounted) setState(() => _cargando = false);
          },
        ),
      )
      ..loadRequest(
        Uri.parse('${widget.urlBaseServidor}/?app=flutter&visor=${_prendaActual.id}#catalogo'),
      );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFC8B9A6),
      body: Stack(
        children: [
          WebViewWidget(controller: _ctrl),
          if (_cargando)
            const Center(
              child: CircularProgressIndicator(color: Color(0xFFD8C7B4)),
            ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.only(top: 12, right: 14),
              child: Align(
                alignment: Alignment.topRight,
                child: Material(
                  color: const Color(0xAA121216),
                  shape: const CircleBorder(),
                  child: IconButton(
                    onPressed: () {
                      PuenteNativoKotlin.vibrar('seleccion');
                      Navigator.of(context).pop();
                    },
                    icon: const Icon(Icons.close, color: Colors.white),
                    tooltip: 'Cerrar visor 360°',
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
