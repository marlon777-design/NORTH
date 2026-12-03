/**
 * @file audioAtraco.ts
 * @description Sintetizador procedural Web Audio ligero para retroalimentación sonora
 * del modo de sigilo (sin archivos MP3/WAV externos).
 */

let contextoAudio: AudioContext | null = null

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

/** Reproduce un destello doble armónico al sustraer una prenda. */
export function reproducirSonidoRobo(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    ;[587.33, 880].forEach((frec, idx) => {
      const osc = ctx.createOscillator()
      const ganancia = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(frec, ahora + idx * 0.06)
      ganancia.gain.setValueAtTime(0.06, ahora + idx * 0.06)
      ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + idx * 0.06 + 0.24)
      osc.connect(ganancia)
      ganancia.connect(ctx.destination)
      osc.start(ahora + idx * 0.06)
      osc.stop(ahora + idx * 0.06 + 0.25)
    })
  } catch {
    // Ignorar bloqueos de reproducción del navegador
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
    osc.frequency.exponentialRampToValueAtTime(140, ahora + 0.42)
    ganancia.gain.setValueAtTime(0.08, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.45)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.46)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce un golpe seco grave al noquear a un policía por la espalda. */
export function reproducirGolpeSigilo(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const ganancia = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(145, ahora)
    osc.frequency.exponentialRampToValueAtTime(42, ahora + 0.16)
    ganancia.gain.setValueAtTime(0.14, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.18)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.19)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce la sirena de alerta cuando la policía o los escáneres te interceptan. */
export function reproducirSirenaAlarma(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const ganancia = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(420, ahora)
    osc.frequency.linearRampToValueAtTime(220, ahora + 0.28)
    osc.frequency.linearRampToValueAtTime(440, ahora + 0.52)
    ganancia.gain.setValueAtTime(0.075, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.58)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.6)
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

/** Reproduce un pulso grave electrónico cuya intensidad depende del nivel de tensión. */
export function reproducirPulsoTension(
  nivel: 'sigilo' | 'alerta' | 'urgente',
  silenciado: boolean,
): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const filtro = ctx.createBiquadFilter()
    const ganancia = ctx.createGain()

    osc.type = nivel === 'urgente' ? 'sawtooth' : 'triangle'
    const frecBase = nivel === 'urgente' ? 73.42 : nivel === 'alerta' ? 61.74 : 55.0
    osc.frequency.setValueAtTime(frecBase, ahora)
    osc.frequency.exponentialRampToValueAtTime(frecBase * 0.82, ahora + 0.18)

    filtro.type = 'lowpass'
    filtro.frequency.setValueAtTime(nivel === 'urgente' ? 360 : nivel === 'alerta' ? 240 : 170, ahora)

    const vol = nivel === 'urgente' ? 0.055 : nivel === 'alerta' ? 0.04 : 0.025
    ganancia.gain.setValueAtTime(vol, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.22)

    osc.connect(filtro)
    filtro.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.23)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce el sonido de dispersión de la bomba de humo táctica. */
export function reproducirHumo(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const duracion = 0.5
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duracion), ctx.sampleRate)
    const datos = buffer.getChannelData(0)
    for (let i = 0; i < datos.length; i++) {
      datos[i] = (Math.random() * 2 - 1) * (1 - i / datos.length)
    }
    const fuente = ctx.createBufferSource()
    fuente.buffer = buffer
    const filtro = ctx.createBiquadFilter()
    filtro.type = 'bandpass'
    filtro.frequency.setValueAtTime(900, ahora)
    filtro.frequency.exponentialRampToValueAtTime(260, ahora + duracion)
    const ganancia = ctx.createGain()
    ganancia.gain.setValueAtTime(0.11, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + duracion)
    fuente.connect(filtro)
    filtro.connect(ganancia)
    ganancia.connect(ctx.destination)
    fuente.start(ahora)
    fuente.stop(ahora + duracion)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce una pisada seca sutil sobre el piso de mármol. */
export function reproducirPasoMarmol(corriendo: boolean, silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const ganancia = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(corriendo ? 135 : 98, ahora)
    osc.frequency.exponentialRampToValueAtTime(38, ahora + 0.06)
    ganancia.gain.setValueAtTime(corriendo ? 0.038 : 0.018, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.065)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.07)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce el deslizamiento suave de las puertas automáticas de vidrio. */
export function reproducirPuertaVidrio(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const ganancia = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(190, ahora)
    osc.frequency.linearRampToValueAtTime(270, ahora + 0.22)
    ganancia.gain.setValueAtTime(0.025, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.25)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.26)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce un chasquido corto de estática de radio policial (kshh). */
export function reproducirEstaticaRadio(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const duracion = 0.11
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duracion), ctx.sampleRate)
    const datos = buffer.getChannelData(0)
    for (let i = 0; i < datos.length; i++) {
      datos[i] = (Math.random() * 2 - 1) * 0.7
    }
    const fuente = ctx.createBufferSource()
    fuente.buffer = buffer
    const filtro = ctx.createBiquadFilter()
    filtro.type = 'bandpass'
    filtro.frequency.setValueAtTime(2200, ahora)
    filtro.Q.setValueAtTime(1.8, ahora)
    const ganancia = ctx.createGain()
    ganancia.gain.setValueAtTime(0.055, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + duracion)
    fuente.connect(filtro)
    filtro.connect(ganancia)
    ganancia.connect(ctx.destination)
    fuente.start(ahora)
    fuente.stop(ahora + duracion)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce el sonido rápido de cierre de bolso al guardar una prenda. */
export function reproducirCierreMochila(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const ganancia = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(680, ahora)
    osc.frequency.exponentialRampToValueAtTime(1650, ahora + 0.12)
    ganancia.gain.setValueAtTime(0.032, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.13)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.14)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce un latido cardíaco doble sutil en momentos de peligro cercano. */
export function reproducirLatidoCorazon(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    ;[0, 0.18].forEach((offset, idx) => {
      const osc = ctx.createOscillator()
      const ganancia = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(idx === 0 ? 54 : 46, ahora + offset)
      osc.frequency.exponentialRampToValueAtTime(30, ahora + offset + 0.12)
      ganancia.gain.setValueAtTime(idx === 0 ? 0.08 : 0.055, ahora + offset)
      ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + offset + 0.13)
      osc.connect(ganancia)
      ganancia.connect(ctx.destination)
      osc.start(ahora + offset)
      osc.stop(ahora + offset + 0.14)
    })
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce un pulso de alarma de emergencia al activarse las luces rojas. */
export function reproducirAlarmaEmergencia(silenciado: boolean): void {
  if (silenciado) return
  try {
    const ctx = obtenerContexto()
    if (!ctx) return
    const ahora = ctx.currentTime
    const osc = ctx.createOscillator()
    const ganancia = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(520, ahora)
    osc.frequency.linearRampToValueAtTime(390, ahora + 0.22)
    ganancia.gain.setValueAtTime(0.045, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.24)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.25)
  } catch {
    // Ignorar errores de audio
  }
}

/** Reproduce un clic metálico mecánico al forzar la cerradura VIP. */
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
    ganancia.gain.setValueAtTime(0.045, ahora)
    ganancia.gain.exponentialRampToValueAtTime(0.001, ahora + 0.05)
    osc.connect(ganancia)
    ganancia.connect(ctx.destination)
    osc.start(ahora)
    osc.stop(ahora + 0.055)
  } catch {
    // Ignorar errores de audio
  }
}
