import 'package:material_ui/material_ui.dart';
import '../componentes/visor_url_adaptativo.dart';
import '../datos/catalogo_north.dart';
import '../servicios/puente_nativo_kotlin.dart';

/// Modal nativo a pantalla completa para inspeccionar una prenda NORTH en 3D 360°
/// sobre el visor WebGL interactivo.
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
  bool _cargando = true;

  @override
  void initState() {
    super.initState();
    _prendaActual = widget.prendaInicial;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFC8B9A6),
      body: Stack(
        children: [
          VisorUrlAdaptativo(
            url: '${widget.urlBaseServidor}/?app=flutter&visor=${_prendaActual.id}#catalogo',
            colorFondo: const Color(0xFFC8B9A6),
            alTerminarCarga: () {
              if (mounted) setState(() => _cargando = false);
            },
          ),
          if (_cargando)
            const Center(
              child: CircularProgressIndicator(color: Color(0xFFD8C7B4)),
            ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              child: Row(
                children: [
                  GestureDetector(
                    onTap: () {
                      PuenteNativoKotlin.vibrar('seleccion');
                      Navigator.of(context).pop();
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                      decoration: BoxDecoration(
                        color: const Color(0xCC121216),
                        borderRadius: BorderRadius.circular(99),
                        border: Border.all(color: const Color(0x44FFFFFF)),
                      ),
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.arrow_back, size: 15, color: Colors.white),
                          SizedBox(width: 6),
                          Text(
                            'Volver al catálogo',
                            style: TextStyle(fontSize: 12, color: Colors.white, fontWeight: FontWeight.w600),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
