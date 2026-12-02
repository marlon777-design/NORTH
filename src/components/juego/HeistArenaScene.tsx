import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  Center,
  Environment,
  Lightformer,
  MeshReflectorMaterial,
  Sparkles,
  useGLTF,
} from '@react-three/drei'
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

// 16 curated distinct NORTH garments arranged across Chrome Arches, Cylindrical Glass Vitrines & VIP Rotundas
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

// Fluted cylindrical obsidian columns (provide real cover against guards & scanners)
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

interface GuardPatrolRoute {
  waypoints: [number, number][]
  speed: number
  visionRange: number
  cosHalfAngle: number
}

// 2 articulated Security Guards patrolling outer & inner vault circuits
const GUARD_ROUTES: GuardPatrolRoute[] = [
  {
    waypoints: [
      [-3.5, 2.8],
      [-3.5, -8.5],
      [3.5, -8.5],
      [3.5, 2.8],
    ],
    speed: 2.35,
    visionRange: 4.5,
    cosHalfAngle: 0.85, // ~31° half-cone
  },
  {
    waypoints: [
      [3.5, -13.5],
      [3.5, -24.2],
      [-3.5, -24.2],
      [-3.5, -13.5],
    ],
    speed: 2.5,
    visionRange: 4.6,
    cosHalfAngle: 0.85,
  },
]

const ROTOR_CENTER = { x: 0, z: -17.2, length: 4.15, speed: 0.62 }

export type RoundEndReason = 'escaped' | 'guard' | 'scanner' | 'timeout'

export interface HeistRadarSnapshot {
  px: number
  pz: number
  yaw: number
  jamSeconds: number
  cameras: { x: number; z: number; r: number }[]
  lasers: { z: number; minX: number; maxX: number }[]
  guards: { x: number; z: number; yaw: number }[]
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
  onEndRound: (reason: RoundEndReason) => void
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

function hasCoverBetween(ax: number, az: number, bx: number, bz: number): boolean {
  for (const col of COVER_PILLARS) {
    if (segmentCircleHit(ax, az, bx, bz, col.x, col.z, 0.44)) {
      return true
    }
  }
  return false
}

function evaluateGuardRoute(route: GuardPatrolRoute, elapsed: number): {
  x: number
  z: number
  yaw: number
} {
  const pts = route.waypoints
  let totalLen = 0
  const segLens: number[] = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    segLens.push(len)
    totalLen += len
  }
  let dist = (elapsed * route.speed) % totalLen
  for (let i = 0; i < pts.length; i++) {
    if (dist <= segLens[i] || i === pts.length - 1) {
      const a = pts[i]
      const b = pts[(i + 1) % pts.length]
      const t = segLens[i] > 0.001 ? dist / segLens[i] : 0
      const x = a[0] + (b[0] - a[0]) * t
      const z = a[1] + (b[1] - a[1]) * t
      const dx = b[0] - a[0]
      const dz = b[1] - a[1]
      const yaw = Math.atan2(dx, dz)
      return { x, z, yaw }
    }
    dist -= segLens[i]
  }
  return { x: pts[0][0], z: pts[0][1], yaw: 0 }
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
        collected ? 0.08 : isTarget ? 2.6 : 1.6,
        8,
        dt,
      )
    }
    if (lightRef.current) {
      lightRef.current.intensity = THREE.MathUtils.damp(
        lightRef.current.intensity,
        collected ? 0.1 : isTarget ? 4.8 : 2.8,
        8,
        dt,
      )
    }
  })

  return (
    <group position={[slot.x, 0, slot.z]}>
      {/* Stepped Circular Architectural Marble Plinth */}
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.62, 0.68, 0.18, 28]} />
        <meshStandardMaterial color="#121319" roughness={0.36} metalness={0.58} />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.52, 0.56, 0.14, 28]} />
        <meshStandardMaterial color="#181922" roughness={0.3} metalness={0.62} />
      </mesh>

      {/* Gold-champagne inlay ring on VIP plinths */}
      {slot.style === 'plinth' && (
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.315, 0]}>
          <torusGeometry args={[0.52, 0.016, 12, 36]} />
          <meshStandardMaterial color="#D8C7B4" metalness={0.88} roughness={0.22} />
        </mesh>
      )}

      {/* Curved Tubular Chrome Arch on Boutique Rack Stations */}
      {slot.style === 'rack' && (
        <group rotation={[0, slot.rotY, 0]}>
          <mesh position={[-0.48, 1.38, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 2.22, 12]} />
            <meshStandardMaterial color="#B4BAC6" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.48, 1.38, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 2.22, 12]} />
            <meshStandardMaterial color="#B4BAC6" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 2.48, 0]}>
            <torusGeometry args={[0.48, 0.02, 12, 28, Math.PI]} />
            <meshStandardMaterial color="#B4BAC6" metalness={0.92} roughness={0.18} />
          </mesh>
        </group>
      )}

      {/* Cylindrical Museum Glass Dome on Vitrine Displays */}
      {slot.style === 'vitrine' && !collected && (
        <group position={[0, 1.32, 0]}>
          <mesh>
            <cylinderGeometry args={[0.53, 0.53, 2.02, 32, 1, true]} />
            <meshPhysicalMaterial
              color={isTarget ? '#D8C7B4' : '#DCE5F2'}
              transparent
              opacity={isTarget ? 0.16 : 0.10}
              roughness={0.06}
              metalness={0.1}
              clearcoat={1.0}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 1.02, 0]}>
            <cylinderGeometry args={[0.56, 0.56, 0.06, 32]} />
            <meshStandardMaterial color="#181A22" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.99, 0]}>
            <torusGeometry args={[0.54, 0.012, 10, 32]} />
            <meshStandardMaterial color="#8E94A0" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      )}

      {/* Signature Linear White Under-Light Bar */}
      <mesh position={[0, 0.32, 0]} rotation={[0, slot.rotY, 0]}>
        <boxGeometry args={[0.72, 0.02, 0.07]} />
        <meshStandardMaterial
          ref={barMatRef}
          color="#FFFFFF"
          emissive="#F4F7FB"
          emissiveIntensity={1.6}
        />
      </mesh>

      <pointLight
        ref={lightRef}
        position={[0, 0.92, 0.42]}
        color={isTarget ? '#FFE9CF' : '#F2F6FF'}
        intensity={2.8}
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

