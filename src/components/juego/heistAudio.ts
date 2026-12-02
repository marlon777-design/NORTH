// Lightweight procedural Web Audio synthesizer for heist feedback (zero external audio files)

let audioCtx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    audioCtx = new Ctor()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

export function playStealChime(muted: boolean) {
  if (muted) return
  try {
    const ctx = getCtx()
    if (!ctx) return
    const now = ctx.currentTime
    ;[587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.06)
      gain.gain.setValueAtTime(0.06, now + idx * 0.06)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.24)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.06)
      osc.stop(now + idx * 0.06 + 0.25)
    })
  } catch {
    // Ignore audio errors
  }
}

export function playJammerPulse(muted: boolean) {
  if (muted) return
  try {
    const ctx = getCtx()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(640, now)
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.42)
    gain.gain.setValueAtTime(0.08, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.46)
  } catch {
    // Ignore
  }
}

export function playAlarmSiren(muted: boolean) {
  if (muted) return
  try {
    const ctx = getCtx()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sawtooth'
    osc.frequency.setValueAtTime(420, now)
    osc.frequency.linearRampToValueAtTime(220, now + 0.28)
    osc.frequency.linearRampToValueAtTime(440, now + 0.52)
    gain.gain.setValueAtTime(0.075, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.6)
  } catch {
    // Ignore
  }
}

export function playEscapeChord(muted: boolean) {
  if (muted) return
  try {
    const ctx = getCtx()
    if (!ctx) return
    const now = ctx.currentTime
    ;[440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + i * 0.05)
      gain.gain.setValueAtTime(0.055, now + i * 0.05)
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.55)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + i * 0.05)
      osc.stop(now + i * 0.05 + 0.56)
    })
  } catch {
    // Ignore
  }
}
