import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatCOP, type GarmentProduct } from '../../data/northCatalog'
import HeistArenaScene, {
  ARENA_X_LIMIT,
  HEIST_SLOTS,
  JAMMER_POS,
  type HeistInputState,
  type HeistRadarSnapshot,
  type NearInteraction,
  type RoundEndReason,
} from './HeistArenaScene'
import {
  playAlarmSiren,
  playEscapeChord,
  playJammerPulse,
  playStealChime,
} from './heistAudio'

export const HEIST_RECORD_STORAGE_KEY = 'north_heist_record_cop'

interface JuegoViewProps {
  onGoInicio: () => void
  onGoCatalogo: () => void
}

type RoundStatus = 'playing' | RoundEndReason

function readRecordCOP(): number {
  try {
    const raw = localStorage.getItem(HEIST_RECORD_STORAGE_KEY)
    const parsed = raw ? Number(raw) : 0
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  } catch {
    return 0
  }
}

function exitPointerLockSafe() {
  try {
    if (document.pointerLockElement) {
      document.exitPointerLock()
    }
  } catch {
    // Ignore pointer lock exit errors
  }
}

export default function JuegoView({ onGoInicio, onGoCatalogo }: JuegoViewProps) {
  const [roundId, setRoundId] = useState(1)
  const [status, setStatus] = useState<RoundStatus>('playing')
  const [secondsLeft, setSecondsLeft] = useState(60)
  const [stolenList, setStolenList] = useState<GarmentProduct[]>([])
  const [near, setNear] = useState<NearInteraction>(null)
  const [jamRemaining, setJamRemaining] = useState(0)
  const [jamCooldown, setJamCooldown] = useState(0)
  const [recordCOP, setRecordCOP] = useState<number>(readRecordCOP)
  const [isNewRecord, setIsNewRecord] = useState(false)
  const [alarmFlash, setAlarmFlash] = useState(false)
  const [pointerLocked, setPointerLocked] = useState(false)
  const [muted, setMuted] = useState(false)

  const stolenSetRef = useRef<Set<string>>(new Set())
  const stolenListRef = useRef<GarmentProduct[]>([])
  const stealRingRef = useRef<SVGCircleElement | null>(null)
  const joyKnobRef = useRef<HTMLDivElement | null>(null)
  const alarmTimerRef = useRef<number | null>(null)

  // Radar SVG element refs mutated at 30fps without React re-renders
  const radarPlayerRef = useRef<SVGGElement | null>(null)
  const radarCamsRef = useRef<(SVGCircleElement | null)[]>([])
  const radarLasersRef = useRef<(SVGLineElement | null)[]>([])
  const radarGuardsRef = useRef<(SVGGElement | null)[]>([])
  const radarRotorRef = useRef<SVGLineElement | null>(null)

  const radarRef = useRef<HeistRadarSnapshot>({
    px: 0,
    pz: 9.6,
    yaw: 0,
    jamSeconds: 0,
    cameras: [],
    lasers: [],
    guards: [],
    rotorAngle: 0,
  })

  const joyOriginRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  })
  const lookDragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  })

  const inputRef = useRef<HeistInputState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    turnLeft: false,
    turnRight: false,
    sprint: false,
    steal: false,
    joyX: 0,
    joyY: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
  })

  const collectedIds = useMemo(() => stolenList.map((g) => g.id), [stolenList])
  const liveLootCOP = useMemo(
    () => stolenList.reduce((sum, item) => sum + item.price, 0),
    [stolenList],
  )
  const targetId = near?.kind === 'garment' ? near.product.id : null

  const resetInputs = useCallback(() => {
    inputRef.current = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      turnLeft: false,
      turnRight: false,
      sprint: false,
      steal: false,
      joyX: 0,
      joyY: 0,
      lookDeltaX: 0,
      lookDeltaY: 0,
    }
    joyOriginRef.current.active = false
    lookDragRef.current.active = false
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)'
    }
  }, [])

  // Keyboard, Pointer Lock & Mouse-Drag First-Person Look + Unmount Cleanup
  useEffect(() => {
    document.body.style.cursor = 'auto'

    const setKey = (code: string, key: string, down: boolean) => {
      const k = key.toLowerCase()
      if (k === 'w' || code === 'ArrowUp') inputRef.current.forward = down
      else if (k === 's' || code === 'ArrowDown') inputRef.current.backward = down
      else if (k === 'a') inputRef.current.left = down
      else if (k === 'd') inputRef.current.right = down
      else if (code === 'ArrowLeft' || k === 'q') inputRef.current.turnLeft = down
      else if (code === 'ArrowRight') inputRef.current.turnRight = down
      else if (code === 'ShiftLeft' || code === 'ShiftRight') inputRef.current.sprint = down
      else if (k === 'e') inputRef.current.steal = down
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault()
      }
      setKey(e.code, e.key, true)
    }

    const onKeyUp = (e: KeyboardEvent) => setKey(e.code, e.key, false)

    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement) {
        inputRef.current.lookDeltaX += e.movementX
        inputRef.current.lookDeltaY += e.movementY
      } else if (lookDragRef.current.active) {
        inputRef.current.lookDeltaX += (e.clientX - lookDragRef.current.lastX) * 1.45
        inputRef.current.lookDeltaY += (e.clientY - lookDragRef.current.lastY) * 1.35
        lookDragRef.current.lastX = e.clientX
        lookDragRef.current.lastY = e.clientY
      }
    }

    const onMouseUp = () => {
      lookDragRef.current.active = false
    }

    const onLockChange = () => {
      setPointerLocked(Boolean(document.pointerLockElement))
    }

    const onBlur = () => {
      resetInputs()
      exitPointerLockSafe()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    window.addEventListener('blur', onBlur)
    document.addEventListener('pointerlockchange', onLockChange)

    return () => {
      if (alarmTimerRef.current) window.clearTimeout(alarmTimerRef.current)
      resetInputs()
      exitPointerLockSafe()
      document.body.style.cursor = 'auto'
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('pointerlockchange', onLockChange)
    }
  }, [resetInputs])

  // Smooth SVG Radar Sync loop (updates SVG transforms directly via DOM refs)
  useEffect(() => {
    if (status !== 'playing') return
    let rafId = 0
    const mapX = (wx: number) => 45 + (wx / (ARENA_X_LIMIT + 0.7)) * 40
    const mapZ = (wz: number) => 8 + ((wz - -28.6) / (11.8 - -28.6)) * 116

    const syncRadar = () => {
      const snap = radarRef.current
      if (radarPlayerRef.current) {
        const px = mapX(snap.px).toFixed(1)
        const pz = mapZ(snap.pz).toFixed(1)
        const deg = ((-snap.yaw * 180) / Math.PI).toFixed(1)
        radarPlayerRef.current.setAttribute(
          'transform',
          `translate(${px} ${pz}) rotate(${deg})`,
        )
      }
      snap.cameras.forEach((c, idx) => {
        const el = radarCamsRef.current[idx]
        if (!el) return
        el.setAttribute('cx', mapX(c.x).toFixed(1))
        el.setAttribute('cy', mapZ(c.z).toFixed(1))
        el.setAttribute('r', ((c.r / 8.6) * 40).toFixed(1))
      })
      snap.lasers.forEach((l, idx) => {
        const el = radarLasersRef.current[idx]
        if (!el) return
        const y = mapZ(l.z).toFixed(1)
        el.setAttribute('x1', mapX(l.minX).toFixed(1))
        el.setAttribute('x2', mapX(l.maxX).toFixed(1))
        el.setAttribute('y1', y)
        el.setAttribute('y2', y)
      })
      if (radarRotorRef.current) {
        const cx = mapX(0)
        const cy = mapZ(-17.2)
        const len = (4.15 / 8.6) * 40
        const dx = Math.cos(snap.rotorAngle) * len
        const dz = Math.sin(snap.rotorAngle) * len
        radarRotorRef.current.setAttribute('x1', (cx - dx).toFixed(1))
        radarRotorRef.current.setAttribute('y1', (cy - dz).toFixed(1))
        radarRotorRef.current.setAttribute('x2', (cx + dx).toFixed(1))
        radarRotorRef.current.setAttribute('y2', (cy + dz).toFixed(1))
      }
      snap.guards.forEach((g, idx) => {
        const el = radarGuardsRef.current[idx]
        if (!el) return
        const gx = mapX(g.x).toFixed(1)
        const gz = mapZ(g.z).toFixed(1)
        const deg = ((-g.yaw * 180) / Math.PI).toFixed(1)
        el.setAttribute('transform', `translate(${gx} ${gz}) rotate(${deg})`)
      })
      rafId = window.requestAnimationFrame(syncRadar)
    }

    rafId = window.requestAnimationFrame(syncRadar)
    return () => window.cancelAnimationFrame(rafId)
  }, [status])

  const handleStealComplete = useCallback(
    (product: GarmentProduct) => {
      playStealChime(muted)
      setStolenList((prev) => {
        if (prev.some((p) => p.id === product.id)) return prev
        const next = [...prev, product]
        stolenListRef.current = next
        return next
      })
    },
    [muted],
  )

  const handleJamActivate = useCallback(() => {
    playJammerPulse(muted)
  }, [muted])

  const handleJamTick = useCallback((rem: number, cd: number) => {
    setJamRemaining(rem)
    setJamCooldown(cd)
  }, [])

  const handleEndRound = useCallback(
    (reason: RoundEndReason) => {
      resetInputs()
      exitPointerLockSafe()
      setNear(null)
      if (reason === 'guard' || reason === 'scanner' || reason === 'timeout') {
        playAlarmSiren(muted)
        setAlarmFlash(true)
        if (alarmTimerRef.current) window.clearTimeout(alarmTimerRef.current)
        alarmTimerRef.current = window.setTimeout(() => setAlarmFlash(false), 680)
      }
      if (reason === 'escaped') {
        playEscapeChord(muted)
        const finalCOP = stolenListRef.current.reduce((sum, item) => sum + item.price, 0)
        if (finalCOP > recordCOP) {
          setRecordCOP(finalCOP)
          setIsNewRecord(true)
          try {
            localStorage.setItem(HEIST_RECORD_STORAGE_KEY, String(finalCOP))
          } catch {
            // Ignore storage write errors
          }
        }
      }
      setStatus(reason)
    },
    [muted, recordCOP, resetInputs],
  )

  const handleRestart = useCallback(() => {
    stolenSetRef.current = new Set()
    stolenListRef.current = []
    resetInputs()
    setStolenList([])
    setNear(null)
    setJamRemaining(0)
    setJamCooldown(0)
    setSecondsLeft(60)
    setIsNewRecord(false)
    setAlarmFlash(false)
    setStatus('playing')
    setRoundId((id) => id + 1)
  }, [resetInputs])

  const updateJoystick = (clientX: number, clientY: number) => {
    const maxR = 34
    const dx = clientX - joyOriginRef.current.x
    const dy = clientY - joyOriginRef.current.y
    const dist = Math.hypot(dx, dy)
    const clamped = Math.min(dist, maxR)
    const nx = dist > 0.5 ? (dx / dist) * (clamped / maxR) : 0
    const ny = dist > 0.5 ? (dy / dist) * (clamped / maxR) : 0
    inputRef.current.joyX = nx
    inputRef.current.joyY = ny
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate3d(${(nx * maxR).toFixed(1)}px, ${(ny * maxR).toFixed(1)}px, 0px)`
    }
  }

  return (
    <main className="relative h-screen w-full overflow-hidden bg-[#08080A] text-white select-none">
      {/* First-Person Playable 3D Nighttime Vault Arena */}
      <div
        className="fixed inset-0 z-0"
        onMouseDown={(e) => {
          if (status !== 'playing') return
          lookDragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY }
        }}
        onTouchStart={(e) => {
          if (status !== 'playing') return
          const touch = e.touches[0]
          if (touch) {
            lookDragRef.current = { active: true, lastX: touch.clientX, lastY: touch.clientY }
          }
        }}
        onTouchMove={(e) => {
          if (!lookDragRef.current.active) return
          const touch = e.touches[0]
          if (!touch) return
          inputRef.current.lookDeltaX += (touch.clientX - lookDragRef.current.lastX) * 1.4
          inputRef.current.lookDeltaY += (touch.clientY - lookDragRef.current.lastY) * 1.2
          lookDragRef.current.lastX = touch.clientX
          lookDragRef.current.lastY = touch.clientY
        }}
        onTouchEnd={() => {
          lookDragRef.current.active = false
        }}
      >
        <HeistArenaScene
          roundId={roundId}
          playing={status === 'playing'}
          inputRef={inputRef}
          stealRingRef={stealRingRef}
          radarRef={radarRef}
          stolenSetRef={stolenSetRef}
          collectedIds={collectedIds}
          targetId={targetId}
          jamRemaining={jamRemaining}
          jamCooldown={jamCooldown}
          onNearChange={setNear}
          onStealComplete={handleStealComplete}
          onJamActivate={handleJamActivate}
          onJamTick={handleJamTick}
          onTimeTick={setSecondsLeft}
          onEndRound={handleEndRound}
        />
      </div>

      {/* Center First-Person Stealth Reticle */}
      {status === 'playing' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center"
        >
          <div
            className={`rounded-full transition-all duration-150 ${
              near
                ? 'w-3.5 h-3.5 border-2 border-[#D8C7B4] bg-[#D8C7B4]/25 shadow-[0_0_12px_rgba(216,199,180,0.65)]'
                : 'w-1.5 h-1.5 bg-white/75 shadow-[0_0_6px_rgba(0,0,0,0.9)]'
            }`}
          />
        </div>
      )}

      {/* Alarm Capture Red Flash Vignette */}
      {alarmFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 bg-red-600/35 animate-pulse"
        />
      )}

      {/* Top Live Game HUD (positioned cleanly beneath fixed Navbar) */}
      <div className="pointer-events-none fixed top-20 sm:top-24 inset-x-0 z-20 px-3 sm:px-8">
        <div className="mx-auto max-w-6xl flex flex-wrap items-start justify-between gap-2.5">
          {/* Stolen Loot Counter */}
          <div className="glass-dark rounded-2xl px-4 py-2 flex items-center gap-3">
            <div>
              <p className="text-[9px] font-mono tracking-[0.2em] uppercase text-zinc-400">
                Botín Robado
              </p>
              <p className="text-sm sm:text-base font-mono font-semibold text-[#D8C7B4]">
                {formatCOP(liveLootCOP)}
              </p>
            </div>
            <div className="h-6 w-px bg-white/15" />
            <span className="text-xs font-mono text-zinc-200">
              {stolenList.length}/{HEIST_SLOTS.length}
            </span>
          </div>

          {/* 60s Countdown + Jammer Pill */}
          <div className="flex flex-col items-center gap-1.5">
            <div
              className={`glass-dark rounded-full px-5 py-2 font-mono text-sm sm:text-base font-semibold tracking-wider transition-colors ${
                secondsLeft <= 8
                  ? 'border-red-400/60 text-red-300'
                  : secondsLeft <= 15
                    ? 'border-amber-300/50 text-amber-200'
                    : 'text-white'
              }`}
            >
              ⏱ {secondsLeft}s
            </div>
            {jamRemaining > 0 && (
              <div className="rounded-full bg-cyan-500/20 border border-cyan-300/60 px-3 py-0.5 text-[10px] font-mono tracking-[0.16em] uppercase text-cyan-200">
                Escáneres desactivados · {jamRemaining}s
              </div>
            )}
          </div>

          {/* Right: Personal Record + Audio Mute + Tactical Floor Mini-Radar */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
                className="pointer-events-auto glass-dark w-9 h-9 rounded-full flex items-center justify-center text-xs text-zinc-300 hover:text-white cursor-pointer"
              >
                {muted ? '🔇' : '🔊'}
              </button>
              <div className="glass-dark rounded-2xl px-4 py-2 text-right">
                <p className="text-[9px] font-mono tracking-[0.2em] uppercase text-zinc-400">
                  Récord Personal
                </p>
                <p className="text-xs sm:text-sm font-mono font-semibold text-white">
                  {formatCOP(recordCOP)}
                </p>
              </div>
            </div>

            {/* Compact Tactical Radar */}
            <div
              aria-hidden="true"
              className="hidden sm:block glass-dark rounded-2xl p-2 border border-white/10"
            >
              <svg width="90" height="132" viewBox="0 0 90 132">
                <rect
                  x="4"
                  y="6"
                  width="82"
                  height="120"
                  rx="4"
                  fill="rgba(8,8,12,0.75)"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="1"
                />
                {/* SALIDA marker */}
                <rect
                  x="33"
                  y="5"
                  width="24"
                  height="4"
                  rx="1"
                  fill={stolenList.length > 0 ? '#34D399' : '#D8C7B4'}
                />
                {/* Uncollected garments */}
                {HEIST_SLOTS.map((slot) =>
                  collectedIds.includes(slot.id) ? null : (
                    <circle
                      key={`r-${slot.id}`}
                      cx={(45 + (slot.x / (ARENA_X_LIMIT + 0.7)) * 40).toFixed(1)}
                      cy={(8 + ((slot.z + 28.6) / 40.4) * 116).toFixed(1)}
                      r="2.1"
                      fill="#D8C7B4"
                      opacity="0.85"
                    />
                  ),
                )}
                {/* Jammer console */}
                <circle
                  cx={(45 + (JAMMER_POS.x / (ARENA_X_LIMIT + 0.7)) * 40).toFixed(1)}
                  cy={(8 + ((JAMMER_POS.z + 28.6) / 40.4) * 116).toFixed(1)}
                  r="2.6"
                  fill={jamCooldown <= 0 ? '#22D3EE' : '#52525B'}
                />
                {/* Dynamic Scanner Lasers, Camera Cones & Rotor */}
                {[0, 1, 2].map((i) => (
                  <line
                    key={`rl-${i}`}
                    ref={(el) => {
                      radarLasersRef.current[i] = el
                    }}
                    x1="34"
                    x2="56"
                    y1="60"
                    y2="60"
                    stroke={jamRemaining > 0 ? '#38BDF8' : '#EF4444'}
                    strokeWidth="1.5"
                    opacity={jamRemaining > 0 ? 0.35 : 0.85}
                  />
                ))}
                <line
                  ref={radarRotorRef}
                  x1="35"
                  y1="40"
                  x2="55"
                  y2="40"
                  stroke={jamRemaining > 0 ? '#38BDF8' : '#F87171'}
                  strokeWidth="1.6"
                  opacity={jamRemaining > 0 ? 0.35 : 0.9}
                />
                {[0, 1, 2].map((i) => (
                  <circle
                    key={`rc-${i}`}
                    ref={(el) => {
                      radarCamsRef.current[i] = el
                    }}
                    cx="45"
                    cy="60"
                    r="6"
                    fill={jamRemaining > 0 ? 'rgba(56,189,248,0.12)' : 'rgba(239,68,68,0.22)'}
                    stroke={jamRemaining > 0 ? '#38BDF8' : '#EF4444'}
                    strokeWidth="0.9"
                  />
                ))}
                {/* Patrolling Security Guards & Flashlight Cones */}
                {[0, 1].map((i) => (
                  <g
                    key={`rg-${i}`}
                    ref={(el) => {
                      radarGuardsRef.current[i] = el
                    }}
                    transform="translate(45 60)"
                  >
                    <polygon
                      points="0,2 -7.5,18 7.5,18"
                      fill={jamRemaining > 0 ? 'rgba(56,189,248,0.16)' : 'rgba(245,158,11,0.28)'}
                    />
                    <polygon
                      points="0,3.8 -2.8,-2.6 0,-1.2 2.8,-2.6"
                      fill={jamRemaining > 0 ? '#38BDF8' : '#F59E0B'}
                    />
                  </g>
                ))}
                {/* Player FPS Arrow */}
                <g ref={radarPlayerRef} transform="translate(45 117)">
                  <polygon points="0,-5 3.6,3.6 0,1.6 -3.6,3.6" fill="#FFFFFF" />
                </g>
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Steal / Jammer Prompt & Radial Fill Ring */}
      {status === 'playing' && (
        <div className="pointer-events-none fixed bottom-24 sm:bottom-8 inset-x-0 z-20 flex justify-center px-4">
          {near ? (
            <button
              type="button"
              onPointerDown={() => {
                inputRef.current.steal = true
              }}
              onPointerUp={() => {
                inputRef.current.steal = false
              }}
              onPointerLeave={() => {
                inputRef.current.steal = false
              }}
              className="pointer-events-auto glass-dark rounded-full pl-3 pr-5 py-2 flex items-center gap-3 border border-[#D8C7B4]/65 shadow-[0_12px_36px_rgba(0,0,0,0.72)] cursor-pointer"
            >
              <svg className="w-10 h-10 -rotate-90" viewBox="0 0 44 44">
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="3.5"
                />
                <circle
                  ref={stealRingRef}
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke={near.kind === 'jammer' ? '#22D3EE' : '#D8C7B4'}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray="113.1"
                  strokeDashoffset="113.1"
                />
              </svg>
              <div className="text-left">
                <p
                  className={`text-[11px] font-mono tracking-[0.14em] uppercase font-semibold ${
                    near.kind === 'jammer' ? 'text-cyan-300' : 'text-[#D8C7B4]'
                  }`}
                >
                  {near.kind === 'jammer'
                    ? 'Mantén [E] para apagar escáneres (6.5s)'
                    : `Mantén [E] para robar — ${formatCOP(near.product.price)}`}
                </p>
                <p className="text-xs text-zinc-200">
                  {near.kind === 'jammer' ? 'Terminal de Seguridad NORTH' : near.product.name}
                </p>
              </div>
            </button>
          ) : (
            <div className="glass-dark rounded-full px-4 py-2 text-[10px] sm:text-[10.5px] font-mono tracking-[0.13em] uppercase text-zinc-300 text-center">
              {stolenList.length > 0
                ? 'Escapa por SALIDA al fondo · o busca más prendas'
                : pointerLocked
                  ? 'Mouse apuntar · WASD mover · Shift correr · [E] robar'
                  : 'Clic o arrastra para mirar · WASD / Flechas · [E] robar'}
            </div>
          )}
        </div>
      )}

      {/* Virtual Touch Joystick & Action Buttons */}
      {status === 'playing' && (
        <>
          <div
            aria-label="Joystick de movimiento"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              const rect = e.currentTarget.getBoundingClientRect()
              joyOriginRef.current = {
                active: true,
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              }
              updateJoystick(e.clientX, e.clientY)
            }}
            onPointerMove={(e) => {
              if (!joyOriginRef.current.active) return
              updateJoystick(e.clientX, e.clientY)
            }}
            onPointerUp={() => {
              joyOriginRef.current.active = false
              inputRef.current.joyX = 0
              inputRef.current.joyY = 0
              if (joyKnobRef.current) {
                joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)'
              }
            }}
            onPointerCancel={() => {
              joyOriginRef.current.active = false
              inputRef.current.joyX = 0
              inputRef.current.joyY = 0
              if (joyKnobRef.current) {
                joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)'
              }
            }}
            className="fixed bottom-5 left-5 sm:bottom-8 sm:left-8 z-20 w-24 h-24 rounded-full glass-dark border border-white/20 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
          >
            <div
              ref={joyKnobRef}
              className="w-9 h-9 rounded-full bg-[#D8C7B4]/85 shadow-[0_0_16px_rgba(216,199,180,0.45)] pointer-events-none"
            />
          </div>

          <div className="fixed bottom-6 right-5 sm:bottom-8 sm:right-8 z-20 flex items-center gap-2.5">
            <button
              type="button"
              onPointerDown={() => {
                inputRef.current.sprint = true
              }}
              onPointerUp={() => {
                inputRef.current.sprint = false
              }}
              onPointerLeave={() => {
                inputRef.current.sprint = false
              }}
              className="glass-dark px-3.5 py-2.5 rounded-full text-[10px] font-mono tracking-[0.16em] uppercase text-zinc-200 active:bg-white/20 touch-none cursor-pointer"
            >
              Correr
            </button>
            <button
              type="button"
              onPointerDown={() => {
                inputRef.current.steal = true
              }}
              onPointerUp={() => {
                inputRef.current.steal = false
              }}
              onPointerLeave={() => {
                inputRef.current.steal = false
              }}
              className={`px-4 py-2.5 rounded-full text-[10px] font-mono font-semibold tracking-[0.16em] uppercase transition-all touch-none cursor-pointer ${
                near
                  ? 'bg-[#D8C7B4] text-[#1A1714] shadow-[0_0_20px_rgba(216,199,180,0.4)]'
                  : 'glass-dark text-zinc-400'
              }`}
            >
              Robar [E]
            </button>
          </div>
        </>
      )}

      {/* End-of-Round Glassmorphism Summary Overlay */}
      {status !== 'playing' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="glass-dark max-w-lg w-full rounded-3xl p-6 sm:p-8 border border-white/15 shadow-[0_32px_90px_rgba(0,0,0,0.75)]">
            <div className="flex items-center justify-between gap-2">
              <p
                className={`text-[10px] font-mono tracking-[0.26em] uppercase ${
                  status === 'escaped' ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                {status === 'escaped'
                  ? 'ATRACO COMPLETADO'
                  : status === 'guard'
                    ? 'GUARDIA TE DETECTÓ'
                    : status === 'timeout'
                      ? 'TIEMPO AGOTADO'
                      : 'ALARMA DE ESCÁNER'}
              </p>
              {isNewRecord && status === 'escaped' && (
                <span className="rounded-full bg-[#D8C7B4] px-3 py-0.5 text-[9.5px] font-mono font-semibold tracking-[0.16em] uppercase text-[#1A1714]">
                  ¡Nuevo Récord!
                </span>
              )}
            </div>

            <h2 className="mt-2 font-display text-3xl sm:text-4xl text-white tracking-wide">
              {status === 'escaped' ? '¡ATRACO EXITOSO!' : '¡ATRAPADO!'}
            </h2>

            <p className="mt-2 text-xs sm:text-sm text-zinc-300">
              {status === 'escaped'
                ? `Lograste escapar por SALIDA con ${stolenList.length} ${
                    stolenList.length === 1 ? 'prenda' : 'prendas'
                  } de NORTH.`
                : status === 'guard'
                  ? 'Un guardia de seguridad te interceptó con su linterna. Perdiste el botín sin asegurar de este intento.'
                  : 'Los sensores láser y cámaras bloquearon la bóveda. Perdiste el botín sin asegurar de este intento.'}
            </p>

            <div className="mt-4 max-h-44 overflow-y-auto no-scrollbar rounded-2xl bg-white/[0.04] border border-white/10 p-3 space-y-2">
              {stolenList.length === 0 ? (
                <p className="text-xs text-zinc-400 text-center py-3">
                  Ninguna prenda sustraída en esta ronda.
                </p>
              ) : (
                stolenList.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 text-xs border-b border-white/[0.06] last:border-b-0 pb-1.5 last:pb-0"
                  >
                    <span className="text-zinc-200 truncate">{item.name}</span>
                    <span className="font-mono text-[#D8C7B4] flex-shrink-0">
                      {formatCOP(item.price)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                  Botín Asegurado
                </p>
                <p className="mt-1 text-base font-mono font-semibold text-[#D8C7B4]">
                  {formatCOP(status === 'escaped' ? liveLootCOP : 0)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                  Récord Personal
                </p>
                <p className="mt-1 text-base font-mono font-semibold text-white">
                  {formatCOP(recordCOP)}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onGoCatalogo}
                className="glass-dark px-4 py-2.5 rounded-full text-[10.5px] tracking-[0.16em] uppercase text-zinc-300 hover:text-white cursor-pointer"
              >
                Catálogo
              </button>
              <button
                type="button"
                onClick={onGoInicio}
                className="glass-dark px-5 py-2.5 rounded-full text-[10.5px] tracking-[0.16em] uppercase text-white/90 hover:border-white/40 cursor-pointer"
              >
                Volver a la tienda
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="px-6 py-2.5 rounded-full bg-[#D8C7B4] text-[#1A1714] text-[10.5px] font-semibold tracking-[0.18em] uppercase hover:bg-[#C5AF97] transition-colors cursor-pointer"
              >
                Volver a jugar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
