import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Center, useGLTF } from '@react-three/drei'
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from 'react'
import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'
import { GARMENTS, type GarmentProduct } from '../../data/northCatalog'

export type DisplayStyle = 'rack' | 'vitrine' | 'plinth'

export interface HeistSlot {
  id: string
  product: GarmentProduct
  x: number
  z: number
  rotY: number
  style: DisplayStyle
}

// 16 curated distinct NORTH garments arranged across Chrome Racks, Glass Vitrines & VIP Plinths
const HEIST_SPEC: { idx: number; x: number; z: number; rotY: number; style: DisplayStyle }[] = [
  { idx: 0, x: -4.8, z: 5.2, rotY: 0.42, style: 'rack' },     // N-01 Camiseta Essential Carbón
  { idx: 16, x: 4.8, z: 5.2, rotY: -0.42, style: 'rack' },    // N-17 Camisa Oxford Blanco Hielo
  { idx: 1, x: -5.4, z: 0.2, rotY: 0.38, style: 'vitrine' },  // N-02 Camiseta Boxy Terracota
  { idx: 5, x: 5.4, z: 0.2, rotY: -0.38, style: 'vitrine' },  // N-06 Polo Colorblock Carbón
  { idx: 20, x: -5.0, z: -5.2, rotY: 0.4, style: 'rack' },    // N-21 Camisilla Rib Carbón
  { idx: 18, x: 5.0, z: -5.2, rotY: -0.4, style: 'rack' },    // N-19 Sobrecamisa Twill Camel
  { idx: 24, x: 0.0, z: -6.2, rotY: 0.0, style: 'plinth' },   // N-25 Buzo Half-Zip Espresso
  { idx: 23, x: -5.4, z: -10.8, rotY: 0.36, style: 'vitrine' },// N-24 Chaleco Acolchado Ónix
  { idx: 17, x: 5.4, z: -10.8, rotY: -0.36, style: 'vitrine' },// N-18 Camisa Camp Lino Carbón
  { idx: 26, x: -5.0, z: -16.4, rotY: 0.4, style: 'rack' },   // N-27 Buzo Raglan Bicolor
  { idx: 28, x: 5.0, z: -16.4, rotY: -0.4, style: 'rack' },   // N-29 Henley Manga Larga Oliva
  { idx: 29, x: 0.0, z: -17.2, rotY: 0.0, style: 'plinth' },  // N-30 Bomber Técnica VIP
  { idx: 25, x: -4.8, z: -22.2, rotY: 0.34, style: 'plinth' },// N-26 Hoodie Heavy Borgoña
  { idx: 19, x: 4.8, z: -22.2, rotY: -0.34, style: 'plinth' },// N-20 Sobrecamisa Wool Grafito
  { idx: 11, x: -2.6, z: -25.0, rotY: 0.22, style: 'rack' },  // N-12 Polo Atelier
  { idx: 27, x: 2.6, z: -25.0, rotY: -0.22, style: 'rack' },  // N-28 Hoodie Zip Grafito
]

export const HEIST_SLOTS: HeistSlot[] = HEIST_SPEC.map((s) => ({
  id: GARMENTS[s.idx].id,
  product: GARMENTS[s.idx],
  x: s.x,
  z: s.z,
  rotY: s.rotY,
  style: s.style,
}))

// Cover columns for tactical FPS stealth hiding
export const COVER_PILLARS: { x: number; z: number }[] = [
  { x: -2.45, z: 2.2 },
  { x: 2.45, z: 2.2 },
  { x: -2.45, z: -11.4 },
  { x: 2.45, z: -11.4 },
  { x: -2.45, z: -20.5 },
  { x: 2.45, z: -20.5 },
]

export const JAMMER_POS = { x: -7.1, z: -13.6 }

export const ARENA_X_LIMIT = 7.9
const ARENA_Z_MIN = -28.0
const ARENA_Z_MAX = 10.9
const PLAYER_RADIUS = 0.40
const STEAL_RADIUS = 2.45
const STEAL_HOLD_SECONDS = 1.05
const JAM_HOLD_SECONDS = 0.85
const JAM_DURATION_SECONDS = 6.5
const ROUND_SECONDS = 60

interface LaserGate {
  zBase: number
  zAmp: number
  freq: number
  phase: number
  minX: number
  maxX: number
}

const LASER_GATES: LaserGate[] = [
  { zBase: -1.4, zAmp: 1.9, freq: 1.05, phase: 0.0, minX: -2.15, maxX: 2.15 },
  { zBase: -13.4, zAmp: 1.85, freq: 1.22, phase: 1.6, minX: -2.15, maxX: 2.15 },
  { zBase: -23.6, zAmp: 1.35, freq: 1.35, phase: 2.9, minX: -2.15, maxX: 2.15 },
]

interface CameraSweep {
  mountX: number
  mountZ: number
  baseX: number
  baseZ: number
  sweepX: number
  sweepZ: number
  speed: number
  phase: number
  radius: number
}

const CAMERA_SWEEPS: CameraSweep[] = [
  { mountX: -7.9, mountZ: -2.6, baseX: -3.2, baseZ: -2.6, sweepX: 2.2, sweepZ: 2.4, speed: 0.88, phase: 0.0, radius: 1.55 },
  { mountX: 7.9, mountZ: -8.6, baseX: 3.1, baseZ: -8.6, sweepX: 2.2, sweepZ: 2.4, speed: 0.96, phase: 1.9, radius: 1.55 },
  { mountX: -7.9, mountZ: -19.2, baseX: -2.8, baseZ: -19.2, sweepX: 2.5, sweepZ: 2.0, speed: 1.04, phase: 3.4, radius: 1.55 },
]

