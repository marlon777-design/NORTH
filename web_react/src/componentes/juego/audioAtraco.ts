/**
 * @file audioAtraco.ts
 * @description Sintetizador acústico Web Audio por capas (ruido filtrado + subgraves)
 * para pisadas reales sobre mármol, latido, salto, cierres y alertas sin archivos externos.
 */

let contextoAudio: AudioContext | null = null
let salidaMaestra: AudioNode | null = null
let bufferRuidoCompartido: AudioBuffer | null = null
let audioDerrota: HTMLAudioElement | null = null
let fuenteAlarmaActiva: AudioBufferSourceNode | null = null
const cacheBuffers = new Map<string, AudioBuffer>()
const cargandoBuffers = new Set<string>()
let indicePasoReal = 0

/** Devuelve el bus maestro con compresor y refuerzo de volumen para mayor pegada. */
function obtenerSalida(ctx: AudioContext): AudioNode {
  if (!salidaMaestra) {
    const compresor = ctx.createDynamicsCompressor()
    compresor.threshold.setValueAtTime(-14, ctx.currentTime)
    compresor.knee.setValueAtTime(12, ctx.currentTime)
    compresor.ratio.setValueAtTime(4, ctx.currentTime)
    compresor.attack.setValueAtTime(0.003, ctx.currentTime)
    compresor.release.setValueAtTime(0.15, ctx.currentTime)

    const boost = ctx.createGain()
    boost.gain.setValueAtTime(1.65, ctx.currentTime)
    boost.connect(compresor)
    compresor.connect(ctx.destination)
    salidaMaestra = boost
  }
  return salidaMaestra
}

/** Carga y decodifica un archivo MP3 en caché de Web Audio para disparo sin latencia. */
function obtenerBufferUrl(ctx: AudioContext, url: string): AudioBuffer | null {
  const existente = cacheBuffers.get(url)
  if (existente) return existente
  if (!cargandoBuffers.has(url) && typeof fetch !== 'undefined') {
    cargandoBuffers.add(url)
    fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr ? ctx.decodeAudioData(arr) : null))
      .then((decoded) => {
        if (decoded) cacheBuffers.set(url, decoded)
      })
      .catch(() => {})
  }
  return null
}

/** Obtiene o inicializa de forma segura la instancia global de AudioContext. */
function obtenerContexto(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!contextoAudio) {
    const ConstructorAudio =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!ConstructorAudio) return null
    contextoAudio = new ConstructorAudio()
  }
  if (contextoAudio.state === 'suspended') {
    contextoAudio.resume().catch(() => {})
  }
  return contextoAudio
}

/** Genera y reutiliza un buffer de ruido blanco de 1s para texturas físicas reales. */
function obtenerBufferRuido(ctx: AudioContext): AudioBuffer {
  if (!bufferRuidoCompartido || bufferRuidoCompartido.sampleRate !== ctx.sampleRate) {
    const largo = ctx.sampleRate
    const buf = ctx.createBuffer(1, largo, ctx.sampleRate)
    const canal = buf.getChannelData(0)
    for (let i = 0; i < largo; i++) {
      canal[i] = Math.random() * 2 - 1
    }
    bufferRuidoCompartido = buf
  }
  return bufferRuidoCompartido
}

/** Dispara una ráfaga corta de ruido filtrado (fricción de tela, tacón o estática). */
function dispararRuido(
  ctx: AudioContext,
  inicio: number,
  duracion: number,
  tipoFiltro: BiquadFilterType,
  frecInicio: number,
  frecFin: number,
  q: number,
  volumen: number,
): void {
  const fuente = ctx.createBufferSource()
  fuente.buffer = obtenerBufferRuido(ctx)
  const filtro = ctx.createBiquadFilter()
  filtro.type = tipoFiltro
  filtro.Q.setValueAtTime(q, inicio)
  filtro.frequency.setValueAtTime(frecInicio, inicio)
  filtro.frequency.exponentialRampToValueAtTime(Math.max(40, frecFin), inicio + duracion)

  const ganancia = ctx.createGain()
  ganancia.gain.setValueAtTime(0.0001, inicio)
  ganancia.gain.linearRampToValueAtTime(volumen, inicio + Math.min(0.008, duracion * 0.25))
  ganancia.gain.exponentialRampToValueAtTime(0.0008, inicio + duracion)

  fuente.connect(filtro)
  filtro.connect(ganancia)
  ganancia.connect(obtenerSalida(ctx))
  fuente.start(inicio, Math.random() * 0.4, duracion + 0.02)
  fuente.stop(inicio + duracion + 0.02)
}

