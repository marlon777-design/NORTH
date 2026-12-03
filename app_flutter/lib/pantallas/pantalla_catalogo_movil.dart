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
                      fontFamily: 'serif',
                      fontSize: 32,
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                      letterSpacing: 0.5,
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
          SliverLayoutBuilder(
            builder: (ctx, constraints) {
              final ancho = constraints.crossAxisExtent;
              final columnas = ancho >= 1024 ? 3 : ancho >= 640 ? 2 : 1;
              final padHorizontal = ancho >= 1024 ? 32.0 : 16.0;

              Widget construirTarjeta(int i) {
                final prenda = visibles[i];
                final tallaSel = _tallaPorPrenda[prenda.id] ?? 'M';
                final agregada = _agregadasReciente.contains(prenda.id);

                return _TarjetaPrendaMovil(
                  key: ValueKey('${prenda.id}-$pagActual'),
                  indice: i,
                  scrollCtrl: _scrollCtrl,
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
              }

              if (columnas == 1) {
                return SliverPadding(
                  padding: EdgeInsets.symmetric(horizontal: padHorizontal),
                  sliver: SliverList.separated(
                    itemCount: visibles.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 20),
                    itemBuilder: (_, i) => construirTarjeta(i),
                  ),
                );
              }

              return SliverPadding(
                padding: EdgeInsets.symmetric(horizontal: padHorizontal),
                sliver: SliverGrid.builder(
                  itemCount: visibles.length,
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: columnas,
                    mainAxisSpacing: 22,
                    crossAxisSpacing: 22,
                    mainAxisExtent: columnas == 3 ? 585 : 610,
                  ),
                  itemBuilder: (_, i) => construirTarjeta(i),
                ),
              );
            },
          ),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 22, 16, 28),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  _BotonPagina(
                    icono: Icons.chevron_left,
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
                    icono: Icons.chevron_right,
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

class _TarjetaPrendaMovil extends StatefulWidget {
  final int indice;
  final ScrollController scrollCtrl;
  final PrendaNorth prenda;
  final String tallaSeleccionada;
  final bool agregada;
  final void Function(String talla) alCambiarTalla;
  final VoidCallback alAgregar;
  final VoidCallback alInspeccionar360;

  const _TarjetaPrendaMovil({
    super.key,
    required this.indice,
    required this.scrollCtrl,
    required this.prenda,
    required this.tallaSeleccionada,
    required this.agregada,
    required this.alCambiarTalla,
    required this.alAgregar,
    required this.alInspeccionar360,
  });

  @override
  State<_TarjetaPrendaMovil> createState() => _TarjetaPrendaMovilState();
}

class _TarjetaPrendaMovilState extends State<_TarjetaPrendaMovil> {
  final GlobalKey _tarjetaKey = GlobalKey();

  double _calcularNormViewport(BuildContext context) {
    final ro = _tarjetaKey.currentContext?.findRenderObject();
    if (ro is! RenderBox || !ro.hasSize) return 0.0;
    final alturaPantalla = MediaQuery.sizeOf(context).height;
    if (alturaPantalla <= 0) return 0.0;
    final posY = ro.localToGlobal(Offset.zero).dy + ro.size.height * 0.5;
    return ((alturaPantalla * 0.5 - posY) / (alturaPantalla * 0.72)).clamp(-1.0, 1.0);
  }

  @override
  Widget build(BuildContext context) {
    final prenda = widget.prenda;

    return RepaintBoundary(
      child: Container(
        key: _tarjetaKey,
        decoration: BoxDecoration(
          color: const Color(0xFF101014),
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: const Color(0x88C6B6A2)),
          boxShadow: const [
            BoxShadow(color: Color(0x55000000), blurRadius: 18, offset: Offset(0, 10)),
          ],
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Tarjeta con fondo beige cálido mate + paralaje ligero solo al hacer scroll
            GestureDetector(
              onTap: widget.alInspeccionar360,
              child: AspectRatio(
                aspectRatio: 1.05,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    Container(
                      decoration: const BoxDecoration(
                        gradient: RadialGradient(
                          center: Alignment(0, -0.08),
                          radius: 0.92,
                          colors: [Color(0xFFC7B9A6), Color(0xFFB7A793), Color(0xFFA3927D)],
                        ),
                      ),
                    ),
                    AnimatedBuilder(
                      animation: widget.scrollCtrl,
                      builder: (ctx, imgChild) {
                        final norm = _calcularNormViewport(ctx);
                        final paralajeY = norm * -14.0;
                        final zoomPrenda = 0.97 + (1.0 - norm.abs()) * 0.06;
                        return Transform.translate(
                          offset: Offset(0, paralajeY),
                          child: Transform.scale(
                            scale: zoomPrenda,
                            child: imgChild,
                          ),
                        );
                      },
                      child: Image.asset(
                        prenda.miniaturaAsset,
                        fit: BoxFit.cover,
                        cacheWidth: 680,
                      ),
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
            // Barra inferior beige sobrio con precio en COP
            Container(
              color: const Color(0xFFC8B9A6),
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
                            color: Color(0xB31A1714),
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
                            color: Color(0xFF1A1714),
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
                      color: Color(0xFF1A1714),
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
                      final sel = t == widget.tallaSeleccionada;
                      return Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: GestureDetector(
                          onTap: () => widget.alCambiarTalla(t),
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
                          onPressed: widget.alAgregar,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: widget.agregada ? const Color(0xFFC5AF97) : const Color(0x1FFFFFFF),
                            foregroundColor: widget.agregada ? const Color(0xFF1A1714) : Colors.white,
                            elevation: 0,
                            shape: const StadiumBorder(),
                            side: const BorderSide(color: Color(0x33FFFFFF)),
                            padding: const EdgeInsets.symmetric(vertical: 12),
                          ),
                          child: widget.agregada
                              ? Row(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(Icons.check, size: 13, color: Color(0xFF1A1714)),
                                    const SizedBox(width: 4),
                                    Text(
                                      'AÑADIDO (${widget.tallaSeleccionada})',
                                      style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, letterSpacing: 1.1),
                                    ),
                                  ],
                                )
                              : const Text(
                                  'AÑADIR AL CARRITO',
                                  style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, letterSpacing: 1.3),
                                ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      OutlinedButton(
                        onPressed: widget.alInspeccionar360,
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
  final IconData icono;
  final bool habilitado;
  final VoidCallback alTocar;

  const _BotonPagina({
    required this.icono,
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
          child: Icon(icono, size: 18, color: Colors.white),
        ),
      ),
    );
  }
}
