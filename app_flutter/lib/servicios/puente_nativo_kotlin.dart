import 'package:flutter/services.dart';

/// Puente hacia la capa nativa Android en Kotlin (`MainActivity.kt`).
/// Proporciona retroalimentación háptica diferenciada, bloqueo de reposo de pantalla
/// durante el juego 3D y lectura de metadatos del teléfono.
class PuenteNativoKotlin {
  static const MethodChannel _canal = MethodChannel('com.north.tienda/nativo');

  /// Dispara vibración nativa Android (`seleccion`, `robo`, `golpe`, `alarma`, `escape`).
  static Future<void> vibrar([String tipo = 'seleccion']) async {
    try {
      await _canal.invokeMethod<bool>('vibrar', {'tipo': tipo});
    } catch (_) {
      // Ignorar en entornos sin vibrador físico
    }
  }

  /// Mantiene encendida la pantalla del teléfono mientras el usuario juega en 3D.
  static Future<void> mantenerPantallaEncendida(bool activo) async {
    try {
      await _canal.invokeMethod<bool>('mantenerPantallaEncendida', {'activo': activo});
    } catch (_) {
      // Ignorar si la plataforma no soporta keepScreenOn
    }
  }

  /// Obtiene fabricante, modelo y versión de Android para diagnóstico.
  static Future<Map<String, dynamic>> obtenerInfoDispositivo() async {
    try {
      final res = await _canal.invokeMethod<Map<Object?, Object?>>('obtenerInfoDispositivo');
      if (res == null) return const {};
      return res.map((k, v) => MapEntry(k.toString(), v));
    } catch (_) {
      return const {};
    }
  }
}