const ROTOR_CENTER = { x: 0, z: -17.2, length: 4.15, speed: 0.62 }

export interface HeistRadarSnapshot {
  px: number
  pz: number
  yaw: number
  jamSeconds: number
  cameras: { x: number; z: number; r: number }[]
  lasers: { z: number; minX: number; maxX: number }[]
  rotorAngle: number
}

export interface HeistInputState {
  forward: boolean
  backward: boolean
  left: boolean
  right: boolean
  turnLeft: boolean
  turnRight: boolean
  sprint: boolean
  steal: boolean
  joyX: number
  joyY: number
  lookDeltaX: number
  lookDeltaY: number
}

export type NearInteraction =
  | { kind: 'garment'; product: GarmentProduct }
  | { kind: 'jammer'; cooldown: number; active: boolean }
  | null

interface HeistArenaSceneProps {
  roundId: number
  playing: boolean
  inputRef: MutableRefObject<HeistInputState>
  stealRingRef: MutableRefObject<SVGCircleElement | null>
  radarRef: MutableRefObject<HeistRadarSnapshot>
  stolenSetRef: MutableRefObject<Set<string>>
  collectedIds: string[]
  targetId: string | null
  jamRemaining: number
  jamCooldown: number
  onNearChange: (near: NearInteraction) => void
  onStealComplete: (product: GarmentProduct) => void
  onJamActivate: () => void
  onJamTick: (remaining: number, cooldown: number) => void
  onTimeTick: (secondsLeft: number) => void
  onEndRound: (reason: 'escaped' | 'caught' | 'timeout') => void
  onPointerLockChange?: (locked: boolean) => void
}

function createExitSignTexture(readyToEscape: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.font = '600 68px "Cormorant Garamond", Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = readyToEscape ? 'rgba(52, 211, 153, 0.95)' : 'rgba(216, 199, 180, 0.9)'
  ctx.shadowBlur = 22
  ctx.fillStyle = readyToEscape ? '#6EE7B7' : '#F4E9D9'
  ctx.fillText('S A L I D A', 256, 68)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function segmentCircleHit(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  r: number,
): boolean {
  const vx = bx - ax
  const vz = bz - az
  const lenSq = vx * vx + vz * vz
  if (lenSq < 1e-6) return Math.hypot(cx - ax, cz - az) < r
  const t = Math.max(0, Math.min(1, ((cx - ax) * vx + (cz - az) * vz) / lenSq))
  const px = ax + t * vx
  const pz = az + t * vz
  return Math.hypot(cx - px, cz - pz) < r
}

function HeistGarmentDisplay({
  slot,
  collected,
  isTarget,
}: {
  slot: HeistSlot
  collected: boolean
  isTarget: boolean
}) {
  const gltf = useGLTF(slot.product.model, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
  const modelRef = useRef<THREE.Group>(null)
  const barMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const lightRef = useRef<THREE.PointLight>(null)

  const normalized = useMemo(() => {
    const clone = gltf.scene.clone(true)
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => {
            if (m) m.side = THREE.DoubleSide
          })
        } else if (mesh.material) {
          mesh.material.side = THREE.DoubleSide
        }
      }
    })
    const box = new THREE.Box3().setFromObject(clone)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)
    const maxDim = Math.max(size.x, size.y, size.z, 0.001)
    const sc = (slot.style === 'plinth' ? 1.62 : 1.48) / maxDim
    clone.position.set(-center.x * sc, -center.y * sc, -center.z * sc)
    clone.scale.setScalar(sc)
    return clone
  }, [gltf.scene, slot.style])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.033)
    const t = state.clock.elapsedTime
    if (modelRef.current) {
      const targetScale = collected ? 0.001 : isTarget ? 1.1 : 1.0
      const sc = THREE.MathUtils.damp(modelRef.current.scale.x, targetScale, 8, dt)
      modelRef.current.scale.setScalar(sc)
      modelRef.current.visible = sc > 0.02
      modelRef.current.position.y = 1.48 + Math.sin(t * 1.4 + slot.z * 0.4) * 0.035
      modelRef.current.rotation.y = slot.rotY + Math.sin(t * 0.65 + slot.x) * 0.14
    }
    if (barMatRef.current) {
      barMatRef.current.emissive.set(collected ? '#1C1E26' : isTarget ? '#D8C7B4' : '#F4F7FB')
      barMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        barMatRef.current.emissiveIntensity,
        collected ? 0.08 : isTarget ? 2.6 : 1.5,
        8,
        dt,
      )
    }
    if (lightRef.current) {
      lightRef.current.intensity = THREE.MathUtils.damp(
        lightRef.current.intensity,
        collected ? 0.1 : isTarget ? 4.8 : 2.6,
        8,
        dt,
      )
    }
  })

  return (
    <group position={[slot.x, 0, slot.z]}>
      {/* Base obsidian plinth */}
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[1.05, 0.32, 0.72]} />
        <meshStandardMaterial color="#13141A" roughness={0.48} metalness={0.5} />
      </mesh>

      {/* Gold-champagne VIP trim ring on VIP plinths */}
      {slot.style === 'plinth' && (
        <mesh position={[0, 0.33, 0]}>
          <boxGeometry args={[1.1, 0.025, 0.77]} />
          <meshStandardMaterial color="#D8C7B4" metalness={0.85} roughness={0.25} />
        </mesh>
      )}

      {/* Chrome overhead hanging arch on rack stations */}
      {slot.style === 'rack' && (
        <group rotation={[0, slot.rotY, 0]}>
          <mesh position={[-0.52, 1.38, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 2.45, 10]} />
            <meshStandardMaterial color="#8E94A0" metalness={0.9} roughness={0.24} />
          </mesh>
          <mesh position={[0.52, 1.38, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 2.45, 10]} />
            <meshStandardMaterial color="#8E94A0" metalness={0.9} roughness={0.24} />
          </mesh>
          <mesh position={[0, 2.6, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.022, 0.022, 1.06, 10]} />
            <meshStandardMaterial color="#8E94A0" metalness={0.9} roughness={0.24} />
          </mesh>
        </group>
      )}

      {/* Architectural smoked glass vitrine enclosure (dissolves smoothly once looted) */}
      {slot.style === 'vitrine' && !collected && (
        <group position={[0, 1.32, 0]}>
          <mesh>
            <boxGeometry args={[1.06, 2.0, 0.74]} />
            <meshPhysicalMaterial
              color={isTarget ? '#D8C7B4' : '#DCE5F2'}
              transparent
              opacity={isTarget ? 0.16 : 0.10}
              roughness={0.08}
              metalness={0.15}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 1.02, 0]}>
            <boxGeometry args={[1.1, 0.05, 0.78]} />
            <meshStandardMaterial color="#1A1C24" metalness={0.7} roughness={0.35} />
          </mesh>
        </group>
      )}

      {/* Signature linear white bottom LED bar */}
      <mesh position={[0, 0.34, 0]}>
        <boxGeometry args={[0.88, 0.022, 0.085]} />
        <meshStandardMaterial
          ref={barMatRef}
          color="#FFFFFF"
          emissive="#F4F7FB"
          emissiveIntensity={1.5}
        />
      </mesh>

      <pointLight
        ref={lightRef}
        position={[0, 0.95, 0.4]}
        color={isTarget ? '#FFE9CF' : '#F2F6FF'}
        intensity={2.6}
        distance={4.8}
        decay={1.9}
      />

      <group ref={modelRef} position={[0, 1.48, 0]}>
        <Center>
          <primitive object={normalized} />
        </Center>
      </group>
    </group>
  )
}

