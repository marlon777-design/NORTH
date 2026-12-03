import 'dart:io';
import 'package:flutter/services.dart';

/// Servidor HTTP local embebido en `127.0.0.1` que sirve el paquete compilado Three.js
/// (`assets/web/`) de forma 100% offline para las vistas WebGL 3D en Android.
class ServidorWebglLocal {
  HttpServer? _servidor;
  int _puerto = 0;

  int get puerto => _puerto;
  String get urlBase => 'http://127.0.0.1:$_puerto';

  /// Inicia el servidor en un puerto libre de loopback si aún no está activo.
  Future<void> iniciar() async {
    if (_servidor != null) return;
    _servidor = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    _puerto = _servidor!.port;
    _servidor!.listen(_manejarPeticion);
  }

  Future<void> _manejarPeticion(HttpRequest peticion) async {
    try {
      var ruta = peticion.uri.path;
      if (ruta == '/' || ruta.isEmpty) ruta = '/index.html';
      if (ruta.startsWith('/')) ruta = ruta.substring(1);

      final claveAsset = 'assets/web/$ruta';
      final ByteData datos = await rootBundle.load(claveAsset);
      final bytes = datos.buffer.asUint8List(datos.offsetInBytes, datos.lengthInBytes);

      peticion.response.headers.set('Content-Type', _tipoMime(ruta));
      peticion.response.headers.set('Cache-Control', 'public, max-age=3600');
      peticion.response.headers.set('Access-Control-Allow-Origin', '*');
      peticion.response.add(bytes);
    } catch (_) {
      peticion.response.statusCode = HttpStatus.notFound;
    } finally {
      await peticion.response.close();
    }
  }

  String _tipoMime(String ruta) {
    final lower = ruta.toLowerCase();
    if (lower.endsWith('.html')) return 'text/html; charset=utf-8';
    if (lower.endsWith('.js')) return 'application/javascript; charset=utf-8';
    if (lower.endsWith('.css')) return 'text/css; charset=utf-8';
    if (lower.endsWith('.glb')) return 'model/gltf-binary';
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.svg')) return 'image/svg+xml';
    if (lower.endsWith('.json')) return 'application/json';
    return 'application/octet-stream';
  }

  /// Detiene limpiamente el servidor al cerrar la app.
  Future<void> detener() async {
    await _servidor?.close(force: true);
    _servidor = null;
  }
}
