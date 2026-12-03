import 'package:material_ui/material_ui.dart';
import '../datos/catalogo_north.dart';
import '../servicios/puente_nativo_kotlin.dart';

/// Hoja modal inferior móvil del carrito de compras NORTH.
class PanelCarritoMovil extends StatefulWidget {
  final List<ItemCarritoNorth> elementos;
  final void Function(String clave, int delta) alActualizarCantidad;
  final void Function(String clave) alEliminar;
  final VoidCallback alVaciar;
  final VoidCallback alIrCatalogo;

  const PanelCarritoMovil({
    super.key,
    required this.elementos,
    required this.alActualizarCantidad,
    required this.alEliminar,
    required this.alVaciar,
    required this.alIrCatalogo,
  });

  @override
  State<PanelCarritoMovil> createState() => _PanelCarritoMovilState();
}

class _PanelCarritoMovilState extends State<PanelCarritoMovil> {
  bool _confirmado = false;

  @override
  Widget build(BuildContext context) {
    final cantidadTotal = widget.elementos.fold<int>(0, (s, e) => s + e.cantidad);
    final subtotal = widget.elementos.fold<int>(0, (s, e) => s + e.prenda.precio * e.cantidad);
    final envio = subtotal == 0 ? 0 : (subtotal >= 350000 ? 0 : 18000);
    final total = subtotal + envio;

    return Container(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.of(context).size.height * 0.86,
      ),
      decoration: const BoxDecoration(
        color: Color(0xFF0E0E13),
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        border: Border(
          top: BorderSide(color: Color(0x2EFFFFFF)),
        ),
      ),
      child: SafeArea(
        top: false,
        child: Column(
          children: [
            const SizedBox(height: 10),
            Container(
              width: 42,
              height: 4,
              decoration: BoxDecoration(
                color: Colors.white24,
                borderRadius: BorderRadius.circular(99),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 14, 16, 14),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'NORTH · BOLSA DE COMPRA',
                        style: TextStyle(
                          fontSize: 10,
                          letterSpacing: 2.2,
                          color: Color(0xFFC9B49C),
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Tu Selección ($cantidadTotal)',
                        style: const TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w600,
                          color: Colors.white,
                        ),
                      ),
                    ],
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close, color: Colors.white70),
                  ),
                ],
              ),
            ),
            const Divider(height: 1, color: Color(0x1AFFFFFF)),
            Expanded(
              child: widget.elementos.isEmpty
                  ? Center(
                      child: Padding(
                        padding: const EdgeInsets.all(28),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.shopping_bag_outlined, size: 42, color: Colors.white38),
                            const SizedBox(height: 12),
                            const Text(
                              'Tu bolsa está vacía',
                              style: TextStyle(fontSize: 19, color: Colors.white, fontWeight: FontWeight.w500),
                            ),
                            const SizedBox(height: 6),
                            const Text(
                              'Explora el catálogo y selecciona tus prendas y tallas favoritas.',
                              textAlign: TextAlign.center,
                              style: TextStyle(fontSize: 13, color: Colors.white54),
                            ),
                            const SizedBox(height: 18),
                            OutlinedButton(
                              onPressed: () {
                                Navigator.of(context).pop();
                                widget.alIrCatalogo();
                              },
                              style: OutlinedButton.styleFrom(
                                foregroundColor: Colors.white,
                                side: const BorderSide(color: Color(0x44FFFFFF)),
                                shape: const StadiumBorder(),
                                padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
                              ),
                              child: const Text('IR AL CATÁLOGO', style: TextStyle(fontSize: 11, letterSpacing: 1.6)),
                            ),
                          ],
                        ),
                      ),
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.all(16),
                      itemCount: widget.elementos.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 10),
                      itemBuilder: (_, idx) {
                        final item = widget.elementos[idx];
                        return Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: const Color(0x0AFFFFFF),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: const Color(0x1EFFFFFF)),
                          ),
                          child: Row(
                            children: [
                              Container(
                                width: 62,
                                height: 74,
                                padding: const EdgeInsets.all(4),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF7D6C5B),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Image.asset(
                                  item.prenda.miniaturaAsset,
                                  fit: BoxFit.contain,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            item.prenda.nombre,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 13,
                                              fontWeight: FontWeight.w600,
                                              color: Colors.white,
                                            ),
                                          ),
                                        ),
                                        IconButton(
                                          onPressed: () => widget.alEliminar(item.clave),
                                          visualDensity: VisualDensity.compact,
                                          icon: const Icon(Icons.close, size: 16, color: Colors.white54),
                                        ),
                                      ],
                                    ),
                                    Text(
                                      '${item.prenda.colorCorto} · Talla ${item.talla}',
                                      style: const TextStyle(fontSize: 11, color: Colors.white60),
                                    ),
                                    const SizedBox(height: 8),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Row(
                                          children: [
                                            _BotonCantidad(
                                              etiqueta: '−',
                                              alTocar: () => widget.alActualizarCantidad(item.clave, -1),
                                            ),
                                            Padding(
                                              padding: const EdgeInsets.symmetric(horizontal: 10),
                                              child: Text(
                                                '${item.cantidad}',
                                                style: const TextStyle(color: Colors.white, fontSize: 13),
                                              ),
                                            ),
                                            _BotonCantidad(
                                              etiqueta: '+',
                                              alTocar: () => widget.alActualizarCantidad(item.clave, 1),
                                            ),
                                          ],
                                        ),
                                        Text(
                                          formatearCOP(item.prenda.precio * item.cantidad),
                                          style: const TextStyle(
                                            color: Color(0xFFD8C7B4),
                                            fontWeight: FontWeight.w600,
                                            fontSize: 12.5,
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
                      },
                    ),
            ),
            if (widget.elementos.isNotEmpty)
              Container(
                padding: const EdgeInsets.fromLTRB(20, 14, 20, 16),
                decoration: const BoxDecoration(
                  color: Color(0x40000000),
                  border: Border(top: BorderSide(color: Color(0x1AFFFFFF))),
                ),
                child: Column(
                  children: [
                    _FilaResumen('Subtotal ($cantidadTotal)', formatearCOP(subtotal)),
                    const SizedBox(height: 4),
                    _FilaResumen(
                      'Envío estimado',
                      envio == 0 ? 'Cortesía NORTH' : formatearCOP(envio),
                    ),
                    const Divider(height: 18, color: Color(0x1AFFFFFF)),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Total',
                          style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: Colors.white),
                        ),
                        Text(
                          formatearCOP(total),
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Colors.white),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: () {
                          PuenteNativoKotlin.vibrar('escape');
                          setState(() => _confirmado = true);
                          Future.delayed(const Duration(seconds: 3), () {
                            if (mounted) setState(() => _confirmado = false);
                          });
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.white,
                          foregroundColor: const Color(0xFF08080A),
                          shape: const StadiumBorder(),
                          padding: const EdgeInsets.symmetric(vertical: 14),
                        ),
                        child: Text(
                          _confirmado ? '✓ PEDIDO NORTH CONFIRMADO' : 'FINALIZAR COMPRA',
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.8),
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: widget.alVaciar,
                      child: const Text(
                        'VACIAR SELECCIÓN',
                        style: TextStyle(fontSize: 10, letterSpacing: 1.5, color: Colors.white38),
                      ),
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

class _BotonCantidad extends StatelessWidget {
  final String etiqueta;
  final VoidCallback alTocar;

  const _BotonCantidad({required this.etiqueta, required this.alTocar});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: alTocar,
      borderRadius: BorderRadius.circular(99),
      child: Container(
        width: 26,
        height: 26,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: const Color(0x1AFFFFFF),
          shape: BoxShape.circle,
          border: Border.all(color: const Color(0x28FFFFFF)),
        ),
        child: Text(etiqueta, style: const TextStyle(color: Colors.white, fontSize: 14)),
      ),
    );
  }
}

class _FilaResumen extends StatelessWidget {
  final String etiqueta;
  final String valor;

  const _FilaResumen(this.etiqueta, this.valor);

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(etiqueta, style: const TextStyle(fontSize: 12, color: Colors.white54)),
        Text(valor, style: const TextStyle(fontSize: 12, color: Colors.white70)),
      ],
    );
  }
}