function SecurityCameraRig({
  sweep,
  jamActive,
  coneRef,
  headRef,
}: {
  sweep: CameraSweep
  jamActive: boolean
  coneRef: (el: THREE.Group | null) => void
  headRef: (el: THREE.Group | null) => void
}) {
  return (
    <>
      {/* Wall-mounted security camera bracket */}
      <group position={[sweep.mountX, 3.85, sweep.mountZ]}>
        <mesh position={[sweep.mountX < 0 ? 0.2 : -0.2, 0, 0]}>
          <boxGeometry args={[0.45, 0.08, 0.08]} />
          <meshStandardMaterial color="#27272A" metalness={0.8} roughness={0.3} />
        </mesh>
        <group ref={headRef}>
          <mesh>
            <boxGeometry args={[0.24, 0.16, 0.34]} />
            <meshStandardMaterial color="#18181B" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0, 0.18]}>
            <cylinderGeometry args={[0.05, 0.05, 0.05, 12]} />
            <meshStandardMaterial
              color={jamActive ? '#38BDF8' : '#EF4444'}
              emissive={jamActive ? '#38BDF8' : '#EF4444'}
              emissiveIntensity={2.6}
            />
          </mesh>
        </group>
      </group>

      {/* Moving floor volumetric scan cone & dual concentric reticle rings */}
      <group ref={coneRef} position={[sweep.baseX, 0, sweep.baseZ]}>
        <mesh position={[0, 1.95, 0]}>
          <coneGeometry args={[sweep.radius, 3.9, 28, 1, true]} />
          <meshBasicMaterial
            color={jamActive ? '#38BDF8' : '#EF4444'}
            transparent
            opacity={jamActive ? 0.04 : 0.15}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <ringGeometry args={[sweep.radius - 0.12, sweep.radius, 36]} />
          <meshBasicMaterial
            color={jamActive ? '#38BDF8' : '#F87171'}
            transparent
            opacity={jamActive ? 0.25 : 0.78}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
          <ringGeometry args={[sweep.radius * 0.52, sweep.radius * 0.58, 32]} />
          <meshBasicMaterial
            color={jamActive ? '#38BDF8' : '#FCA5A5'}
            transparent
            opacity={jamActive ? 0.15 : 0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]}>
          <circleGeometry args={[sweep.radius - 0.12, 32]} />
          <meshBasicMaterial
            color={jamActive ? '#38BDF8' : '#EF4444'}
            transparent
            opacity={jamActive ? 0.04 : 0.17}
          />
        </mesh>
      </group>
    </>
  )
}

