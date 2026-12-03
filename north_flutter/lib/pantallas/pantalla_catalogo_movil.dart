import 'package:material_ui/material_ui.dart';
import '../datos/catalogo_north.dart';
import '../servicios/puente_nativo_kotlin.dart';

/// Catálogo editorial nativo optimizado para pantallas táctiles de teléfono.
/// Utiliza las miniaturas locales con fondo café tostado profundo y contraste mejorado.
class PantallaCatalogoMovil extends StatefulWidget {
  final void Function(PrendaNorth prenda) alInspeccionar360;
  final void Function(PrendaNorth prenda, String talla) alAgregarCarrito;

  const PantallaCatalogoMovil({
    super.key,
    required this.alInspeccionar360,
    required this.alAgregarCarrito,
  });

  @override
  State<PantallaCatalogoMovil> createState() => _PantallaCatalogoMovilState();
}

class _PantallaCatalogoMovilState extends State<PantallaCatalogoMovil> {
  static const int _porPagina = 6;

  final ScrollController _scrollCtrl = ScrollController();
  String _categoria = 'Todas';
  int _pagina = 1;
  final Map<String, String> _tallaPorPrenda = {};
  final Set<String> _agregadasReciente = {};

  @override
  void dispose() {
    _scrollCtrl.dispose();
    super.dispose();
  }

  void _cambiarCategoria(String cat) {
    if (_categoria == cat) return;
    PuenteNativoKotlin.vibrar('seleccion');
    setState(() {
      _categoria = cat;
      _pagina = 1;
    });
    _scrollCtrl.animateTo(0, duration: const Duration(milliseconds: 260), curve: Curves.easeOut);
  }

  void _cambiarPagina(int sig) {
    PuenteNativoKotlin.vibrar('seleccion');
    setState(() => _pagina = sig);
    _scrollCtrl.animateTo(0, duration: const Duration(milliseconds: 280), curve: Curves.easeOut);
  }

