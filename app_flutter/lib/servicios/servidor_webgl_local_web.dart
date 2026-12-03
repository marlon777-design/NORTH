/// Implementación web de [ServidorWebglLocal] que apunta al servidor local de vistas 3D.
class ServidorWebglLocal {
  int get puerto => 4173;
  String get urlBase => 'http://127.0.0.1:4173';

  Future<void> iniciar() async {}

  Future<void> detener() async {}
}