function ArenaWorld({
  roundId,
  playing,
  inputRef,
  stealRingRef,
  radarRef,
  stolenSetRef,
  collectedIds,
  targetId,
  jamRemaining,
  jamCooldown,
  onNearChange,
  onStealComplete,
  onJamActivate,
  onJamTick,
  onTimeTick,
  onEndRound,
}: HeistArenaSceneProps & {
  stolenSetRef: MutableRefObject<Set<string>>
  collectedIds: string[]
  targetId: string | null
  jamRemaining: number
  jamCooldown: number
}) {
  const { camera, scene } = useThree()
  const fog = useMemo(() => new THREE.FogExp2('#08080A', 0.021), [])

  // First-person gloved forearms attached cleanly under camera perspective
  const fpHandsRef = useRef<THREE.Group | null>(null)
  const leftHandRef = useRef<THREE.Group | null>(null)
  const rightHandRef = useRef<THREE.Group | null>(null)

  const laserRefs = useRef<(THREE.Group | null)[]>([])
  const camConeRefs = useRef<(THREE.Group | null)[]>([])
  const camHeadRefs = useRef<(THREE.Group | null)[]>([])
  const rotorRef = useRef<THREE.Group | null>(null)

  const simRef = useRef({
    x: 0,
    z: 9.6,
    yaw: 0,
    pitch: -0.04,
    elapsed: 0,
    timeRemaining: ROUND_SECONDS,
    lastReportedSec: ROUND_SECONDS,
    jamTimer: 0,
    jamCd: 0,
    lastJamReported: 0,
    lastCdReported: 0,
    actionKey: null as string | null,
    actionTime: 0,
    lastNearKey: null as string | null,
    stridePhase: 0,
    ended: false,
  })

  // Reset FPS state cleanly each round
  useEffect(() => {
    simRef.current = {
      x: 0,
      z: 9.6,
      yaw: 0,
      pitch: -0.04,
      elapsed: 0,
      timeRemaining: ROUND_SECONDS,
      lastReportedSec: ROUND_SECONDS,
      jamTimer: 0,
      jamCd: 0,
      lastJamReported: 0,
      lastCdReported: 0,
      actionKey: null,
      actionTime: 0,
      lastNearKey: null,
      stridePhase: 0,
      ended: false,
    }
    camera.rotation.order = 'YXZ'
    camera.position.set(0, 1.62, 9.6)
    camera.rotation.set(-0.04, 0, 0)
    if (stealRingRef.current) {
      stealRingRef.current.style.strokeDashoffset = '113.1'
    }
  }, [roundId, camera, stealRingRef])

  useEffect(() => {
    scene.background = new THREE.Color('#08080A')
    scene.fog = fog
  }, [scene, fog])

  const readyToEscape = collectedIds.length > 0
  const jamActive = jamRemaining > 0
  const exitTex = useMemo(() => createExitSignTexture(readyToEscape), [readyToEscape])
  useEffect(() => {
    return () => exitTex?.dispose()
  }, [exitTex])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.033)
    const sim = simRef.current
    if (!playing || sim.ended) return

    sim.elapsed += dt
    sim.timeRemaining = Math.max(0, sim.timeRemaining - dt)
    const secCeil = Math.ceil(sim.timeRemaining)
    if (secCeil !== sim.lastReportedSec) {
      sim.lastReportedSec = secCeil
      onTimeTick(secCeil)
    }
    if (sim.timeRemaining <= 0) {
      sim.ended = true
      onEndRound('timeout')
      return
    }

    if (sim.jamTimer > 0) sim.jamTimer = Math.max(0, sim.jamTimer - dt)
    if (sim.jamCd > 0) sim.jamCd = Math.max(0, sim.jamCd - dt)
    const jamCeil = Math.ceil(sim.jamTimer)
    const cdCeil = Math.ceil(sim.jamCd)
    if (jamCeil !== sim.lastJamReported || cdCeil !== sim.lastCdReported) {
      sim.lastJamReported = jamCeil
      sim.lastCdReported = cdCeil
      onJamTick(jamCeil, cdCeil)
    }

    // 1. First-Person Look (Pointer Lock + Drag + Keyboard Turn)
    const inp = inputRef.current
    if (inp.lookDeltaX !== 0 || inp.lookDeltaY !== 0) {
      sim.yaw -= inp.lookDeltaX * 0.0024
      sim.pitch = THREE.MathUtils.clamp(sim.pitch - inp.lookDeltaY * 0.0022, -0.58, 0.45)
      inp.lookDeltaX = 0
      inp.lookDeltaY = 0
    }
    const turnDir = (inp.turnLeft ? 1 : 0) - (inp.turnRight ? 1 : 0)
    if (turnDir !== 0) {
      sim.yaw += turnDir * 2.15 * dt
    }

    // 2. First-Person Movement relative to yaw (-Z forward at yaw = 0)
    const fInput = (inp.forward ? 1 : 0) - (inp.backward ? 1 : 0) - inp.joyY
    const sInput = (inp.right ? 1 : 0) - (inp.left ? 1 : 0) + inp.joyX
    const fwdX = -Math.sin(sim.yaw)
    const fwdZ = -Math.cos(sim.yaw)
    const rgtX = Math.cos(sim.yaw)
    const rgtZ = -Math.sin(sim.yaw)

    let mx = fwdX * fInput + rgtX * sInput
    let mz = fwdZ * fInput + rgtZ * sInput
    const mag = Math.hypot(mx, mz)
    if (mag > 1) {
      mx /= mag
      mz /= mag
    }

    const moveSpeed = inp.sprint ? 7.4 : 4.9
    let nextX = THREE.MathUtils.clamp(sim.x + mx * moveSpeed * dt, -ARENA_X_LIMIT, ARENA_X_LIMIT)
    let nextZ = THREE.MathUtils.clamp(sim.z + mz * moveSpeed * dt, ARENA_Z_MIN, ARENA_Z_MAX)

    // Smooth AABB slide collisions against pedestals, vitrines & fluted cover columns
    for (const slot of HEIST_SLOTS) {
      const halfW = 0.56 + PLAYER_RADIUS
      const halfD = 0.40 + PLAYER_RADIUS
      const dx = nextX - slot.x
      const dz = nextZ - slot.z
      if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
        const pushX = halfW - Math.abs(dx)
        const pushZ = halfD - Math.abs(dz)
        if (pushX < pushZ) nextX = slot.x + (dx >= 0 ? halfW : -halfW)
        else nextZ = slot.z + (dz >= 0 ? halfD : -halfD)
      }
    }
    for (const col of COVER_PILLARS) {
      const half = 0.42 + PLAYER_RADIUS
      const dx = nextX - col.x
      const dz = nextZ - col.z
      if (Math.abs(dx) < half && Math.abs(dz) < half) {
        const pushX = half - Math.abs(dx)
        const pushZ = half - Math.abs(dz)
        if (pushX < pushZ) nextX = col.x + (dx >= 0 ? half : -half)
        else nextZ = col.z + (dz >= 0 ? half : -half)
      }
    }

    sim.x = nextX
    sim.z = nextZ
    if (mag > 0.08) {
      sim.stridePhase += dt * (inp.sprint ? 14 : 9.5)
    }

    // Apply First-Person Camera Position + Stride Head-Bob + Look Orientation
    const bobY = mag > 0.08 ? Math.sin(sim.stridePhase * 2) * 0.032 : Math.sin(sim.elapsed * 2.0) * 0.008
    const bobX = mag > 0.08 ? Math.cos(sim.stridePhase) * 0.024 : 0
    camera.position.set(sim.x + rgtX * bobX, 1.62 + bobY, sim.z + rgtZ * bobX)
    camera.rotation.set(sim.pitch, sim.yaw, 0)

    // Sync First-Person Gloved Hands Viewmodel cleanly with Camera
    if (fpHandsRef.current) {
      fpHandsRef.current.position.copy(camera.position)
      fpHandsRef.current.rotation.copy(camera.rotation)
      const reach = sim.actionTime > 0 ? Math.min(1, sim.actionTime / 0.35) : 0
      const handBob = Math.sin(sim.stridePhase * 2) * 0.012
      if (leftHandRef.current) {
        leftHandRef.current.position.z = -0.38 - reach * 0.22
        leftHandRef.current.position.y = -0.17 + handBob + reach * 0.08
      }
      if (rightHandRef.current) {
        rightHandRef.current.position.z = -0.38 - reach * 0.24
        rightHandRef.current.position.y = -0.17 - handBob + reach * 0.09
      }
    }

    // 3. Proximity Detection (preferring garment closest to forward gaze within range, or Jammer console)
    let bestGarment: HeistSlot | null = null
    let bestScore = Infinity
    for (const slot of HEIST_SLOTS) {
      if (stolenSetRef.current.has(slot.id)) continue
      const dx = slot.x - sim.x
      const dz = slot.z - sim.z
      const dist = Math.hypot(dx, dz)
      if (dist < STEAL_RADIUS) {
        const dot = dist > 0.01 ? (dx * fwdX + dz * fwdZ) / dist : 1
        const score = dist - dot * 0.65
        if (score < bestScore) {
          bestScore = score
          bestGarment = slot
        }
      }
    }

    const jamDist = Math.hypot(JAMMER_POS.x - sim.x, JAMMER_POS.z - sim.z)
    const nearJammer = !bestGarment && jamDist < 2.25 && sim.jamCd <= 0 && sim.jamTimer <= 0
    const nextNearKey = bestGarment ? bestGarment.id : nearJammer ? 'jammer' : null

    if (nextNearKey !== sim.lastNearKey) {
      sim.lastNearKey = nextNearKey
      if (bestGarment) onNearChange({ kind: 'garment', product: bestGarment.product })
      else if (nearJammer) onNearChange({ kind: 'jammer', cooldown: cdCeil, active: sim.jamTimer > 0 })
      else onNearChange(null)
    }

    // 4. Hold [E] to Steal Garment OR Hack Jammer Terminal
    if (nextNearKey && inp.steal) {
      if (sim.actionKey !== nextNearKey) {
        sim.actionKey = nextNearKey
        sim.actionTime = 0
      }
      const needed = nextNearKey === 'jammer' ? JAM_HOLD_SECONDS : STEAL_HOLD_SECONDS
      sim.actionTime = Math.min(needed, sim.actionTime + dt)
      const pct = sim.actionTime / needed
      if (stealRingRef.current) {
        stealRingRef.current.style.strokeDashoffset = (113.1 * (1 - pct)).toFixed(2)
      }
      if (sim.actionTime >= needed) {
        sim.actionKey = null
        sim.actionTime = 0
        sim.lastNearKey = null
        if (stealRingRef.current) stealRingRef.current.style.strokeDashoffset = '113.1'
        onNearChange(null)
        if (nextNearKey === 'jammer') {
          sim.jamTimer = JAM_DURATION_SECONDS
          sim.jamCd = JAM_DURATION_SECONDS + 9.0
          onJamActivate()
        } else if (bestGarment) {
          stolenSetRef.current.add(bestGarment.id)
          onStealComplete(bestGarment.product)
        }
      }
    } else {
      sim.actionKey = null
      sim.actionTime = 0
      if (stealRingRef.current) stealRingRef.current.style.strokeDashoffset = '113.1'
    }

    // 5. Security Cameras, Laser Gates & Central Rotor Sweeper + Real-Time Detection
    const sensorsLive = sim.elapsed > 1.0 && sim.jamTimer <= 0
    const camPositions: { x: number; z: number; r: number }[] = []
    const laserPositions: { z: number; minX: number; maxX: number }[] = []

    for (let i = 0; i < CAMERA_SWEEPS.length; i++) {
      const sp = CAMERA_SWEEPS[i]
      const ang = sim.elapsed * sp.speed + sp.phase
      const sx = sp.baseX + Math.cos(ang) * sp.sweepX
      const sz = sp.baseZ + Math.sin(ang * 0.82) * sp.sweepZ
      camPositions.push({ x: sx, z: sz, r: sp.radius })

      const grp = camConeRefs.current[i]
      if (grp) grp.position.set(sx, 0, sz)
      const head = camHeadRefs.current[i]
      if (head) head.lookAt(sx, 0.2, sz)

      if (sensorsLive && Math.hypot(sim.x - sx, sim.z - sz) < sp.radius - 0.14) {
        sim.ended = true
        onEndRound('caught')
        return
      }
    }

    for (let i = 0; i < LASER_GATES.length; i++) {
      const lg = LASER_GATES[i]
      const lz = lg.zBase + Math.sin(sim.elapsed * lg.freq + lg.phase) * lg.zAmp
      laserPositions.push({ z: lz, minX: lg.minX, maxX: lg.maxX })

      const lgrp = laserRefs.current[i]
      if (lgrp) lgrp.position.set(0, 0, lz)

      if (sensorsLive && Math.abs(sim.z - lz) < 0.34 && sim.x >= lg.minX && sim.x <= lg.maxX) {
        sim.ended = true
        onEndRound('caught')
        return
      }
    }

    const rotorAng = sim.elapsed * ROTOR_CENTER.speed
    if (rotorRef.current) {
      rotorRef.current.rotation.y = -rotorAng
    }
    if (sensorsLive) {
      for (const offset of [0, Math.PI]) {
        const a = rotorAng + offset
        const ex = ROTOR_CENTER.x + Math.cos(a) * ROTOR_CENTER.length
        const ez = ROTOR_CENTER.z + Math.sin(a) * ROTOR_CENTER.length
        if (segmentCircleHit(ROTOR_CENTER.x, ROTOR_CENTER.z, ex, ez, sim.x, sim.z, 0.34)) {
          sim.ended = true
          onEndRound('caught')
          return
        }
      }
    }

    // Update live tactical radar ref (zero React setState!)
    radarRef.current = {
      px: sim.x,
      pz: sim.z,
      yaw: sim.yaw,
      jamSeconds: sim.jamTimer,
      cameras: camPositions,
      lasers: laserPositions,
      rotorAngle: rotorAng,
    }

    // 6. SALIDA Exit Escape Check (requires >= 1 stolen garment)
    if (stolenSetRef.current.size > 0 && sim.z <= -26.8 && Math.abs(sim.x) <= 2.1) {
      sim.ended = true
      onEndRound('escaped')
    }
  })

  return (
    <>
      <ambientLight intensity={0.44} color="#E6ECF5" />
      <directionalLight position={[5, 11, 8]} intensity={0.62} color="#FFFFFF" />
      <directionalLight position={[-6, 8, -12]} intensity={0.42} color="#9BB2D6" />

      {/* Polished Noir Showroom Floor + Recessed Guide Runners */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -8.5]}>
        <planeGeometry args={[20, 44]} />
        <meshStandardMaterial color="#0D0E13" roughness={0.44} metalness={0.28} />
      </mesh>
      {[-2.25, 2.25].map((rx) => (
        <mesh key={`runner-${rx}`} rotation={[-Math.PI / 2, 0, 0]} position={[rx, 0.008, -8.5]}>
          <planeGeometry args={[0.04, 38]} />
          <meshBasicMaterial color="#D8C7B4" transparent opacity={0.22} />
        </mesh>
      ))}

      {/* Architectural Coffered Ceiling + Recessed Track Lights */}
      <mesh position={[0, 4.65, -8.5]}>
        <boxGeometry args={[18.2, 0.25, 42]} />
        <meshStandardMaterial color="#090A0E" roughness={0.7} />
      </mesh>
      {[-22, -16, -10, -4, 2, 8].map((cz) => (
        <mesh key={`ceil-${cz}`} position={[0, 4.48, cz]}>
          <boxGeometry args={[12.5, 0.04, 0.08]} />
          <meshStandardMaterial color="#FFFFFF" emissive="#E2E8F0" emissiveIntensity={0.85} />
        </mesh>
      ))}

      {/* Fluted Stealth Cover Pillars with Brushed Steel Trim */}
      {COVER_PILLARS.map((col, idx) => (
        <group key={`pillar-${idx}`} position={[col.x, 0, col.z]}>
          <mesh position={[0, 2.3, 0]}>
            <boxGeometry args={[0.84, 4.6, 0.84]} />
            <meshStandardMaterial color="#13141B" roughness={0.55} metalness={0.42} />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[0.92, 0.28, 0.92]} />
            <meshStandardMaterial color="#272935" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.45, 0]}>
            <boxGeometry args={[0.86, 0.03, 0.86]} />
            <meshStandardMaterial color="#D8C7B4" emissive="#D8C7B4" emissiveIntensity={0.4} />
          </mesh>
        </group>
      ))}

      {/* Perimeter Boutique Walls */}
      <mesh position={[-8.6, 2.3, -8.5]}>
        <boxGeometry args={[0.6, 4.7, 42]} />
        <meshStandardMaterial color="#101118" roughness={0.62} metalness={0.35} />
      </mesh>
      <mesh position={[8.6, 2.3, -8.5]}>
        <boxGeometry args={[0.6, 4.7, 42]} />
        <meshStandardMaterial color="#101118" roughness={0.62} metalness={0.35} />
      </mesh>
      <mesh position={[0, 2.3, 12.2]}>
        <boxGeometry args={[17.8, 4.7, 0.6]} />
        <meshStandardMaterial color="#0F1016" roughness={0.65} metalness={0.35} />
      </mesh>
      <mesh position={[-5.4, 2.3, -29.0]}>
        <boxGeometry args={[6.8, 4.7, 0.6]} />
        <meshStandardMaterial color="#0F1016" roughness={0.65} metalness={0.35} />
      </mesh>
      <mesh position={[5.4, 2.3, -29.0]}>
        <boxGeometry args={[6.8, 4.7, 0.6]} />
        <meshStandardMaterial color="#0F1016" roughness={0.65} metalness={0.35} />
      </mesh>

      {/* Security Jammer Console Pillar */}
      <group position={[JAMMER_POS.x, 0, JAMMER_POS.z]}>
        <mesh position={[0, 0.65, 0]}>
          <boxGeometry args={[0.64, 1.3, 0.56]} />
          <meshStandardMaterial color="#151720" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0.25, 1.25, 0]} rotation={[0, 0, -0.42]}>
          <boxGeometry args={[0.04, 0.44, 0.48]} />
          <meshStandardMaterial
            color={jamActive ? '#38BDF8' : jamCooldown > 0 ? '#52525B' : '#22D3EE'}
            emissive={jamActive ? '#38BDF8' : jamCooldown > 0 ? '#27272A' : '#06B6D4'}
            emissiveIntensity={jamActive ? 2.4 : jamCooldown > 0 ? 0.25 : 1.7}
          />
        </mesh>
        <pointLight
          position={[0.5, 1.4, 0]}
          color="#22D3EE"
          intensity={jamCooldown <= 0 ? 2.4 : 0.4}
          distance={4.5}
        />
      </group>

      {/* Illuminated SALIDA Exit Portal (z = -28.6) */}
      <group position={[0, 0, -28.6]}>
        <mesh position={[-2.0, 2.0, 0]}>
          <boxGeometry args={[0.45, 4.0, 0.7]} />
          <meshStandardMaterial color="#14151B" roughness={0.48} metalness={0.5} />
        </mesh>
        <mesh position={[2.0, 2.0, 0]}>
          <boxGeometry args={[0.45, 4.0, 0.7]} />
          <meshStandardMaterial color="#14151B" roughness={0.48} metalness={0.5} />
        </mesh>
        <mesh position={[0, 4.15, 0]}>
          <boxGeometry args={[4.45, 0.48, 0.7]} />
          <meshStandardMaterial color="#14151B" roughness={0.48} metalness={0.5} />
        </mesh>
        <mesh position={[0, 0.025, 0.4]}>
          <boxGeometry args={[3.55, 0.03, 0.16]} />
          <meshStandardMaterial
            color="#FFFFFF"
            emissive={readyToEscape ? '#34D399' : '#D8C7B4'}
            emissiveIntensity={readyToEscape ? 2.6 : 1.1}
          />
        </mesh>
        {exitTex && (
          <mesh position={[0, 3.35, 0.38]}>
            <planeGeometry args={[2.75, 0.68]} />
            <meshBasicMaterial map={exitTex} transparent depthWrite={false} />
          </mesh>
        )}
        <pointLight
          position={[0, 2.6, 1.4]}
          color={readyToEscape ? '#34D399' : '#D8C7B4'}
          intensity={readyToEscape ? 7.5 : 2.8}
          distance={10}
        />
      </group>

      {/* 16 Garment Displays (Chrome Racks, Glass Vitrines & VIP Plinths) */}
      <Suspense fallback={null}>
        {HEIST_SLOTS.map((slot) => (
          <HeistGarmentDisplay
            key={slot.id}
            slot={slot}
            collected={collectedIds.includes(slot.id)}
            isTarget={targetId === slot.id}
          />
        ))}
      </Suspense>

      {/* 3 Sweeping Wall-Mounted Security Cameras + Volumetric Cones */}
      {CAMERA_SWEEPS.map((sp, i) => (
        <SecurityCameraRig
          key={`cam-${i}`}
          sweep={sp}
          jamActive={jamActive}
          coneRef={(el) => {
            camConeRefs.current[i] = el
          }}
          headRef={(el) => {
            camHeadRefs.current[i] = el
          }}
        />
      ))}

      {/* 3 Multi-Beam Volumetric Laser Scanner Gates */}
      {LASER_GATES.map((lg, i) => {
        const span = lg.maxX - lg.minX
        const midX = (lg.minX + lg.maxX) * 0.5
        return (
          <group
            key={`laser-${i}`}
            ref={(el) => {
              laserRefs.current[i] = el
            }}
            position={[0, 0, lg.zBase]}
          >
            {/* Emitter pylons */}
            {[lg.minX, lg.maxX].map((px, pIdx) => (
              <group key={pIdx} position={[px, 0, 0]}>
                <mesh position={[0, 0.9, 0]}>
                  <boxGeometry args={[0.16, 1.8, 0.16]} />
                  <meshStandardMaterial color="#1F2028" metalness={0.75} roughness={0.28} />
                </mesh>
                <mesh position={[0, 1.84, 0]}>
                  <sphereGeometry args={[0.08, 12, 12]} />
                  <meshStandardMaterial
                    color={jamActive ? '#38BDF8' : '#EF4444'}
                    emissive={jamActive ? '#38BDF8' : '#EF4444'}
                    emissiveIntensity={jamActive ? 0.6 : 2.8}
                  />
                </mesh>
              </group>
            ))}
            {/* 4 multi-tier horizontal laser beams + volumetric curtain glow */}
            {[0.34, 0.76, 1.18, 1.60].map((ly) => (
              <mesh key={ly} position={[midX, ly, 0]}>
                <boxGeometry args={[span, 0.032, 0.032]} />
                <meshBasicMaterial
                  color={jamActive ? '#38BDF8' : '#FCA5A5'}
                  transparent
                  opacity={jamActive ? 0.14 : 0.94}
                />
              </mesh>
            ))}
            <mesh position={[midX, 0.96, 0]}>
              <planeGeometry args={[span, 1.44]} />
              <meshBasicMaterial
                color={jamActive ? '#38BDF8' : '#EF4444'}
                transparent
                opacity={jamActive ? 0.03 : 0.11}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        )
      })}

      {/* Central VIP Overhead Rotating Dual-Blade Scanner Rotor */}
      <group position={[ROTOR_CENTER.x, 0, ROTOR_CENTER.z]}>
        {/* Ceiling scanner turbine housing */}
        <mesh position={[0, 4.25, 0]}>
          <cylinderGeometry args={[0.38, 0.24, 0.45, 16]} />
          <meshStandardMaterial color="#1E2028" metalness={0.8} roughness={0.25} />
        </mesh>
        <group ref={rotorRef}>
          {[0, Math.PI].map((ang, idx) => (
            <group key={idx} rotation={[0, ang, 0]}>
              <mesh position={[ROTOR_CENTER.length * 0.5, 0.85, 0]}>
                <boxGeometry args={[ROTOR_CENTER.length, 0.036, 0.036]} />
                <meshBasicMaterial
                  color={jamActive ? '#38BDF8' : '#F87171'}
                  transparent
                  opacity={jamActive ? 0.15 : 0.95}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROTOR_CENTER.length * 0.5, 0.025, 0]}>
                <planeGeometry args={[ROTOR_CENTER.length, 0.18]} />
                <meshBasicMaterial
                  color={jamActive ? '#38BDF8' : '#EF4444'}
                  transparent
                  opacity={jamActive ? 0.06 : 0.42}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* First-Person Tactical Stealth Forearms synced cleanly to camera */}
      <group ref={fpHandsRef}>
        <group ref={leftHandRef} position={[-0.20, -0.17, -0.38]} rotation={[0.16, 0.16, -0.12]}>
          <mesh>
            <boxGeometry args={[0.068, 0.064, 0.28]} />
            <meshStandardMaterial color="#252834" roughness={0.48} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.036, -0.05]}>
            <boxGeometry args={[0.072, 0.016, 0.055]} />
            <meshStandardMaterial color="#D8C7B4" emissive="#D8C7B4" emissiveIntensity={0.65} />
          </mesh>
        </group>
        <group ref={rightHandRef} position={[0.20, -0.17, -0.38]} rotation={[0.16, -0.16, 0.12]}>
          <mesh>
            <boxGeometry args={[0.068, 0.064, 0.28]} />
            <meshStandardMaterial color="#252834" roughness={0.48} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.036, -0.05]}>
            <boxGeometry args={[0.072, 0.014, 0.04]} />
            <meshStandardMaterial color="#8E94A0" metalness={0.75} roughness={0.3} />
          </mesh>
        </group>
      </group>
    </>
  )
}

export default function HeistArenaScene(
  props: HeistArenaSceneProps & {
    stolenSetRef: MutableRefObject<Set<string>>
    collectedIds: string[]
    targetId: string | null
    jamRemaining: number
    jamCooldown: number
  },
) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 1.62, 9.6], fov: 62, near: 0.08, far: 75 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onPointerDown={(e) => {
        if (!props.playing) return
        // Engage optional Pointer Lock smoothly on direct canvas click; fallback drag still works
        const target = e.target as HTMLCanvasElement | null
        if (target && target.requestPointerLock && document.pointerLockElement !== target) {
          try {
            target.requestPointerLock()
          } catch {
            // Pointer lock blocked in headless/sandbox environments — drag-look fallback active
          }
        }
      }}
    >
      <ArenaWorld {...props} />
    </Canvas>
  )
}
