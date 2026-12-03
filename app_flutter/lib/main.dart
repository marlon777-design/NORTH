import 'dart:convert';
import 'dart:ui';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'datos/catalogo_north.dart';
import 'pantallas/pantalla_carrito_movil.dart';
import 'pantallas/pantalla_catalogo_movil.dart';
import 'pantallas/pantalla_visor_360_movil.dart';
import 'pantallas/pantalla_webgl_movil.dart';
import 'servicios/puente_nativo_kotlin.dart';
import 'servicios/servidor_webgl_local.dart';

/// Punto de entrada de la aplicación móvil Android NORTH en Flutter + Kotlin.
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final servidor = ServidorWebglLocal();
  await servidor.iniciar();
  runApp(AplicacionNorthMovil(servidorWebgl: servidor));
}

class AplicacionNorthMovil extends StatelessWidget {
  final ServidorWebglLocal servidorWebgl;

  const AplicacionNorthMovil({super.key, required this.servidorWebgl});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NORTH — Estudio 3D & Colección',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark(useMaterial3: true).copyWith(
        scaffoldBackgroundColor: const Color(0xFF08080A),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFFD8C7B4),
          surface: Color(0xFF0E0E13),
        ),
      ),
      home: PantallaPrincipalNorth(servidorWebgl: servidorWebgl),
    );
  }
}

enum SeccionNorth { inicio, catalogo, juego }

class PantallaPrincipalNorth extends StatefulWidget {
  final ServidorWebglLocal servidorWebgl;

  const PantallaPrincipalNorth({super.key, required this.servidorWebgl});

  @override
  State<PantallaPrincipalNorth> createState() => _PantallaPrincipalNorthState();
}

class _PantallaPrincipalNorthState extends State<PantallaPrincipalNorth> {
  static const String _claveCarrito = 'north_flutter_carrito_v1';

  SeccionNorth _seccion = SeccionNorth.inicio;
  List<ItemCarritoNorth> _carrito = [];
  bool _modalAbierto = false;

  @override
  void initState() {
    super.initState();
    _cargarCarrito();
  }

