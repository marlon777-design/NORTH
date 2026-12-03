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