export function precargarAudiosJuego(): void {
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    obtenerBufferUrl(ctx, '/audio/pasos.mp3')
    obtenerBufferUrl(ctx, '/audio/latido.mp3')
    obtenerBufferUrl(ctx, '/audio/alarma.mp3')
    obtenerBufferUrl(ctx, '/audio/derrota.mp3')
  } catch {
    // Ignorar errores de precarga
  }
}

/** Detiene inmediatamente la alarma de emergencia si está sonando. */
export function detenerAlarmaEmergencia(): void {
  if (fuenteAlarmaActiva) {
    try {
      fuenteAlarmaActiva.stop()
      fuenteAlarmaActiva.disconnect()
    } catch {
      // Ignorar si ya terminó
    }
    fuenteAlarmaActiva = null
  }
}

/** Reproduce una pisada real grabada sobre piso duro con pegada física y variación natural. */
export function reproducirPasoMarmol(corriendo: boolean, silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const varPitch = 0.93 + Math.random() * 0.13

    // Golpe físico de suela/tacón sobre mármol para dar peso real al paso
    const osc = ctx.createOscillator()
    const gGrave = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime((corriendo ? 118 : 88) * varPitch, ahora)
    osc.frequency.exponentialRampToValueAtTime(30, ahora + 0.085)
    gGrave.gain.setValueAtTime(corriendo ? 0.24 : 0.14, ahora)
    gGrave.gain.exponentialRampToValueAtTime(0.001, ahora + 0.095)
    osc.connect(gGrave)
    gGrave.connect(obtenerSalida(ctx))
    osc.start(ahora)
    osc.stop(ahora + 0.1)

    const bufReal = obtenerBufferUrl(ctx, '/audio/pasos.mp3')
    if (bufReal && bufReal.duration > 0.6) {
      const src = ctx.createBufferSource()
      src.buffer = bufReal
      src.playbackRate.setValueAtTime(
        (corriendo ? 1.12 : 0.94) + (Math.random() - 0.5) * 0.08,
        ahora,
      )
      const g = ctx.createGain()
      const volPaso = corriendo ? 1.38 : 0.92
      const durPaso = 0.34
      g.gain.setValueAtTime(0.01, ahora)
      g.gain.linearRampToValueAtTime(volPaso, ahora + 0.012)
      g.gain.setValueAtTime(volPaso, ahora + durPaso - 0.06)
      g.gain.exponentialRampToValueAtTime(0.001, ahora + durPaso)
      src.connect(g)
      g.connect(obtenerSalida(ctx))
      const offset = ((indicePasoReal++ % 4) * 0.48) % Math.max(0.2, bufReal.duration - 0.4)
      src.start(ahora, offset, durPaso)
      return
    }

    // Respaldo sintético si aún no termina de decodificar el MP3
    dispararRuido(
      ctx,
      ahora,
      corriendo ? 0.055 : 0.038,
      'bandpass',
      (corriendo ? 2350 : 1700) * varPitch,
      820,
      2.0,
      corriendo ? 0.14 : 0.075,
    )
    if (corriendo) {
      dispararRuido(ctx, ahora + 0.01, 0.09, 'highpass', 1400, 900, 0.8, 0.045)
    }
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce impulso de tela y aire al saltar. */
export function reproducirSalto(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    dispararRuido(ctx, ahora, 0.12, 'bandpass', 520, 1450, 1.4, 0.055)
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(95, ahora)
    osc.frequency.exponentialRampToValueAtTime(170, ahora + 0.09)
    g.gain.setValueAtTime(0.045, ahora)
    g.gain.exponentialRampToValueAtTime(0.001, ahora + 0.1)
    osc.connect(g)
    g.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.11)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce impacto doble de botas al aterrizar sobre el mármol. */
export function reproducirAterrizaje(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    ;[0, 0.035].forEach((off, idx) => {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(idx === 0 ? 115 : 88, ahora + off)
      osc.frequency.exponentialRampToValueAtTime(30, ahora + off + 0.1)
      g.gain.setValueAtTime(idx === 0 ? 0.11 : 0.075, ahora + off)
      g.gain.exponentialRampToValueAtTime(0.001, ahora + off + 0.11)
      osc.connect(g)
      g.connect(ctx.destination)
      osc.start(ahora + off)
      osc.stop(ahora + off + 0.12)
      dispararRuido(ctx, ahora + off, 0.055, 'lowpass', 1400, 420, 1.2, 0.055)
    })
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce pasos pesados de un oficial acercándose por el pasillo según su distancia. */
export function reproducirPasoPolicia(distancia: number, silenciado: boolean): void {
  if (silenciado || distancia > 15) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const cercania = Math.max(0.14, 1 - distancia / 15)
    const vol = cercania * 1.25

    // Impacto grave de bota policial sobre mármol
    const osc = ctx.createOscillator()
    const gBoot = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(78 + (Math.random() - 0.5) * 8, ahora)
    osc.frequency.exponentialRampToValueAtTime(26, ahora + 0.1)
    gBoot.gain.setValueAtTime(cercania * 0.24, ahora)
    gBoot.gain.exponentialRampToValueAtTime(0.001, ahora + 0.11)
    osc.connect(gBoot)
    gBoot.connect(obtenerSalida(ctx))
    osc.start(ahora)
    osc.stop(ahora + 0.12)

    const bufReal = obtenerBufferUrl(ctx, '/audio/pasos.mp3')
    if (bufReal && bufReal.duration > 0.6) {
      const src = ctx.createBufferSource()
      src.buffer = bufReal
      src.playbackRate.setValueAtTime(0.76 + (Math.random() - 0.5) * 0.06, ahora)
      const g = ctx.createGain()
      const durPaso = 0.32
      g.gain.setValueAtTime(0.01, ahora)
      g.gain.linearRampToValueAtTime(vol, ahora + 0.014)
      g.gain.setValueAtTime(vol, ahora + durPaso - 0.06)
      g.gain.exponentialRampToValueAtTime(0.001, ahora + durPaso)
      src.connect(g)
      g.connect(obtenerSalida(ctx))
      const offset = ((indicePasoReal++ % 4) * 0.48) % Math.max(0.2, bufReal.duration - 0.4)
      src.start(ahora, offset, durPaso)
      return
    }
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce el latido cardíaco real grabado cuando un policía se acerca o falta poco tiempo. */
export function reproducirLatidoCorazon(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const bufReal = obtenerBufferUrl(ctx, '/audio/latido.mp3')
    if (bufReal) {
      const src = ctx.createBufferSource()
      src.buffer = bufReal
      src.playbackRate.setValueAtTime(1.06, ctx.currentTime)
      const g = ctx.createGain()
      g.gain.setValueAtTime(1.0, ctx.currentTime)
      src.connect(g)
      g.connect(obtenerSalida(ctx))
      src.start(ctx.currentTime, 0, Math.min(0.65, bufReal.duration))
      return
    }
    const ahora = ctx.currentTime
    ;[0, 0.19].forEach((offset, idx) => {
      const osc = ctx.createOscillator()
      const filtro = ctx.createBiquadFilter()
      const ganancia = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(idx === 0 ? 58 : 48, ahora + offset)
      osc.frequency.exponentialRampToValueAtTime(28, ahora + offset + 0.14)

      filtro.type = 'lowpass'
      filtro.frequency.setValueAtTime(115, ahora + offset)

      ganancia.gain.setValueAtTime(0.001, ahora + offset)
      ganancia.gain.linearRampToValueAtTime(idx === 0 ? 0.13 : 0.085, ahora + offset + 0.015)
      ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + offset + 0.16)

      osc.connect(filtro)
      filtro.connect(ganancia)
      ganancia.connect(ctx.destination)
      osc.start(ahora + offset)
      osc.stop(ahora + offset + 0.17)
    })
    // Respiración tensa casi imperceptible acompañando el pulso
    dispararRuido(ctx, ahora + 0.24, 0.22, 'bandpass', 620, 420, 1.8, 0.014)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce un pulso grave cinematográfico cuya intensidad sube con la alerta. */
export function reproducirPulsoTension(
  nivel: 'sigilo' | 'alerta' | 'urgente',
  silenciado: boolean,
): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const frecBase = nivel === 'urgente' ? 69.3 : nivel === 'alerta' ? 58.27 : 51.91
    ;[1, 2].forEach((mult, i) => {
      const osc = ctx.createOscillator()
      const filtro = ctx.createBiquadFilter()
      const ganancia = ctx.createGain()
      osc.type = nivel === 'urgente' ? 'sawtooth' : 'triangle'
      osc.frequency.setValueAtTime(frecBase * mult, ahora)
      osc.frequency.exponentialRampToValueAtTime(frecBase * mult * 0.88, ahora + 0.28)

      filtro.type = 'lowpass'
      filtro.Q.setValueAtTime(2.5, ahora)
      filtro.frequency.setValueAtTime(nivel === 'urgente' ? 320 : nivel === 'alerta' ? 220 : 150, ahora)

      const vol = (nivel === 'urgente' ? 0.048 : nivel === 'alerta' ? 0.036 : 0.022) / (i + 1)
      ganancia.gain.setValueAtTime(0.001, ahora)
      ganancia.gain.linearRampToValueAtTime(vol, ahora + 0.025)
      ganancia.gain.exponentialRampToValueAtTime(0.0008, ahora + 0.3)

      osc.connect(filtro)
      filtro.connect(ganancia)
      ganancia.connect(ctx.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.32)
    })
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce roce de tela y destello armónico al sustraer una prenda o botín. */
export function reproducirSonidoRobo(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    dispararRuido(ctx, ahora, 0.1, 'bandpass', 1200, 650, 1.3, 0.045)
    ;[587.33, 880].forEach((frec, idx) => {
      const osc = ctx.createOscillator()
      const ganancia = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(frec, ahora + idx * 0.055)
      ganancia.gain.setValueAtTime(0.045, ahora + idx * 0.055)
      ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + idx * 0.055 + 0.22)
      osc.connect(ganancia)
      ganancia.connect(ctx.destination)
      osc.start(ahora + idx * 0.055)
      osc.stop(ahora + idx * 0.055 + 0.24)
    })
  } catch {
    // Ignorar bloqueos de reproducción
  }
}

/** Reproduce un cierre granular de mochila al guardar el botín. */
export function reproducirCierreMochila(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    dispararRuido(ctx, ahora, 0.13, 'bandpass', 2400, 4800, 3.2, 0.048)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce un pulso electromagnético descendente al activar el terminal Jammer. */
export function reproducirPulsoSabotaje(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const ganancia = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(640, ahora)
    osc.frequency.exponentialRampToValueAtTime(110, ahora + 0.42)
    ganancia.gain.setValueAtTime(0.075, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.45)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.46)
    dispararRuido(ctx, ahora, 0.28, 'bandpass', 1800, 400, 2.0, 0.035)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce golpe seco con textura física al noquear un guardia o aplastar un módulo. */
export function reproducirGolpeSigilo(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const ganancia = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(160, ahora)
    osc.frequency.exponentialRampToValueAtTime(36, ahora + 0.16)
    ganancia.gain.setValueAtTime(0.16, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.18)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.19)
    dispararRuido(ctx, ahora, 0.09, 'lowpass', 1800, 320, 1.1, 0.09)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce el audio personalizado ("fahh") de derrota al perder la ronda. */
export function reproducirSirenaAlarma(silenciado: boolean): void {
  detenerAlarmaEmergencia()
  if (silenciado || typeof window === 'undefined') return
  try {
    const ctx = obtenerContexto()
    if (ctx) {
      const bufReal = obtenerBufferUrl(ctx, '/audio/derrota.mp3')
      if (bufReal) {
        const src = ctx.createBufferSource()
        src.buffer = bufReal
        const g = ctx.createGain()
        g.gain.setValueAtTime(1.45, ctx.currentTime)
        src.connect(g)
        g.connect(obtenerSalida(ctx))
        src.start(ctx.currentTime, 0)
        return
      }
    }
    if (!audioDerrota) {
      audioDerrota = new Audio('/audio/derrota.mp3')
      audioDerrota.preload = 'auto'
    }
    audioDerrota.currentTime = 0
    audioDerrota.volume = 1.0
    void audioDerrota.play().catch(() => {
      // Respaldo sintético si el navegador bloquea el archivo
      const ctxFallback = obtenerContexto()
      if (!ctxFallback) return
      const ahora = ctxFallback.currentTime
      const osc = ctxFallback.createOscillator()
      const ganancia = ctxFallback.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(420, ahora)
      osc.frequency.linearRampToValueAtTime(220, ahora + 0.28)
      ganancia.gain.setValueAtTime(0.075, ahora)
      ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.58)
      osc.connect(ganancia)
      ganancia.connect(ctxFallback.destination)
      osc.start(ahora)
      osc.stop(ahora + 0.6)
    })
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce un acorde triunfal ascendente al escapar con el botín. */
export function reproducirAcordeEscape(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    ;[440, 554.37, 659.25, 880].forEach((frec, i) => {
      const osc = ctx.createOscillator()
      const ganancia = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(frec, ahora + i * 0.05)
      ganancia.gain.setValueAtTime(0.055, ahora + i * 0.05)
      ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + i * 0.05 + 0.55)
      osc.connect(ganancia)
      ganancia.connect(ctx.destination)
      osc.start(ahora + i * 0.05)
      osc.stop(ahora + i * 0.05 + 0.56)
    })
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce deslizamiento neumático suave de puertas de vidrio. */
export function reproducirPuertaVidrio(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    dispararRuido(ctx, ahora, 0.24, 'bandpass', 480, 920, 2.2, 0.032)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce chasquido corto de estática de radio policial (kshh). */
export function reproducirEstaticaRadio(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    dispararRuido(ctx, ahora, 0.11, 'bandpass', 2300, 1600, 1.9, 0.055)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce alarma real de seguridad de la tienda al ser detectado por policía, radar o sensor. */
export function reproducirAlarmaEmergencia(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const bufReal = obtenerBufferUrl(ctx, '/audio/alarma.mp3')
    if (bufReal) {
      detenerAlarmaEmergencia()
      const src = ctx.createBufferSource()
      src.buffer = bufReal
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.88, ctx.currentTime)
      src.connect(g)
      g.connect(obtenerSalida(ctx))
      src.onended = () => {
        if (fuenteAlarmaActiva === src) fuenteAlarmaActiva = null
      }
      fuenteAlarmaActiva = src
      src.start(ctx.currentTime, 0, Math.min(3.2, bufReal.duration))
      return
    }
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const ganancia = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(520, ahora)
    osc.frequency.linearRampToValueAtTime(390, ahora + 0.22)
    ganancia.gain.setValueAtTime(0.09, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.24)
    osc.connect(ganancia)
    ganancia.connect(obtenerSalida(ctx))
    osc.start(ahora)
    osc.stop(ahora + 0.25)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce clic metálico mecánico al forzar la cerradura VIP. */
export function reproducirClickCerradura(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const ganancia = ctx.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(1280, ahora)
    osc.frequency.exponentialRampToValueAtTime(420, ahora + 0.045)
    ganancia.gain.setValueAtTime(0.042, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.05)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.055)
    dispararRuido(ctx, ahora, 0.03, 'highpass', 2600, 1800, 1.5, 0.03)
  } catch {
    // Ignorar errores de audio
  }
}