  Future<void> _cargarCarrito() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final bruto = prefs.getString(_claveCarrito);
      if (bruto == null) return;
      final lista = (jsonDecode(bruto) as List).cast<Map<String, dynamic>>();
      final cargados = <ItemCarritoNorth>[];
      for (final m in lista) {
        final id = m['id']?.toString() ?? '';
        final talla = m['talla']?.toString() ?? 'M';
        final cant = (m['cantidad'] as num?)?.toInt() ?? 1;
        final prenda = prendasNorth.where((p) => p.id == id).firstOrNull;
        if (prenda != null && cant > 0) {
          cargados.add(ItemCarritoNorth(
            clave: '$id::$talla',
            prenda: prenda,
            talla: talla,
            cantidad: cant,
          ));
        }
      }
      if (mounted) setState(() => _carrito = cargados);
    } catch (_) {
      // Ignorar errores de lectura local
    }
  }

  Future<void> _guardarCarrito() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final datos = _carrito
          .map((e) => {'id': e.prenda.id, 'talla': e.talla, 'cantidad': e.cantidad})
          .toList();
      await prefs.setString(_claveCarrito, jsonEncode(datos));
    } catch (_) {
      // Ignorar errores de escritura
    }
  }

  void _agregarAlCarrito(PrendaNorth prenda, String talla) {
    final clave = '${prenda.id}::$talla';
    setState(() {
      final idx = _carrito.indexWhere((e) => e.clave == clave);
      if (idx >= 0) {
        _carrito[idx] = _carrito[idx].copiarCon(cantidad: _carrito[idx].cantidad + 1);
      } else {
        _carrito = [
          ..._carrito,
          ItemCarritoNorth(clave: clave, prenda: prenda, talla: talla, cantidad: 1),
        ];
      }
    });
    _guardarCarrito();
  }

  void _actualizarCantidad(String clave, int delta) {
    setState(() {
      _carrito = _carrito
          .map((e) => e.clave == clave ? e.copiarCon(cantidad: e.cantidad + delta) : e)
          .where((e) => e.cantidad > 0)
          .toList();
    });
    _guardarCarrito();
  }

  void _eliminarItem(String clave) {
    setState(() => _carrito = _carrito.where((e) => e.clave != clave).toList());
    _guardarCarrito();
  }

  void _vaciarCarrito() {
    setState(() => _carrito = []);
    _guardarCarrito();
  }

  Future<void> _abrirCarrito() async {
    PuenteNativoKotlin.vibrar('seleccion');
    setState(() => _modalAbierto = true);
    try {
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.transparent,
        builder: (_) => StatefulBuilder(
          builder: (ctx, setModalState) => PanelCarritoMovil(
            elementos: _carrito,
            alActualizarCantidad: (k, d) {
              _actualizarCantidad(k, d);
              setModalState(() {});
            },
            alEliminar: (k) {
              _eliminarItem(k);
              setModalState(() {});
            },
            alVaciar: () {
              _vaciarCarrito();
              setModalState(() {});
            },
            alIrCatalogo: () => setState(() => _seccion = SeccionNorth.catalogo),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _modalAbierto = false);
    }
  }

  void _abrirVisor360(PrendaNorth prenda) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => PantallaVisor360Movil(
          prendaInicial: prenda,
          urlBaseServidor: widget.servidorWebgl.urlBase,
          alAgregarCarrito: _agregarAlCarrito,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final totalArticulos = _carrito.fold<int>(0, (s, e) => s + e.cantidad);
    final base = widget.servidorWebgl.urlBase;

    return Scaffold(
      backgroundColor: const Color(0xFF08080A),
      body: Column(
        children: [
          // Cabecera glassmorphism adaptada a SafeArea superior
          ClipRect(
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
              child: SafeArea(
                bottom: false,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
                  decoration: const BoxDecoration(
                    color: Color(0x99121216),
                    border: Border(bottom: BorderSide(color: Color(0x28FFFFFF))),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      GestureDetector(
                        onTap: () {
                          PuenteNativoKotlin.vibrar('seleccion');
                          setState(() => _seccion = SeccionNorth.inicio);
                        },
                        child: const Text(
                          'NORTH',
                          style: TextStyle(
                            fontFamily: 'serif',
                            fontSize: 22,
                            letterSpacing: 4.8,
                            fontWeight: FontWeight.w600,
                            color: Colors.white,
                          ),
                        ),
                      ),
                  GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: _abrirCarrito,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: const Color(0x99121216),
                        borderRadius: BorderRadius.circular(99),
                        border: Border.all(color: const Color(0x2EFFFFFF)),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.shopping_bag_outlined, size: 16, color: Colors.white),
                          const SizedBox(width: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                            decoration: BoxDecoration(
                              color: totalArticulos > 0
                                  ? const Color(0xFFD8C7B4)
                                  : const Color(0x24FFFFFF),
                              borderRadius: BorderRadius.circular(99),
                            ),
                            child: Text(
                              '$totalArticulos',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: totalArticulos > 0 ? const Color(0xFF1A1714) : Colors.white70,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            ),
          ),
          ),

          // Contenido principal según pestaña activa (desactiva puntero del iframe cuando hay modal abierto)
          Expanded(
            child: IgnorePointer(
              ignoring: _modalAbierto,
              child: switch (_seccion) {
                SeccionNorth.inicio => PantallaWebglMovil(
                    key: const ValueKey('inicio'),
                    urlDestino: '$base/?app=flutter#inicio',
                    esModoJuego: false,
                  ),
                SeccionNorth.catalogo => PantallaCatalogoMovil(
                    alInspeccionar360: _abrirVisor360,
                    alAgregarCarrito: _agregarAlCarrito,
                  ),
                SeccionNorth.juego => PantallaWebglMovil(
                    key: const ValueKey('juego'),
                    urlDestino: '$base/?app=flutter#juego',
                    esModoJuego: true,
                  ),
              },
            ),
          ),
        ],
      ),

      // Barra inferior ergonómica para pulgar en teléfonos Android
      bottomNavigationBar: SafeArea(
        top: false,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          decoration: const BoxDecoration(
            color: Color(0xF20B0B0F),
            border: Border(top: BorderSide(color: Color(0x1EFFFFFF))),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _ItemBarraInferior(
                icono: Icons.view_in_ar_outlined,
                etiqueta: 'Inicio 3D',
                activo: _seccion == SeccionNorth.inicio,
                alTocar: () {
                  PuenteNativoKotlin.vibrar('seleccion');
                  setState(() => _seccion = SeccionNorth.inicio);
                },
              ),
              _ItemBarraInferior(
                icono: Icons.grid_view_rounded,
                etiqueta: 'Catálogo',
                activo: _seccion == SeccionNorth.catalogo,
                alTocar: () {
                  PuenteNativoKotlin.vibrar('seleccion');
                  setState(() => _seccion = SeccionNorth.catalogo);
                },
              ),
              _ItemBarraInferior(
                icono: Icons.sports_esports_outlined,
                etiqueta: 'Juego',
                activo: _seccion == SeccionNorth.juego,
                alTocar: () {
                  PuenteNativoKotlin.vibrar('seleccion');
                  setState(() => _seccion = SeccionNorth.juego);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ItemBarraInferior extends StatelessWidget {
  final IconData icono;
  final String etiqueta;
  final bool activo;
  final VoidCallback alTocar;

  const _ItemBarraInferior({
    required this.icono,
    required this.etiqueta,
    required this.activo,
    required this.alTocar,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: alTocar,
      behavior: HitTestBehavior.opaque,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
        decoration: BoxDecoration(
          color: activo ? const Color(0x28D8C7B4) : Colors.transparent,
          borderRadius: BorderRadius.circular(99),
          border: Border.all(color: activo ? const Color(0x66D8C7B4) : Colors.transparent),
        ),
        child: Row(
          children: [
            Icon(icono, size: 18, color: activo ? const Color(0xFFD8C7B4) : Colors.white60),
            const SizedBox(width: 6),
            Text(
              etiqueta,
              style: TextStyle(
                fontSize: 12,
                fontWeight: activo ? FontWeight.w700 : FontWeight.w500,
                color: activo ? const Color(0xFFD8C7B4) : Colors.white60,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
