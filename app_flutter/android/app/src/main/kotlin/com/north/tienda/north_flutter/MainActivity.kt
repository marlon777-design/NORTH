package com.north.tienda.north_flutter

import android.content.Context
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.WindowManager
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/**
 * Actividad principal Android en Kotlin para la aplicación móvil NORTH.
 * Configura pantalla edge-to-edge en obsidiana oscuro (#08080A) y expone
 * el canal nativo `com.north.tienda/nativo` para vibración háptica y control de pantalla.
 */
class MainActivity : FlutterActivity() {
    companion object {
        private const val CANAL_NATIVO = "com.north.tienda/nativo"
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        configurarBarrasSistemaOscuras()
    }

    private fun configurarBarrasSistemaOscuras() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        @Suppress("DEPRECATION")
        window.statusBarColor = Color.TRANSPARENT
        @Suppress("DEPRECATION")
        window.navigationBarColor = Color.parseColor("#08080A")

        val controlador = WindowInsetsControllerCompat(window, window.decorView)
        controlador.isAppearanceLightStatusBars = false
        controlador.isAppearanceLightNavigationBars = false
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, CANAL_NATIVO)
            .setMethodCallHandler { llamada, resultado ->
                when (llamada.method) {
                    "vibrar" -> {
                        val tipo = llamada.argument<String>("tipo") ?: "seleccion"
                        ejecutarVibracion(tipo)
                        resultado.success(true)
                    }

                    "mantenerPantallaEncendida" -> {
                        val activo = llamada.argument<Boolean>("activo") ?: false
                        runOnUiThread {
                            if (activo) {
                                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                            } else {
                                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                            }
                        }
                        resultado.success(true)
                    }

                    "obtenerInfoDispositivo" -> {
                        val info = mapOf(
                            "modelo" to "${Build.MANUFACTURER} ${Build.MODEL}",
                            "sdk" to Build.VERSION.SDK_INT,
                            "versionAndroid" to Build.VERSION.RELEASE,
                        )
                        resultado.success(info)
                    }

                    else -> resultado.notImplemented()
                }
            }
    }

    @Suppress("DEPRECATION")
    private fun ejecutarVibracion(tipo: String) {
        val vibrador: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val gestor = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            gestor?.defaultVibrator
        } else {
            getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
        if (vibrador == null || !vibrador.hasVibrator()) return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val efecto = when (tipo) {
                "robo" -> VibrationEffect.createWaveform(longArrayOf(0, 28, 35, 45), intArrayOf(0, 160, 0, 220), -1)
                "golpe" -> VibrationEffect.createOneShot(65, 255)
                "alarma" -> VibrationEffect.createWaveform(longArrayOf(0, 90, 50, 90), intArrayOf(0, 240, 0, 240), -1)
                "escape" -> VibrationEffect.createWaveform(longArrayOf(0, 35, 40, 75), intArrayOf(0, 150, 0, 230), -1)
                else -> VibrationEffect.createOneShot(18, 95)
            }
            vibrador.vibrate(efecto)
        } else {
            val duracion = when (tipo) {
                "golpe", "alarma" -> 75L
                "robo", "escape" -> 50L
                else -> 18L
            }
            vibrador.vibrate(duracion)
        }
    }
}
