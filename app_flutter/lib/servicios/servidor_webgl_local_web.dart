/// Implementación web de [ServidorWebglLocal] que apunta al mismo host del navegador en puerto 4173.
class ServidorWebglLocal {
  int get puerto => 4173;
  String get urlBase {
    final host = Uri.base.host.isEmpty ? '127.0.0.1' : Uri.base.host;
    return 'http://$host:4173';
  }

  Future<void> iniciar() async {}

  Future<void> detener() async {}
}