  @override
  Widget build(BuildContext context) {
    final filtradas = _categoria == 'Todas'
        ? prendasNorth
        : prendasNorth.where((p) => p.categoria == _categoria).toList();
    final totalPaginas = (filtradas.length / _porPagina).ceil().clamp(1, 99);
    final pagActual = _pagina.clamp(1, totalPaginas);
    final inicio = (pagActual - 1) * _porPagina;
    final visibles = filtradas.sublist(inicio, (inicio + _porPagina).clamp(0, filtradas.length));

    return Container(
      decoration: const BoxDecoration(
        gradient: RadialGradient(
          center: Alignment(0, -0.85),
          radius: 1.25,
          colors: [Color(0xFF171514), Color(0xFF0A090A), Color(0xFF08080A)],
        ),
      ),
      child: CustomScrollView(
        controller: _scrollCtrl,
        slivers: [
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'ARCHIVO COMPLETO · ${filtradas.length} PRENDAS · PÁG. $pagActual/$totalPaginas',
                    style: const TextStyle(
                      fontSize: 10,
                      letterSpacing: 2.2,
                      color: Color(0xFFC5AF97),
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Catálogo Editorial',
                    style: TextStyle(
                      fontSize: 30,
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                      letterSpacing: 0.4,
                    ),
                  ),
                  const SizedBox(height: 14),
                  SizedBox(
                    height: 36,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: categoriasNorth.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 8),
                      itemBuilder: (_, i) {
                        final cat = categoriasNorth[i];
                        final activa = cat == _categoria;
                        return GestureDetector(
                          onTap: () => _cambiarCategoria(cat),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 14),
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: activa ? const Color(0xFFD8C7B4) : const Color(0x88121216),
                              borderRadius: BorderRadius.circular(99),
                              border: Border.all(
                                color: activa ? const Color(0xFFD8C7B4) : const Color(0x28FFFFFF),
                              ),
                            ),
                            child: Text(
                              cat.toUpperCase(),
                              style: TextStyle(
                                fontSize: 10,
                                letterSpacing: 1.4,
                                fontWeight: activa ? FontWeight.w700 : FontWeight.w500,
                                color: activa ? const Color(0xFF1A1714) : Colors.white70,
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            sliver: SliverList.separated(
              itemCount: visibles.length,
              separatorBuilder: (_, _) => const SizedBox(height: 20),
              itemBuilder: (_, i) {
                final prenda = visibles[i];
                final tallaSel = _tallaPorPrenda[prenda.id] ?? 'M';
                final agregada = _agregadasReciente.contains(prenda.id);

                return _TarjetaPrendaMovil(
                  prenda: prenda,
                  tallaSeleccionada: tallaSel,
                  agregada: agregada,
                  alCambiarTalla: (t) {
                    PuenteNativoKotlin.vibrar('seleccion');
                    setState(() => _tallaPorPrenda[prenda.id] = t);
                  },
                  alAgregar: () {
                    PuenteNativoKotlin.vibrar('robo');
                    widget.alAgregarCarrito(prenda, tallaSel);
                    setState(() => _agregadasReciente.add(prenda.id));
                    Future.delayed(const Duration(milliseconds: 1400), () {
                      if (mounted) setState(() => _agregadasReciente.remove(prenda.id));
                    });
                  },
                  alInspeccionar360: () {
                    PuenteNativoKotlin.vibrar('seleccion');
                    widget.alInspeccionar360(prenda);
                  },
                );
              },
            ),
          ),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 22, 16, 28),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  _BotonPagina(
                    etiqueta: '‹',
                    habilitado: pagActual > 1,
                    alTocar: () => _cambiarPagina(pagActual - 1),
                  ),
                  const SizedBox(width: 6),
                  ...List.generate(totalPaginas, (i) {
                    final n = i + 1;
                    final activo = n == pagActual;
                    return Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 3),
                      child: GestureDetector(
                        onTap: () => _cambiarPagina(n),
                        child: Container(
                          width: 34,
                          height: 34,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: activo ? const Color(0xFFD8C7B4) : const Color(0x66121216),
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: activo ? const Color(0xFFD8C7B4) : const Color(0x22FFFFFF),
                            ),
                          ),
                          child: Text(
                            '$n',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: activo ? FontWeight.w700 : FontWeight.w500,
                              color: activo ? const Color(0xFF1A1714) : Colors.white70,
                            ),
                          ),
                        ),
                      ),
                    );
                  }),
                  const SizedBox(width: 6),
                  _BotonPagina(
                    etiqueta: '›',
                    habilitado: pagActual < totalPaginas,
                    alTocar: () => _cambiarPagina(pagActual + 1),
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

class _TarjetaPrendaMovil extends StatelessWidget {
  final PrendaNorth prenda;
  final String tallaSeleccionada;
  final bool agregada;
  final void Function(String talla) alCambiarTalla;
  final VoidCallback alAgregar;
  final VoidCallback alInspeccionar360;

  const _TarjetaPrendaMovil({
    required this.prenda,
    required this.tallaSeleccionada,
    required this.agregada,
    required this.alCambiarTalla,
    required this.alAgregar,
    required this.alInspeccionar360,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF101014),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: const Color(0x558A7765)),
        boxShadow: const [
          BoxShadow(color: Color(0x66000000), blurRadius: 24, offset: Offset(0, 12)),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Tarjeta con fondo café tostado equilibrado para máximo contraste de prendas claras y oscuras
          GestureDetector(
            onTap: alInspeccionar360,
            child: AspectRatio(
              aspectRatio: 4 / 4.2,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Container(
                    decoration: const BoxDecoration(
                      gradient: RadialGradient(
                        center: Alignment(0, -0.08),
                        radius: 0.9,
                        colors: [Color(0xFF9B8A79), Color(0xFF6A5B4C), Color(0xFF3A3028)],
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(14),
                    child: Image.asset(prenda.miniaturaAsset, fit: BoxFit.contain),
                  ),
                  Positioned(
                    top: 12,
                    left: 12,
                    child: _EtiquetaVidrio(prenda.gramaje),
                  ),
                  const Positioned(
                    top: 12,
                    right: 12,
                    child: _EtiquetaVidrio('VISTA 360° ↗'),
                  ),
                ],
              ),
            ),
          ),
          // Barra inferior café sobrio con precio en COP
          Container(
            color: const Color(0xFF9E8A75),
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${prenda.codigo} · ${prenda.colorCorto}'.toUpperCase(),
                        style: const TextStyle(
                          fontSize: 9.5,
                          letterSpacing: 1.5,
                          color: Color(0xB316120F),
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        prenda.nombre,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF16120F),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  formatearCOP(prenda.precio),
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF16120F),
                  ),
                ),
              ],
            ),
          ),
          // Detalles técnicos y acciones táctiles
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 9,
                      height: 9,
                      decoration: BoxDecoration(
                        color: Color(prenda.colorAcentoHex),
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white30),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        '${prenda.tela} · ${prenda.ubicacionLogo}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 11.5, color: Color(0xFFD8C7B4)),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  prenda.detalleConfeccion,
                  style: const TextStyle(fontSize: 12, height: 1.4, color: Colors.white70),
                ),
                const SizedBox(height: 14),
                Row(
                  children: tallasNorth.map((t) {
                    final sel = t == tallaSeleccionada;
                    return Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: GestureDetector(
                        onTap: () => alCambiarTalla(t),
                        child: Container(
                          width: 34,
                          height: 34,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: sel ? const Color(0xFFD8C7B4) : const Color(0x12FFFFFF),
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: sel ? const Color(0xFFD8C7B4) : const Color(0x28FFFFFF),
                            ),
                          ),
                          child: Text(
                            t,
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: sel ? const Color(0xFF1A1714) : Colors.white70,
                            ),
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: ElevatedButton(
                        onPressed: alAgregar,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: agregada ? const Color(0xFFC5AF97) : const Color(0x1FFFFFFF),
                          foregroundColor: agregada ? const Color(0xFF1A1714) : Colors.white,
                          elevation: 0,
                          shape: const StadiumBorder(),
                          side: const BorderSide(color: Color(0x33FFFFFF)),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                        ),
                        child: Text(
                          agregada ? '✓ AÑADIDO ($tallaSeleccionada)' : 'AÑADIR AL CARRITO',
                          style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, letterSpacing: 1.3),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    OutlinedButton(
                      onPressed: alInspeccionar360,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: const Color(0xFFD8C7B4),
                        side: const BorderSide(color: Color(0x66D8C7B4)),
                        shape: const StadiumBorder(),
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                      ),
                      child: const Text(
                        '3D 360°',
                        style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, letterSpacing: 1.3),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _EtiquetaVidrio extends StatelessWidget {
  final String texto;

  const _EtiquetaVidrio(this.texto);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: const Color(0xAAFFFFFF),
        borderRadius: BorderRadius.circular(99),
      ),
      child: Text(
        texto,
        style: const TextStyle(
          fontSize: 9.5,
          letterSpacing: 1.3,
          fontWeight: FontWeight.w700,
          color: Color(0xFF1A1714),
        ),
      ),
    );
  }
}

class _BotonPagina extends StatelessWidget {
  final String etiqueta;
  final bool habilitado;
  final VoidCallback alTocar;

  const _BotonPagina({
    required this.etiqueta,
    required this.habilitado,
    required this.alTocar,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: habilitado ? alTocar : null,
      child: Opacity(
        opacity: habilitado ? 1 : 0.3,
        child: Container(
          width: 34,
          height: 34,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: const Color(0x66121216),
            shape: BoxShape.circle,
            border: Border.all(color: const Color(0x28FFFFFF)),
          ),
          child: Text(etiqueta, style: const TextStyle(fontSize: 16, color: Colors.white)),
        ),
      ),
    );
  }
}