function SecurityGuardActor({
  guardGroupRef,
  leftLegRef,
  rightLegRef,
  leftArmRef,
  rightArmRef,
  headRef,
  jamActive,
}: {
  guardGroupRef: (el: THREE.Group | null) => void
  leftLegRef: (el: THREE.Group | null) => void
  rightLegRef: (el: THREE.Group | null) => void
  leftArmRef: (el: THREE.Group | null) => void
  rightArmRef: (el: THREE.Group | null) => void
  headRef: (el: THREE.Group | null) => void
  jamActive: boolean
}) {
  return (
    <group ref={guardGroupRef} position={[0, 0, -5]}>
      {/* Ground stealth contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.44, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.48} />
      </mesh>

      {/* Sculpted Suit / Tactical Trench Torso */}
      <group position={[0, 1.16, 0]}>
        <mesh>
          <capsuleGeometry args={[0.178, 0.36, 8, 18]} />
          <meshStandardMaterial color="#181B24" roughness={0.48} metalness={0.28} />
        </mesh>
        {/* Tailored Pelvis & Coat Skirt connecting Torso to Hip Joints */}
        <mesh position={[0, -0.29, 0]}>
          <cylinderGeometry args={[0.175, 0.195, 0.18, 20]} />
          <meshStandardMaterial color="#151820" roughness={0.5} metalness={0.25} />
        </mesh>
        {/* Neck column connecting Torso & Head */}
        <mesh position={[0, 0.29, 0]}>
          <cylinderGeometry args={[0.058, 0.072, 0.16, 16]} />
          <meshStandardMaterial color="#20222C" roughness={0.48} metalness={0.2} />
        </mesh>
        {/* Shoulder armor / lapel yoke */}
        <mesh position={[0, 0.18, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.095, 0.28, 6, 14]} />
          <meshStandardMaterial color="#1F222E" roughness={0.42} metalness={0.35} />
        </mesh>
        {/* Gold Security Radio Badge & Waist Belt */}
        <mesh position={[0.1, 0.14, 0.16]}>
          <cylinderGeometry args={[0.026, 0.026, 0.014, 16]} />
          <meshStandardMaterial color="#D8C7B4" emissive="#D8C7B4" emissiveIntensity={0.65} metalness={0.85} />
        </mesh>
        <mesh position={[0, -0.21, 0]}>
          <cylinderGeometry args={[0.188, 0.188, 0.052, 20]} />
          <meshStandardMaterial color="#27272A" metalness={0.65} roughness={0.35} />
        </mesh>

        {/* Articulated Head + Security Cap & Comms Visor */}
        <group ref={headRef} position={[0, 0.42, 0]}>
          <mesh>
            <sphereGeometry args={[0.125, 20, 20]} />
            <meshStandardMaterial color="#262834" roughness={0.45} metalness={0.2} />
          </mesh>
          {/* Peaked security cap */}
          <mesh position={[0, 0.06, -0.01]}>
            <cylinderGeometry args={[0.132, 0.138, 0.07, 20]} />
            <meshStandardMaterial color="#111218" roughness={0.4} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.035, 0.12]} rotation={[0.18, 0, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.016, 16, 1, false, -0.8, 1.6]} />
            <meshStandardMaterial color="#0A0B0E" roughness={0.25} metalness={0.6} />
          </mesh>
          {/* Visor / Optic strip (turns stunned cyan when jammed) */}
          <mesh position={[0, 0.01, 0.116]}>
            <cylinderGeometry args={[0.115, 0.115, 0.032, 16, 1, false, -0.55, 1.1]} />
            <meshStandardMaterial
              color={jamActive ? '#38BDF8' : '#F59E0B'}
              emissive={jamActive ? '#38BDF8' : '#F59E0B'}
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>

        {/* Left Sculpted Arm */}
        <group ref={leftArmRef} position={[-0.24, 0.18, 0]}>
          <mesh position={[0, -0.21, 0]}>
            <capsuleGeometry args={[0.054, 0.34, 6, 12]} />
            <meshStandardMaterial color="#181B24" roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.42, 0]}>
            <sphereGeometry args={[0.052, 12, 12]} />
            <meshStandardMaterial color="#111216" roughness={0.4} />
          </mesh>
        </group>

        {/* Right Sculpted Arm + Gloved Grip + Brushed Chrome Flashlight */}
        <group ref={rightArmRef} position={[0.24, 0.18, 0]}>
          <mesh position={[0, -0.16, 0.09]} rotation={[0.96, 0, 0]}>
            <capsuleGeometry args={[0.054, 0.34, 6, 12]} />
            <meshStandardMaterial color="#181B24" roughness={0.5} />
          </mesh>
          {/* Gloved hand gripping flashlight handle */}
          <mesh position={[0, -0.29, 0.27]}>
            <sphereGeometry args={[0.052, 12, 12]} />
            <meshStandardMaterial color="#111216" roughness={0.38} />
          </mesh>
          {/* Tactical Flashlight */}
          <group position={[0, -0.30, 0.33]} rotation={[Math.PI / 2 - 0.14, 0, 0]}>
            <mesh>
              <cylinderGeometry args={[0.03, 0.025, 0.22, 14]} />
              <meshStandardMaterial color="#9CA3AF" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.034, 0.03, 0.03, 14]} />
              <meshStandardMaterial
                color={jamActive ? '#38BDF8' : '#FEF3C7'}
                emissive={jamActive ? '#38BDF8' : '#FDE68A'}
                emissiveIntensity={jamActive ? 0.5 : 2.8}
              />
            </mesh>
            {/* Sweeping Volumetric Flashlight Cone */}
            {!jamActive && (
              <>
                <mesh position={[0, 2.2, 0]}>
                  <coneGeometry args={[1.45, 4.3, 28, 1, true]} />
                  <meshBasicMaterial
                    color="#FEF3C7"
                    transparent
                    opacity={0.12}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                  />
                </mesh>
                <pointLight
                  position={[0, 1.8, 0]}
                  color="#FDE68A"
                  intensity={5.2}
                  distance={6.2}
                  decay={1.8}
                />
              </>
            )}
          </group>
        </group>
      </group>

      {/* Left & Right Tapered Legs with Hip Socket Spheres + Boots */}
      <group ref={leftLegRef} position={[-0.095, 0.86, 0]}>
        <mesh>
          <sphereGeometry args={[0.074, 12, 12]} />
          <meshStandardMaterial color="#14161E" roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.36, 0]}>
          <capsuleGeometry args={[0.072, 0.56, 6, 14]} />
          <meshStandardMaterial color="#111218" roughness={0.58} />
        </mesh>
        <mesh position={[0, -0.78, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.064, 0.12, 6, 12]} />
          <meshStandardMaterial color="#090A0D" roughness={0.35} metalness={0.3} />
        </mesh>
      </group>
      <group ref={rightLegRef} position={[0.095, 0.86, 0]}>
        <mesh>
          <sphereGeometry args={[0.074, 12, 12]} />
          <meshStandardMaterial color="#14161E" roughness={0.55} />
        </mesh>
        <mesh position={[0, -0.36, 0]}>
          <capsuleGeometry args={[0.072, 0.56, 6, 14]} />
          <meshStandardMaterial color="#111218" roughness={0.58} />
        </mesh>
        <mesh position={[0, -0.78, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.064, 0.12, 6, 12]} />
          <meshStandardMaterial color="#090A0D" roughness={0.35} metalness={0.3} />
        </mesh>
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
      {/* Sleek Smoked-Dome Security Camera Mount */}
      <group position={[sweep.mountX, 3.85, sweep.mountZ]}>
        <mesh position={[sweep.mountX < 0 ? 0.2 : -0.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 0.44, 14]} />
          <meshStandardMaterial color="#71717A" metalness={0.88} roughness={0.22} />
        </mesh>
        <group ref={headRef}>
          <mesh>
            <sphereGeometry args={[0.16, 18, 18]} />
            <meshPhysicalMaterial color="#111218" metalness={0.65} roughness={0.2} clearcoat={0.9} />
          </mesh>
          <mesh position={[0, -0.02, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.075, 0.12, 16]} />
            <meshStandardMaterial color="#27272A" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.02, 0.2]}>
            <sphereGeometry args={[0.038, 12, 12]} />
            <meshStandardMaterial
              color={jamActive ? '#38BDF8' : '#EF4444'}
              emissive={jamActive ? '#38BDF8' : '#EF4444'}
              emissiveIntensity={2.8}
            />
          </mesh>
        </group>
      </group>

      {/* Moving Volumetric Floor Scan Cone & Concentric Reticle Rings */}
      <group ref={coneRef} position={[sweep.baseX, 0, sweep.baseZ]}>
        <mesh position={[0, 1.95, 0]}>
          <coneGeometry args={[sweep.radius, 3.9, 32, 1, true]} />
          <meshBasicMaterial
            color={jamActive ? '#38BDF8' : '#EF4444'}
            transparent
            opacity={jamActive ? 0.04 : 0.14}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
          <ringGeometry args={[sweep.radius - 0.10, sweep.radius, 36]} />
          <meshBasicMaterial
            color={jamActive ? '#38BDF8' : '#F87171'}
            transparent
            opacity={jamActive ? 0.25 : 0.8}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
          <ringGeometry args={[sweep.radius * 0.52, sweep.radius * 0.56, 32]} />
          <meshBasicMaterial
            color={jamActive ? '#38BDF8' : '#FCA5A5'}
            transparent
            opacity={jamActive ? 0.15 : 0.45}
            side={THREE.DoubleSide}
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
  const fog = useMemo(() => new THREE.FogExp2('#08080A', 0.019), [])

  // First-person smooth cylindrical gloved arms + circular smartwatch
  const fpHandsRef = useRef<THREE.Group | null>(null)
  const leftHandRef = useRef<THREE.Group | null>(null)
  const rightHandRef = useRef<THREE.Group | null>(null)

  const laserRefs = useRef<(THREE.Group | null)[]>([])
  const camConeRefs = useRef<(THREE.Group | null)[]>([])
  const camHeadRefs = useRef<(THREE.Group | null)[]>([])
  const rotorRef = useRef<THREE.Group | null>(null)

  const guardGroupRefs = useRef<(THREE.Group | null)[]>([])
  const guardLeftLegRefs = useRef<(THREE.Group | null)[]>([])
  const guardRightLegRefs = useRef<(THREE.Group | null)[]>([])
  const guardLeftArmRefs = useRef<(THREE.Group | null)[]>([])
  const guardRightArmRefs = useRef<(THREE.Group | null)[]>([])
  const guardHeadRefs = useRef<(THREE.Group | null)[]>([])

  const simRef = useRef({
    x: 0,
    z: 9.6,
    yaw: 0,
    pitch: -0.04,
    elapsed: 0,
    patrolClock: 0,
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

  useEffect(() => {
    simRef.current = {
      x: 0,
      z: 9.6,
      yaw: 0,
      pitch: -0.04,
      elapsed: 0,
      patrolClock: 0,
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

    // Guards pause confused when Jammer is active
    if (sim.jamTimer <= 0) {
      sim.patrolClock += dt
    }

    // 1. First-Person Look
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

    // 2. First-Person Movement relative to yaw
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

    // Smooth circular collisions against stepped displays & fluted cylindrical columns
    for (const slot of HEIST_SLOTS) {
      const minDist = 0.65 + PLAYER_RADIUS
      const dx = nextX - slot.x
      const dz = nextZ - slot.z
      const dist = Math.hypot(dx, dz)
      if (dist < minDist) {
        const push = minDist - dist
        const nx = dist > 0.001 ? dx / dist : 0
        const nz = dist > 0.001 ? dz / dist : 1
        nextX += nx * push
        nextZ += nz * push
      }
    }
    for (const col of COVER_PILLARS) {
      const minDist = 0.44 + PLAYER_RADIUS
      const dx = nextX - col.x
      const dz = nextZ - col.z
      const dist = Math.hypot(dx, dz)
      if (dist < minDist) {
        const push = minDist - dist
        const nx = dist > 0.001 ? dx / dist : 0
        const nz = dist > 0.001 ? dz / dist : 1
        nextX += nx * push
        nextZ += nz * push
      }
    }

    sim.x = THREE.MathUtils.clamp(nextX, -ARENA_X_LIMIT, ARENA_X_LIMIT)
    sim.z = THREE.MathUtils.clamp(nextZ, ARENA_Z_MIN, ARENA_Z_MAX)
    if (mag > 0.08) {
      sim.stridePhase += dt * (inp.sprint ? 14 : 9.5)
    }

    const bobY = mag > 0.08 ? Math.sin(sim.stridePhase * 2) * 0.032 : Math.sin(sim.elapsed * 2.0) * 0.008
    const bobX = mag > 0.08 ? Math.cos(sim.stridePhase) * 0.022 : 0
    camera.position.set(sim.x + rgtX * bobX, 1.62 + bobY, sim.z + rgtZ * bobX)
    camera.rotation.set(sim.pitch, sim.yaw, 0)

    if (fpHandsRef.current) {
      fpHandsRef.current.position.copy(camera.position)
      fpHandsRef.current.rotation.copy(camera.rotation)
      const reach = sim.actionTime > 0 ? Math.min(1, sim.actionTime / 0.35) : 0
      const handBob = Math.sin(sim.stridePhase * 2) * 0.012
      if (leftHandRef.current) {
        leftHandRef.current.position.z = -0.37 - reach * 0.2
        leftHandRef.current.position.y = -0.175 + handBob + reach * 0.075
      }
      if (rightHandRef.current) {
        rightHandRef.current.position.z = -0.37 - reach * 0.22
        rightHandRef.current.position.y = -0.175 - handBob + reach * 0.085
      }
    }

    // 3. Proximity Detection (Garment or Security Jammer Console)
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

    // 4. Security Guards Patrol & Volumetric Flashlight Detection
    const sensorsLive = sim.elapsed > 1.0 && sim.jamTimer <= 0
    const guardStates: { x: number; z: number; yaw: number }[] = []

    for (let i = 0; i < GUARD_ROUTES.length; i++) {
      const route = GUARD_ROUTES[i]
      const g = evaluateGuardRoute(route, sim.patrolClock)
      guardStates.push(g)

      const grp = guardGroupRefs.current[i]
      if (grp) {
        grp.position.set(g.x, 0, g.z)
        grp.rotation.y = g.yaw
      }
      const gStride = sim.jamTimer > 0 ? 0 : Math.sin(sim.patrolClock * 7.2 + i * 2) * 0.55
      if (guardLeftLegRefs.current[i]) guardLeftLegRefs.current[i]!.rotation.x = gStride
      if (guardRightLegRefs.current[i]) guardRightLegRefs.current[i]!.rotation.x = -gStride
      if (guardLeftArmRefs.current[i]) guardLeftArmRefs.current[i]!.rotation.x = -gStride * 0.7
      if (guardRightArmRefs.current[i]) {
        guardRightArmRefs.current[i]!.rotation.y = Math.sin(sim.elapsed * 1.8 + i) * 0.14
      }
      if (guardHeadRefs.current[i]) {
        guardHeadRefs.current[i]!.rotation.y =
          sim.jamTimer > 0
            ? Math.sin(sim.elapsed * 6.5) * 0.55
            : Math.sin(sim.elapsed * 1.4 + i) * 0.22
      }

      if (sensorsLive) {
        const dx = sim.x - g.x
        const dz = sim.z - g.z
        const dist = Math.hypot(dx, dz)
        const dirX = Math.sin(g.yaw)
        const dirZ = Math.cos(g.yaw)
        const dot = dist > 0.01 ? (dx * dirX + dz * dirZ) / dist : 1
        // Proximity body bump or Flashlight vision cone (blocked cleanly by fluted columns!)
        if (
          dist < 0.72 ||
          (dist < route.visionRange && dot > route.cosHalfAngle && !hasCoverBetween(g.x, g.z, sim.x, sim.z))
        ) {
          sim.ended = true
          onEndRound('guard')
          return
        }
      }
    }

    // 5. Cameras, Laser Gates & Central Rotor Sweeper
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
        onEndRound('scanner')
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
        onEndRound('scanner')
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
          onEndRound('scanner')
          return
        }
      }
    }

    radarRef.current = {
      px: sim.x,
      pz: sim.z,
      yaw: sim.yaw,
      jamSeconds: sim.jamTimer,
      cameras: camPositions,
      lasers: laserPositions,
      guards: guardStates,
      rotorAngle: rotorAng,
    }

    // 6. SALIDA Exit Escape Check
    if (stolenSetRef.current.size > 0 && sim.z <= -26.8 && Math.abs(sim.x) <= 2.1) {
      sim.ended = true
      onEndRound('escaped')
    }
  })

  return (
    <>
      {/* Procedural Architectural Studio Lightformers (zero network HDR fetches, real PBR highlights!) */}
      <Environment resolution={128} frames={1} environmentIntensity={0.78}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#F8FAFC"
          position={[0, 8, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[14, 34, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.5}
          color="#D8C7B4"
          position={[0, 4, -14]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={8}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#9DB4D8"
          position={[-10, 3, -8]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[32, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#D8C7B4"
          position={[10, 3, -8]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[32, 4, 1]}
        />
      </Environment>

      <ambientLight intensity={0.34} color="#E6ECF5" />
      <directionalLight position={[5, 11, 8]} intensity={0.48} color="#FFFFFF" />
      <directionalLight position={[-6, 8, -12]} intensity={0.32} color="#9BB2D6" />

      {/* Subtle volumetric floating boutique dust sparkles */}
      <Sparkles
        count={75}
        scale={[15, 4.0, 38]}
        position={[0, 2.2, -8]}
        size={1.2}
        speed={0.14}
        opacity={0.35}
        color="#E2E8F0"
      />

      {/* Reflective Noir Stone Showroom Floor + Recessed Champagne Guide Strips */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -8.5]}>
        <planeGeometry args={[20, 44]} />
        <MeshReflectorMaterial
          blur={[280, 90]}
          resolution={512}
          mixBlur={1}
          mixStrength={14}
          roughness={0.36}
          depthScale={0.4}
          color="#0C0D12"
          metalness={0.58}
          mirror={0.36}
        />
      </mesh>
      {[-2.25, 2.25].map((rx) => (
        <mesh key={`runner-${rx}`} rotation={[-Math.PI / 2, 0, 0]} position={[rx, 0.008, -8.5]}>
          <planeGeometry args={[0.04, 38]} />
          <meshBasicMaterial color="#D8C7B4" transparent opacity={0.28} />
        </mesh>
      ))}

      {/* Architectural Vault Ceiling & Suspended Halo Rings */}
      <mesh position={[0, 4.65, -8.5]}>
        <boxGeometry args={[18.2, 0.25, 42]} />
        <meshStandardMaterial color="#090A0E" roughness={0.65} />
      </mesh>
      {[-17.2, -6.2, 4.2].map((rz) => (
        <mesh key={`halo-${rz}`} rotation={[Math.PI / 2, 0, 0]} position={[0, 4.46, rz]}>
          <torusGeometry args={[2.1, 0.025, 10, 48]} />
          <meshStandardMaterial color="#FFFFFF" emissive="#E2E8F0" emissiveIntensity={1.2} />
        </mesh>
      ))}

      {/* Fluted Cylindrical Obsidian Cover Columns with Champagne Rings */}
      {COVER_PILLARS.map((col, idx) => (
        <group key={`pillar-${idx}`} position={[col.x, 0, col.z]}>
          <mesh position={[0, 2.3, 0]}>
            <cylinderGeometry args={[0.37, 0.41, 4.6, 28]} />
            <meshStandardMaterial color="#13141B" roughness={0.34} metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.48, 0.52, 0.28, 28]} />
            <meshStandardMaterial color="#20222D" metalness={0.75} roughness={0.26} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.45, 0]}>
            <torusGeometry args={[0.40, 0.015, 10, 32]} />
            <meshStandardMaterial color="#D8C7B4" emissive="#D8C7B4" emissiveIntensity={0.45} metalness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Perimeter Boutique Walls */}
      <mesh position={[-8.6, 2.3, -8.5]}>
        <boxGeometry args={[0.6, 4.7, 42]} />
        <meshStandardMaterial color="#101118" roughness={0.55} metalness={0.4} />
      </mesh>
      <mesh position={[8.6, 2.3, -8.5]}>
        <boxGeometry args={[0.6, 4.7, 42]} />
        <meshStandardMaterial color="#101118" roughness={0.55} metalness={0.4} />
      </mesh>
      <mesh position={[0, 2.3, 12.2]}>
        <boxGeometry args={[17.8, 4.7, 0.6]} />
        <meshStandardMaterial color="#0F1016" roughness={0.6} metalness={0.35} />
      </mesh>
      <mesh position={[-5.4, 2.3, -29.0]}>
        <boxGeometry args={[6.8, 4.7, 0.6]} />
        <meshStandardMaterial color="#0F1016" roughness={0.6} metalness={0.35} />
      </mesh>
      <mesh position={[5.4, 2.3, -29.0]}>
        <boxGeometry args={[6.8, 4.7, 0.6]} />
        <meshStandardMaterial color="#0F1016" roughness={0.6} metalness={0.35} />
      </mesh>

      {/* Curved Sculpted Security Jammer Console */}
      <group position={[JAMMER_POS.x, 0, JAMMER_POS.z]}>
        <mesh position={[0, 0.56, 0]}>
          <cylinderGeometry args={[0.26, 0.36, 1.12, 24]} />
          <meshStandardMaterial color="#151720" metalness={0.72} roughness={0.28} />
        </mesh>
        <mesh position={[0.14, 1.16, 0]} rotation={[0, 0, -0.45]}>
          <cylinderGeometry args={[0.28, 0.28, 0.04, 24]} />
          <meshStandardMaterial
            color={jamActive ? '#38BDF8' : jamCooldown > 0 ? '#52525B' : '#22D3EE'}
            emissive={jamActive ? '#38BDF8' : jamCooldown > 0 ? '#27272A' : '#06B6D4'}
            emissiveIntensity={jamActive ? 2.6 : jamCooldown > 0 ? 0.25 : 1.8}
          />
        </mesh>
        <pointLight
          position={[0.5, 1.4, 0]}
          color="#22D3EE"
          intensity={jamCooldown <= 0 ? 2.6 : 0.4}
          distance={4.5}
        />
      </group>

      {/* Illuminated SALIDA Exit Portal (z = -28.6) */}
      <group position={[0, 0, -28.6]}>
        <mesh position={[-2.0, 2.0, 0]}>
          <cylinderGeometry args={[0.24, 0.26, 4.0, 20]} />
          <meshStandardMaterial color="#16171F" roughness={0.38} metalness={0.62} />
        </mesh>
        <mesh position={[2.0, 2.0, 0]}>
          <cylinderGeometry args={[0.24, 0.26, 4.0, 20]} />
          <meshStandardMaterial color="#16171F" roughness={0.38} metalness={0.62} />
        </mesh>
        <mesh position={[0, 4.12, 0]}>
          <boxGeometry args={[4.4, 0.44, 0.52]} />
          <meshStandardMaterial color="#16171F" roughness={0.38} metalness={0.62} />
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

      {/* 16 Sculpted Boutique Garment Displays */}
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

      {/* 2 Articulated Patrolling Security Guards with Volumetric Flashlights */}
      {GUARD_ROUTES.map((_, i) => (
        <SecurityGuardActor
          key={`guard-${i}`}
          jamActive={jamActive}
          guardGroupRef={(el) => {
            guardGroupRefs.current[i] = el
          }}
          leftLegRef={(el) => {
            guardLeftLegRefs.current[i] = el
          }}
          rightLegRef={(el) => {
            guardRightLegRefs.current[i] = el
          }}
          leftArmRef={(el) => {
            guardLeftArmRefs.current[i] = el
          }}
          rightArmRef={(el) => {
            guardRightArmRefs.current[i] = el
          }}
          headRef={(el) => {
            guardHeadRefs.current[i] = el
          }}
        />
      ))}

      {/* 3 Articulated Dome Security Cameras */}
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

      {/* 3 Curved Pylon Multi-Beam Laser Scanner Gates */}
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
            {[lg.minX, lg.maxX].map((px, pIdx) => (
              <group key={pIdx} position={[px, 0, 0]}>
                <mesh position={[0, 0.9, 0]}>
                  <cylinderGeometry args={[0.065, 0.09, 1.8, 18]} />
                  <meshStandardMaterial color="#1F2028" metalness={0.82} roughness={0.22} />
                </mesh>
                <mesh position={[0, 1.84, 0]}>
                  <sphereGeometry args={[0.075, 16, 16]} />
                  <meshStandardMaterial
                    color={jamActive ? '#38BDF8' : '#EF4444'}
                    emissive={jamActive ? '#38BDF8' : '#EF4444'}
                    emissiveIntensity={jamActive ? 0.6 : 3.0}
                  />
                </mesh>
              </group>
            ))}
            {[0.34, 0.76, 1.18, 1.60].map((ly) => (
              <mesh key={ly} position={[midX, ly, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.014, 0.014, span, 8]} />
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
        <mesh position={[0, 4.25, 0]}>
          <cylinderGeometry args={[0.38, 0.24, 0.45, 24]} />
          <meshStandardMaterial color="#1E2028" metalness={0.85} roughness={0.22} />
        </mesh>
        <group ref={rotorRef}>
          {[0, Math.PI].map((ang, idx) => (
            <group key={idx} rotation={[0, ang, 0]}>
              <mesh position={[ROTOR_CENTER.length * 0.5, 0.85, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.016, 0.016, ROTOR_CENTER.length, 8]} />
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

      {/* Sculpted First-Person Tailored Sleeves, Gloved Hands & Luxury Smartwatch */}
      <group ref={fpHandsRef}>
        <group ref={leftHandRef} position={[-0.22, -0.20, -0.34]} rotation={[0.16, 0.20, -0.10]}>
          {/* Tailored tapered sleeve forearm */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.027, 0.039, 0.25, 16]} />
            <meshStandardMaterial color="#191C26" roughness={0.55} metalness={0.22} />
          </mesh>
          {/* Wrist cuff seam & Smartwatch seated cleanly above the sleeve */}
          <mesh position={[0, 0, -0.065]}>
            <torusGeometry args={[0.030, 0.0045, 10, 22]} />
            <meshStandardMaterial color="#111216" roughness={0.4} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.033, -0.065]}>
            <cylinderGeometry args={[0.021, 0.021, 0.010, 22]} />
            <meshStandardMaterial color="#0B0C10" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0395, -0.065]}>
            <circleGeometry args={[0.017, 24]} />
            <meshBasicMaterial color="#080A0F" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0405, -0.065]}>
            <ringGeometry args={[0.011, 0.016, 24]} />
            <meshBasicMaterial color={jamActive ? '#38BDF8' : '#D8C7B4'} />
          </mesh>
          {/* Sculpted leather gloved palm + thumb */}
          <mesh position={[0, -0.002, -0.148]} scale={[1.0, 0.68, 1.32]}>
            <sphereGeometry args={[0.031, 14, 14]} />
            <meshStandardMaterial color="#111216" roughness={0.36} metalness={0.28} />
          </mesh>
          <mesh position={[0.022, 0.008, -0.138]} rotation={[0, -0.35, -0.3]}>
            <capsuleGeometry args={[0.010, 0.026, 6, 10]} />
            <meshStandardMaterial color="#111216" roughness={0.36} metalness={0.28} />
          </mesh>
        </group>

        <group ref={rightHandRef} position={[0.22, -0.20, -0.34]} rotation={[0.16, -0.20, 0.10]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.027, 0.039, 0.25, 16]} />
            <meshStandardMaterial color="#191C26" roughness={0.55} metalness={0.22} />
          </mesh>
          <mesh position={[0, -0.002, -0.148]} scale={[1.0, 0.68, 1.32]}>
            <sphereGeometry args={[0.031, 14, 14]} />
            <meshStandardMaterial color="#111216" roughness={0.36} metalness={0.28} />
          </mesh>
          <mesh position={[-0.022, 0.008, -0.138]} rotation={[0, 0.35, 0.3]}>
            <capsuleGeometry args={[0.010, 0.026, 6, 10]} />
            <meshStandardMaterial color="#111216" roughness={0.36} metalness={0.28} />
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
        const target = e.target as HTMLCanvasElement | null
        if (target && target.requestPointerLock && document.pointerLockElement !== target) {
          try {
            target.requestPointerLock()
          } catch {
            // Pointer lock fallback drag active
          }
        }
      }}
    >
      <ArenaWorld {...props} />
    </Canvas>
  )
}
