import 'package:flutter_test/flutter_test.dart';
import 'package:north_flutter/datos/catalogo_north.dart';

void main() {
  test('El catálogo móvil NORTH contiene las 30 prendas y formatea COP', () {
    expect(prendasNorth.length, 30);
    expect(formatearCOP(149000), '\$149.000 COP');
  });
}
