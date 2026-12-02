import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Center, ContactShadows, Environment, Sparkles, useGLTF } from '@react-three/drei'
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

// Preload hero NORTH logo immediately; defer 30 garment GLBs cleanly after first paint
useGLTF.preload('/models/north-logo.glb', false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))

export const DOOR_PASS_THRESHOLD = 0.18

const NOOP_RAYCAST = () => null

let sharedLinearGlowTex: THREE.CanvasTexture | null = null
function getLinearGlowTexture(): THREE.CanvasTexture | null {
  if (sharedLinearGlowTex || typeof document === 'undefined') return sharedLinearGlowTex
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  // Elongated anisotropic elliptical bounce gradient fading smoothly along floor around linear LED bar
  ctx.save()
  ctx.translate(128, 64)
  ctx.scale(1.9, 0.88)
  const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 62)
  grad.addColorStop(0.0, 'rgba(248, 250, 255, 0.92)')
  grad.addColorStop(0.28, 'rgba(240, 246, 255, 0.42)')
  grad.addColorStop(0.62, 'rgba(225, 236, 250, 0.11)')
  grad.addColorStop(1.0, 'rgba(210, 224, 245, 0.0)')
  ctx.fillStyle = grad
  ctx.fillRect(-140, -90, 280, 180)
  ctx.restore()
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  sharedLinearGlowTex = tex
  return tex
}

interface ShowroomZSceneProps {
  progressRef: MutableRefObject<number>
  portalTick?: number
  overscrollTick?: number
  activeProductId: string | null
  trioCenterIndex: number
  isMobile: boolean
  canInteract: boolean
  onHoverProduct: (product: GarmentProduct | null) => void
  onSelectProduct: (product: GarmentProduct) => void
  onEnterJuego: () => void
  onEnterCatalogo: () => void
  onLogoReady?: () => void
}

function createNeonSignTexture(label: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  // Pure floating glowing letters (transparent background, zero box/frame)
  const fontSize = label.length > 6 ? 102 : 124
  ctx.save()
  ctx.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = 'rgba(232, 242, 255, 0.96)'
  ctx.shadowBlur = 30
  ctx.fillStyle = '#F6FAFF'
  ctx.fillText(label.split('').join(' '), canvas.width / 2, canvas.height / 2 + 12, 920)
  ctx.shadowBlur = 10
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(label.split('').join(' '), canvas.width / 2, canvas.height / 2 + 12, 920)
  ctx.restore()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function EndPathwayDoor({
  label,
  position,
  scale = 0.86,
  smoothProgressRef,
  disabledRef,
  onActivate,
}: {
  label: string
  position: [number, number, number]
  scale?: number
  smoothProgressRef: MutableRefObject<number>
  disabledRef: MutableRefObject<boolean>
  onActivate: () => void
}) {
  const leftLeafRef = useRef<THREE.Group>(null)
  const rightLeafRef = useRef<THREE.Group>(null)
  const signGroupRef = useRef<THREE.Group>(null)
  const signMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const signLightRef = useRef<THREE.PointLight>(null)
  const hoveredRef = useRef(false)
  const triggeredRef = useRef(false)

  const signTex = useMemo(() => createNeonSignTexture(label), [label])
  useEffect(() => {
    return () => {
      signTex?.dispose()
    }
  }, [signTex])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.033)
    if (smoothProgressRef.current < 0.74 && !disabledRef.current) {
      triggeredRef.current = false
    }
    const active =
      (hoveredRef.current || triggeredRef.current) &&
      (smoothProgressRef.current >= 0.78 || disabledRef.current)
    const targetOpen = triggeredRef.current ? 1.62 : active ? 0.28 : 0
    if (leftLeafRef.current) {
      leftLeafRef.current.rotation.y = THREE.MathUtils.damp(leftLeafRef.current.rotation.y, -targetOpen, 9, dt)
    }
    if (rightLeafRef.current) {
      rightLeafRef.current.rotation.y = THREE.MathUtils.damp(rightLeafRef.current.rotation.y, targetOpen, 9, dt)
    }
    if (signGroupRef.current) {
      signGroupRef.current.position.y =
        3.85 + 0.90 + Math.sin(state.clock.elapsedTime * 1.45 + position[0]) * 0.04
    }
    if (signMatRef.current) {
      signMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        signMatRef.current.emissiveIntensity,
        triggeredRef.current ? 3.4 : active ? 2.8 : 1.9,
        7,
        dt,
      )
    }
    if (signLightRef.current) {
      signLightRef.current.intensity = THREE.MathUtils.damp(
        signLightRef.current.intensity,
        triggeredRef.current ? 6.5 : active ? 5.6 : 3.2,
        7,
        dt,
      )
    }
  })

  const doorHeight = 3.85
  const leafWidth = 1.18

  return (
    <group
      position={position}
      scale={[scale, scale, scale]}
      onPointerOver={(e) => {
        if (disabledRef.current || smoothProgressRef.current < 0.78) return
        e.stopPropagation()
        hoveredRef.current = true
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={(e) => {
        e.stopPropagation()
        hoveredRef.current = false
        document.body.style.cursor = 'auto'
      }}
      onClick={(e) => {
        if (disabledRef.current || smoothProgressRef.current < 0.78) return
        e.stopPropagation()
        hoveredRef.current = false
        triggeredRef.current = true
        document.body.style.cursor = 'auto'
        onActivate()
      }}
    >
      {/* Obsidian architectural door jambs & lintel matching entrance */}
      <mesh position={[-(leafWidth + 0.22), doorHeight / 2, 0]}>
        <boxGeometry args={[0.42, doorHeight + 0.35, 0.68]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[leafWidth + 0.22, doorHeight / 2, 0]}>
        <boxGeometry args={[0.42, doorHeight + 0.35, 0.68]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[0, doorHeight + 0.2, 0]}>
        <boxGeometry args={[leafWidth * 2 + 0.86, 0.44, 0.68]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>

      {/* Brushed silver vertical side reveals */}
      <mesh position={[-(leafWidth + 0.01), doorHeight / 2, 0.35]}>
        <boxGeometry args={[0.028, doorHeight, 0.035]} />
        <meshStandardMaterial color="#8E929B" roughness={0.25} metalness={0.9} />
      </mesh>
      <mesh position={[leafWidth + 0.01, doorHeight / 2, 0.35]}>
        <boxGeometry args={[0.028, doorHeight, 0.035]} />
        <meshStandardMaterial color="#8E929B" roughness={0.25} metalness={0.9} />
      </mesh>

      {/* Floor linear light threshold */}
      <mesh position={[0, 0.012, 0.42]}>
        <boxGeometry args={[leafWidth * 2, 0.014, 0.06]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#F0F5FF" emissiveIntensity={1.4} />
      </mesh>

      {/* Left Door Leaf */}
      <group ref={leftLeafRef} position={[-leafWidth, 0, 0]}>
        <mesh position={[leafWidth / 2, doorHeight / 2, 0]}>
          <boxGeometry args={[leafWidth - 0.015, doorHeight, 0.14]} />
          <meshPhysicalMaterial color="#111216" roughness={0.42} metalness={0.68} clearcoat={0.25} />
        </mesh>
        <mesh position={[leafWidth / 2, doorHeight / 2, 0.08]}>
          <boxGeometry args={[leafWidth * 0.74, doorHeight * 0.82, 0.03]} />
          <meshStandardMaterial color="#18191E" roughness={0.48} metalness={0.58} />
        </mesh>
        <mesh position={[leafWidth - 0.14, 1.48, 0.13]}>
          <boxGeometry args={[0.032, 1.05, 0.05]} />
          <meshStandardMaterial color="#A8ACB5" roughness={0.22} metalness={0.92} />
        </mesh>
      </group>

      {/* Right Door Leaf */}
      <group ref={rightLeafRef} position={[leafWidth, 0, 0]}>
        <mesh position={[-leafWidth / 2, doorHeight / 2, 0]}>
          <boxGeometry args={[leafWidth - 0.015, doorHeight, 0.14]} />
          <meshPhysicalMaterial color="#111216" roughness={0.42} metalness={0.68} clearcoat={0.25} />
        </mesh>
        <mesh position={[-leafWidth / 2, doorHeight / 2, 0.08]}>
          <boxGeometry args={[leafWidth * 0.74, doorHeight * 0.82, 0.03]} />
          <meshStandardMaterial color="#18191E" roughness={0.48} metalness={0.58} />
        </mesh>
        <mesh position={[-leafWidth + 0.14, 1.48, 0.13]}>
          <boxGeometry args={[0.032, 1.05, 0.05]} />
          <meshStandardMaterial color="#A8ACB5" roughness={0.22} metalness={0.92} />
        </mesh>
      </group>

      {/* Floating illuminated letters directly above freestanding door frame (zero box/frame) */}
      <group ref={signGroupRef} position={[0, doorHeight + 0.90, 0.18]}>
        {signTex && (
          <mesh position={[0, 0, 0.005]}>
            <planeGeometry args={[2.58, 0.64]} />
            <meshStandardMaterial
              ref={signMatRef}
              map={signTex}
              emissive="#F4F8FF"
              emissiveMap={signTex}
              emissiveIntensity={1.9}
              transparent
              alphaTest={0.02}
              depthWrite={false}
              roughness={0.25}
            />
          </mesh>
        )}
        <pointLight
          ref={signLightRef}
          position={[0, -0.35, 1.4]}
          color="#F4F8FF"
          intensity={3.6}
          distance={5.5}
          decay={1.9}
        />
      </group>
      {/* Balanced architectural front fill so both obsidian doors share matching edge highlights */}
      <pointLight
        position={[0, 2.0, 2.2]}
        color="#E8EEF8"
        intensity={2.8}
        distance={5.2}
        decay={2.0}
      />
    </group>
  )
}

// Keep exact dark obsidian atmosphere throughout entry and interior (zero beige)
const OBSIDIAN_BG = new THREE.Color('#08080A')
const OBSIDIAN_FLOOR = new THREE.Color('#0D0D11')

// 14 distinct garments exhibited along the left & right sides of the showroom corridor
const SIDE_SLOTS: { garmentIdx: number; side: -1 | 1; z: number }[] = [
  { garmentIdx: 0, side: -1, z: -8.5 },
  { garmentIdx: 16, side: 1, z: -10.5 },  // Camisa Oxford Botones Blanco Hielo
  { garmentIdx: 20, side: -1, z: -13.0 }, // Camisilla Rib Atlético Carbón
  { garmentIdx: 18, side: 1, z: -15.2 },  // Sobrecamisa Twill Camel & Cuerno
  { garmentIdx: 24, side: -1, z: -17.8 }, // Buzo Half-Zip Cuello Alto Espresso
  { garmentIdx: 17, side: 1, z: -20.0 },  // Camisa Camp Collar Lino Carbón
  { garmentIdx: 23, side: -1, z: -22.5 }, // Chaleco Acolchado Térmico Ónix
  { garmentIdx: 19, side: 1, z: -24.8 },  // Sobrecamisa Wool-Blend Grafito
  { garmentIdx: 26, side: -1, z: -27.5 }, // Buzo Raglan Bicolor Marino & Crudo
  { garmentIdx: 28, side: 1, z: -29.8 },  // Camisa Henley Manga Larga Oliva
  { garmentIdx: 21, side: -1, z: -32.4 }, // Camisilla Boxy Pocket Arena
  { garmentIdx: 29, side: 1, z: -34.8 },  // Chaqueta Bomber Técnica Nocturna
  { garmentIdx: 25, side: -1, z: -37.5 }, // Hoodie Pullover Heavy Borgoña
  { garmentIdx: 27, side: 1, z: -39.8 },  // Hoodie Zip-Up Grafito & Plata
]

function HeroCenterLogo({
  smoothProgressRef,
  isMobile,
  onLogoReady,
}: {
  smoothProgressRef: MutableRefObject<number>
  isMobile: boolean
  onLogoReady?: () => void
}) {
  const gltf = useGLTF('/models/north-logo.glb', false, false, (l) => {
    l.setMeshoptDecoder(MeshoptDecoder)
  })
  const groupRef = useRef<THREE.Group>(null)
  const frontRef = useRef<THREE.Group>(null)
  const backRef = useRef<THREE.Group>(null)
  const heroSpotRef = useRef<THREE.SpotLight>(null)
  const heroTarget = useMemo(() => new THREE.Object3D(), [])
  const bootElapsedRef = useRef(0)

  const { frontModel, backModel, disposeMaterial } = useMemo(() => {
    const front = gltf.scene.clone(true)
    const back = gltf.scene.clone(true)
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#C2C6CE',
      metalness: 0.9,
      roughness: 0.20,
      clearcoat: 0.65,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.5,
    })
    for (const root of [front, back]) {
      root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          ;(child as THREE.Mesh).material = mat
        }
      })
    }
    return {
      frontModel: front,
      backModel: back,
      disposeMaterial: () => mat.dispose(),
    }
  }, [gltf.scene])

  useEffect(() => {
    if (heroSpotRef.current) {
      heroSpotRef.current.target = heroTarget
    }
    onLogoReady?.()
    return disposeMaterial
  }, [onLogoReady, disposeMaterial, heroTarget])

  useFrame((state, rawDt) => {
    if (!groupRef.current) return
    const dt = Math.min(rawDt, 0.033)
    const p = smoothProgressRef.current
    bootElapsedRef.current += dt

    // Smooth ~1.7s initial 360° whip-spin decelerating seamlessly into gentle steady drift
    const bootU = Math.min(bootElapsedRef.current / 1.7, 1)
    const introTurn = Math.PI * 2 * (1 - Math.pow(1 - bootU, 3.2))
    const theta = introTurn + state.clock.elapsedTime * 0.45

    groupRef.current.rotation.y = theta
    groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.65) * 0.06

    const isFront = Math.cos(theta) >= 0
    if (frontRef.current) frontRef.current.visible = isFront
    if (backRef.current) backRef.current.visible = !isFront

    const fade = 1 - THREE.MathUtils.smoothstep(p, 0.05, 0.18)
    groupRef.current.visible = fade > 0.01
    const baseScale = isMobile ? 0.72 : 1.08
    const introSettle = 0.85 + 0.15 * (1 - Math.pow(1 - bootU, 3))
    groupRef.current.scale.setScalar(baseScale * introSettle * (0.85 + 0.15 * fade))
    groupRef.current.position.y = 1.65 + (1 - fade) * 1.1

    if (heroSpotRef.current) {
      heroSpotRef.current.intensity = 22 * fade
    }
  })

  return (
    <>
      <primitive object={heroTarget} position={[0, 1.65, 2.3]} />
      <spotLight
        ref={heroSpotRef}
        position={[0.6, 3.8, 5.4]}
        angle={0.45}
        penumbra={0.9}
        intensity={22}
        distance={8}
        decay={1.4}
        color="#F8FAFC"
      />
      <group ref={groupRef} position={[0, 1.65, 2.3]}>
        <group ref={frontRef}>
          <Center>
            <primitive object={frontModel} />
          </Center>
        </group>
        <group ref={backRef} rotation={[0, Math.PI, 0]} visible={false}>
          <Center>
            <primitive object={backModel} />
          </Center>
        </group>
      </group>
    </>
  )
}

function DoubleDoorsPortal({
  z,
  openStart,
  openEnd,
  smoothProgressRef,
}: {
  z: number
  openStart: number
  openEnd: number
  smoothProgressRef: MutableRefObject<number>
}) {
  const leftLeafRef = useRef<THREE.Group>(null)
  const rightLeafRef = useRef<THREE.Group>(null)

  useFrame(() => {
    // Purely deterministic angle from unified smoothProgressRef (zero desync on fast reverse scroll)
    const openFactor = THREE.MathUtils.smoothstep(smoothProgressRef.current, openStart, openEnd)
    const targetAngle = openFactor * 1.62

    if (leftLeafRef.current) {
      leftLeafRef.current.rotation.y = -targetAngle
    }
    if (rightLeafRef.current) {
      rightLeafRef.current.rotation.y = targetAngle
    }
  })

  const doorHeight = 4.2
  const leafWidth = 1.55

  return (
    <group position={[0, 0, z]}>
      <mesh position={[-1.82, doorHeight / 2, 0]}>
        <boxGeometry args={[0.52, doorHeight + 0.4, 0.75]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[1.82, doorHeight / 2, 0]}>
        <boxGeometry args={[0.52, doorHeight + 0.4, 0.75]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[0, doorHeight + 0.25, 0]}>
        <boxGeometry args={[4.16, 0.52, 0.75]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[-1.56, doorHeight / 2, 0.38]}>
        <boxGeometry args={[0.03, doorHeight, 0.04]} />
        <meshStandardMaterial color="#8E929B" roughness={0.25} metalness={0.9} />
      </mesh>
      <mesh position={[1.56, doorHeight / 2, 0.38]}>
        <boxGeometry args={[0.03, doorHeight, 0.04]} />
        <meshStandardMaterial color="#8E929B" roughness={0.25} metalness={0.9} />
      </mesh>

      <group ref={leftLeafRef} position={[-leafWidth, 0, 0]}>
        <mesh position={[leafWidth / 2, doorHeight / 2, 0]}>
          <boxGeometry args={[leafWidth - 0.015, doorHeight, 0.14]} />
          <meshPhysicalMaterial color="#111216" roughness={0.42} metalness={0.68} clearcoat={0.25} />
        </mesh>
        <mesh position={[leafWidth / 2, doorHeight / 2, 0.08]}>
          <boxGeometry args={[leafWidth * 0.74, doorHeight * 0.82, 0.03]} />
          <meshStandardMaterial color="#18191E" roughness={0.48} metalness={0.58} />
        </mesh>
        <mesh position={[leafWidth - 0.16, 1.55, 0.13]}>
          <boxGeometry args={[0.035, 1.15, 0.05]} />
          <meshStandardMaterial color="#A8ACB5" roughness={0.22} metalness={0.92} />
        </mesh>
      </group>

      <group ref={rightLeafRef} position={[leafWidth, 0, 0]}>
        <mesh position={[-leafWidth / 2, doorHeight / 2, 0]}>
          <boxGeometry args={[leafWidth - 0.015, doorHeight, 0.14]} />
          <meshPhysicalMaterial color="#111216" roughness={0.42} metalness={0.68} clearcoat={0.25} />
        </mesh>
        <mesh position={[-leafWidth / 2, doorHeight / 2, 0.08]}>
          <boxGeometry args={[leafWidth * 0.74, doorHeight * 0.82, 0.03]} />
          <meshStandardMaterial color="#18191E" roughness={0.48} metalness={0.58} />
        </mesh>
        <mesh position={[-leafWidth + 0.16, 1.55, 0.13]}>
          <boxGeometry args={[0.035, 1.15, 0.05]} />
          <meshStandardMaterial color="#A8ACB5" roughness={0.22} metalness={0.92} />
        </mesh>
      </group>
    </group>
  )
}

function InteractiveShowroomGarment({
  product,
  basePosition,
  baseRotationY,
  baseScale,
  isHighlighted,
  anyHighlighted,
  canInteract,
  smoothProgressRef,
  onHover,
  onSelect,
}: {
  product: GarmentProduct
  basePosition: [number, number, number]
  baseRotationY: number
  baseScale: number
  isHighlighted: boolean
  anyHighlighted: boolean
  canInteract: boolean
  smoothProgressRef: MutableRefObject<number>
  onHover: (p: GarmentProduct | null) => void
  onSelect: (p: GarmentProduct) => void
}) {
  const gltf = useGLTF(product.model, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
  const groupRef = useRef<THREE.Group>(null)
  const lightBarRef = useRef<THREE.Mesh>(null)
  const floorBounceRef = useRef<THREE.Mesh>(null)
  const bounceLightRef = useRef<THREE.PointLight>(null)
  const uplightRef = useRef<THREE.SpotLight>(null)
  const spotTarget = useMemo(() => new THREE.Object3D(), [])
  const glowTex = useMemo(() => getLinearGlowTexture(), [])

  useEffect(() => {
    if (uplightRef.current) {
      uplightRef.current.target = spotTarget
    }
  }, [spotTarget])

  const normalized = useMemo(() => {
    const clone = gltf.scene.clone(true)
    const box = new THREE.Box3().setFromObject(clone)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)
    const maxDim = Math.max(size.x, size.y, size.z, 0.001)
    const sc = baseScale / maxDim
    clone.position.set(-center.x * sc, -center.y * sc, -center.z * sc)
    clone.scale.setScalar(sc)
    return clone
  }, [gltf.scene, baseScale])

  // Completely ignore pointer raycasting while user has not crossed entrance doors
  useEffect(() => {
    normalized.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        ;(child as THREE.Mesh).raycast = canInteract
          ? THREE.Mesh.prototype.raycast
          : NOOP_RAYCAST
      }
    })
  }, [normalized, canInteract])

  useFrame((state, rawDt) => {
    if (!groupRef.current) return
    const dt = Math.min(rawDt, 0.033)
    const t = state.clock.elapsedTime
    const unlocked = canInteract && smoothProgressRef.current >= DOOR_PASS_THRESHOLD
    const activeHi = unlocked && isHighlighted
    const activeAny = unlocked && anyHighlighted

    const inwardShift = basePosition[0] === 0 ? 0 : basePosition[0] < 0 ? 0.38 : -0.38
    const targetX = basePosition[0] + (activeHi ? inwardShift : 0)
    const targetY =
      basePosition[1] +
      (activeHi ? 0.16 : 0) +
      Math.sin(t * 1.1 + basePosition[2] * 0.3) * 0.035
    const targetScale = activeHi ? 1.12 : activeAny ? 0.94 : 1.0
    const targetRotY = activeHi ? baseRotationY * 0.35 + Math.sin(t * 0.8) * 0.12 : baseRotationY

    groupRef.current.position.x = THREE.MathUtils.damp(groupRef.current.position.x, targetX, 6, dt)
    groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, targetY, 6, dt)
    groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, targetRotY, 5.5, dt)
    const sc = THREE.MathUtils.damp(groupRef.current.scale.x, targetScale, 6, dt)
    groupRef.current.scale.setScalar(sc)

    if (lightBarRef.current) {
      const mat = lightBarRef.current.material as THREE.MeshStandardMaterial
      mat.emissiveIntensity = THREE.MathUtils.damp(mat.emissiveIntensity, activeHi ? 2.3 : 1.6, 6, dt)
    }
    if (floorBounceRef.current) {
      const mat = floorBounceRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = THREE.MathUtils.damp(mat.opacity, activeHi ? 0.42 : 0.24, 6, dt)
    }
    if (bounceLightRef.current) {
      bounceLightRef.current.intensity = THREE.MathUtils.damp(bounceLightRef.current.intensity, activeHi ? 4.2 : 2.6, 6, dt)
    }
    if (uplightRef.current) {
      uplightRef.current.intensity = THREE.MathUtils.damp(uplightRef.current.intensity, activeHi ? 34 : 23, 6, dt)
    }
  })

  const barWidth = baseScale * 0.68

  return (
    <group position={[0, 0, 0]}>
      {/* Sleek linear LED floor light bar aligned cleanly beneath the garment */}
      <group position={[basePosition[0], 0, basePosition[2]]} rotation={[0, baseRotationY, 0]}>
        <mesh position={[0, 0.016, 0]}>
          <boxGeometry args={[barWidth + 0.08, 0.032, 0.12]} />
          <meshStandardMaterial color="#111216" roughness={0.42} metalness={0.55} />
        </mesh>
        <mesh ref={lightBarRef} position={[0, 0.036, 0]}>
          <boxGeometry args={[barWidth, 0.012, 0.068]} />
          <meshStandardMaterial
            color="#FFFFFF"
            emissive="#F4F7FB"
            emissiveIntensity={1.6}
            roughness={0.22}
          />
        </mesh>

        {/* Realistic elongated rectangular floor light bounce matching LED bar geometry */}
        {glowTex && (
          <mesh ref={floorBounceRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0.06]}>
            <planeGeometry args={[barWidth * 1.85, 1.25]} />
            <meshBasicMaterial
              map={glowTex}
              transparent
              opacity={0.24}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        )}

        {/* Balanced close-range bounce for subtle natural stone floor reflection & lower hem wrap */}
        <pointLight
          ref={bounceLightRef}
          position={[0, 0.24, 0.14]}
          color="#F2F6FC"
          intensity={2.6}
          distance={3.6}
          decay={2.1}
        />

        {/* Upward-directed (+Y) cool-white spotlight beam revealing weave, seams & buttons */}
        <primitive object={spotTarget} position={[0, 1.85, 0]} />
        <spotLight
          ref={uplightRef}
          position={[0, 0.14, 0.72]}
          angle={0.72}
          penumbra={0.92}
          intensity={23}
          distance={4.8}
          decay={1.6}
          color="#F8FAFF"
        />
      </group>

      <group
        ref={groupRef}
        position={basePosition}
        rotation={[0, baseRotationY, 0]}
        onPointerOver={
          canInteract
            ? (e) => {
                if (smoothProgressRef.current < DOOR_PASS_THRESHOLD) return
                e.stopPropagation()
                document.body.style.cursor = 'pointer'
                onHover(product)
              }
            : undefined
        }
        onPointerMove={
          canInteract
            ? (e) => {
                if (smoothProgressRef.current < DOOR_PASS_THRESHOLD) return
                e.stopPropagation()
                document.body.style.cursor = 'pointer'
                onHover(product)
              }
            : undefined
        }
        onPointerOut={
          canInteract
            ? (e) => {
                e.stopPropagation()
                document.body.style.cursor = 'auto'
                onHover(null)
              }
            : undefined
        }
        onClick={
          canInteract
            ? (e) => {
                if (smoothProgressRef.current < DOOR_PASS_THRESHOLD) return
                e.stopPropagation()
                onSelect(product)
              }
            : undefined
        }
      >
        <Center>
          <primitive object={normalized} />
        </Center>
      </group>
    </group>
  )
}

function ChoreographyRig({
  progressRef,
  smoothProgressRef,
  isMobile,
  portalTick = 0,
  overscrollTick = 0,
  loopCommandRef,
  loopActiveRef,
  onEnterJuego,
}: {
  progressRef: MutableRefObject<number>
  smoothProgressRef: MutableRefObject<number>
  isMobile: boolean
  portalTick?: number
  overscrollTick?: number
  loopCommandRef: MutableRefObject<'catalogo' | 'juego' | 'overscroll' | null>
  loopActiveRef: MutableRefObject<boolean>
  onEnterJuego: () => void
}) {
  const { camera, scene, size } = useThree()
  const spotRef = useRef<THREE.SpotLight>(null)
  const ambientRef = useRef<THREE.AmbientLight>(null)
  const dirKeyRef = useRef<THREE.DirectionalLight>(null)
  const dirFillRef = useRef<THREE.DirectionalLight>(null)
  const bootClockRef = useRef(0)
  const fog = useMemo(() => new THREE.FogExp2('#08080A', 0.24), [])

  const doorX = isMobile ? 1.32 : 2.68
  const startZOrigin = isMobile ? 8.2 : 7.3

  const animRef = useRef({
    mode: 'idle' as 'idle' | 'catalogo' | 'juego' | 'overscroll',
    t: 0,
    startX: 0,
    startY: 1.56,
    startZ: -48.6,
    startLookX: 0,
    startLookY: 1.94,
  })

  useEffect(() => {
    if (overscrollTick > 0 && animRef.current.mode === 'idle') {
      loopCommandRef.current = 'overscroll'
    }
  }, [overscrollTick, loopCommandRef])

  useEffect(() => {
    if (portalTick > 0) {
      animRef.current.mode = 'idle'
      loopActiveRef.current = false
      loopCommandRef.current = null
      smoothProgressRef.current = THREE.MathUtils.clamp(progressRef.current, 0, 1)
    }
  }, [portalTick, progressRef, smoothProgressRef, loopActiveRef, loopCommandRef])

  useEffect(() => {
    scene.background = OBSIDIAN_BG
    scene.fog = fog
  }, [scene, fog])

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera
    persp.fov = size.width < size.height || isMobile ? 46 : 36
    persp.updateProjectionMatrix()
  }, [camera, size.width, size.height, isMobile])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.033)

    // Check if either exit door or end-scroll overscroll triggered a pull-through motion
    if (loopCommandRef.current && animRef.current.mode === 'idle') {
      const cmd = loopCommandRef.current
      loopCommandRef.current = null
      loopActiveRef.current = true
      const pCur = smoothProgressRef.current
      const endLift = THREE.MathUtils.smoothstep(pCur, 0.84, 1.0)
      animRef.current = {
        mode: cmd,
        t: 0,
        startX: camera.position.x,
        startY: camera.position.y,
        startZ: camera.position.z,
        startLookX: 0,
        startLookY: THREE.MathUtils.lerp(1.46, 1.94, endLift),
      }
    }

    if (animRef.current.mode === 'overscroll') {
      // Pull the camera straight forward right BETWEEN the two end doors ("por medio de las puertas")
      animRef.current.t = Math.min(1, animRef.current.t + dt / 0.72)
      const t = animRef.current.t
      const e = t * t * (3 - 2 * t)
      const camX = THREE.MathUtils.lerp(animRef.current.startX, 0, THREE.MathUtils.smoothstep(t, 0, 0.45))
      const camZ = THREE.MathUtils.lerp(animRef.current.startZ, -66.5, e)
      const lookX = THREE.MathUtils.lerp(animRef.current.startLookX, 0, THREE.MathUtils.smoothstep(t, 0, 0.4))
      const lookY = THREE.MathUtils.lerp(animRef.current.startLookY, 1.56, e)

      camera.position.set(camX, 1.56, camZ)
      camera.lookAt(lookX, lookY, camZ - 6.5)
      return
    }

    if (animRef.current.mode === 'catalogo') {
      animRef.current.t = Math.min(1, animRef.current.t + dt / 0.55)
      const t = animRef.current.t
      const e = t * t * (3 - 2 * t)
      const camX = THREE.MathUtils.lerp(animRef.current.startX, doorX, THREE.MathUtils.smoothstep(t, 0, 0.72))
      const camZ = THREE.MathUtils.lerp(animRef.current.startZ, -60.5, e)
      const lookX = THREE.MathUtils.lerp(animRef.current.startLookX, doorX, THREE.MathUtils.smoothstep(t, 0, 0.6))
      const lookY = THREE.MathUtils.lerp(animRef.current.startLookY, 1.56, e)

      camera.position.set(camX, 1.56, camZ)
      camera.lookAt(lookX, lookY, camZ - 6.5)
      return
    }

    if (animRef.current.mode === 'juego') {
      animRef.current.t = Math.min(1, animRef.current.t + dt / 0.58)
      const t = animRef.current.t
      const e = t * t * (3 - 2 * t)
      const targetJugarX = -doorX
      const camX = THREE.MathUtils.lerp(animRef.current.startX, targetJugarX, THREE.MathUtils.smoothstep(t, 0, 0.72))
      const camZ = THREE.MathUtils.lerp(animRef.current.startZ, -63.4, e)
      const lookX = THREE.MathUtils.lerp(animRef.current.startLookX, targetJugarX, THREE.MathUtils.smoothstep(t, 0, 0.6))
      const lookY = THREE.MathUtils.lerp(animRef.current.startLookY, 1.56, e)

      camera.position.set(camX, 1.56, camZ)
      camera.lookAt(lookX, lookY, camZ - 6.5)

      if (t >= 1) {
        animRef.current.mode = 'idle'
        loopActiveRef.current = false
        onEnterJuego()
      }
      return
    }

    // Strict delta clamping & deterministic progress smoothing in [0, 1]
    const targetP = THREE.MathUtils.clamp(progressRef.current, 0, 1)
    const nextP = THREE.MathUtils.damp(smoothProgressRef.current, targetP, 8.0, dt)
    const clampedStep = THREE.MathUtils.clamp(nextP - smoothProgressRef.current, -0.045, 0.045)
    const p = THREE.MathUtils.clamp(smoothProgressRef.current + clampedStep, 0, 1)
    smoothProgressRef.current = p

    // Deterministic Z-axis travel locked strictly centered (zero mouse sway anywhere)
    const endZ = isMobile ? -47.4 : -48.6
    const targetZ = THREE.MathUtils.lerp(startZOrigin, endZ, p)
    const endLift = THREE.MathUtils.smoothstep(p, 0.84, 1.0)
    const lookY = THREE.MathUtils.lerp(1.46, 1.94, endLift)

    camera.position.set(0, 1.56, targetZ)
    camera.lookAt(0, lookY, targetZ - 6.5)

    // Keep dark obsidian atmosphere coherent; smoothly emerge doors & floor out of deep volumetric shadow on boot
    bootClockRef.current += dt
    const bootReveal = THREE.MathUtils.smoothstep(bootClockRef.current, 1.05, 2.05)
    const scrollClear = THREE.MathUtils.smoothstep(p, 0.0, 0.05)
    const reveal = Math.max(bootReveal, scrollClear)

    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(0.06, 0.28, reveal)
    }
    if (dirKeyRef.current) {
      dirKeyRef.current.intensity = THREE.MathUtils.lerp(0.14, 0.55, reveal)
    }
    if (dirFillRef.current) {
      dirFillRef.current.intensity = THREE.MathUtils.lerp(0.10, 0.40, reveal)
    }
    if (spotRef.current) {
      const targetSpot = THREE.MathUtils.lerp(34, 6, THREE.MathUtils.smoothstep(p, 0.08, 0.3))
      spotRef.current.intensity = targetSpot * reveal
    }
    const baseFog = THREE.MathUtils.lerp(0.046, 0.018, THREE.MathUtils.smoothstep(p, 0.08, 0.95))
    fog.density = THREE.MathUtils.lerp(0.24, baseFog, reveal)
  })

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.06} color="#F4F5F7" />
      <directionalLight ref={dirKeyRef} position={[4, 7, 5]} intensity={0.14} color="#FFFFFF" />
      <directionalLight ref={dirFillRef} position={[-4, 6, 5]} intensity={0.10} color="#E6ECF5" />
      <spotLight
        ref={spotRef}
        position={[0, 5.6, 3.2]}
        angle={0.46}
        penumbra={0.92}
        intensity={0}
        distance={16}
        color="#FFFFFF"
      />

      {/* Continuous dark obsidian architectural floor seamlessly fading into far void */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -48]} receiveShadow>
        <planeGeometry args={[64, 160]} />
        <meshStandardMaterial color={OBSIDIAN_FLOOR} roughness={0.46} metalness={0.18} />
      </mesh>
    </>
  )
}

function ShowroomWorldContent({
  progressRef,
  portalTick = 0,
  overscrollTick = 0,
  activeProductId,
  trioCenterIndex,
  isMobile,
  canInteract,
  onHoverProduct,
  onSelectProduct,
  onEnterJuego,
  onEnterCatalogo,
  onLogoReady,
}: ShowroomZSceneProps) {
  const smoothProgressRef = useRef(0)
  const loopCommandRef = useRef<'catalogo' | 'juego' | 'overscroll' | null>(null)
  const loopActiveRef = useRef(false)
  const leftProduct = GARMENTS[(trioCenterIndex - 1 + GARMENTS.length) % GARMENTS.length]
  const centerProduct = GARMENTS[trioCenterIndex % GARMENTS.length]
  const rightProduct = GARMENTS[(trioCenterIndex + 1) % GARMENTS.length]

  const sideX = isMobile ? 1.48 : 2.15
  const trioX = isMobile ? 1.52 : 2.1

  // Stagger-preload the 30 garment GLBs quietly in batches after initial hero entrance settles
  useEffect(() => {
    const timers: number[] = []
    for (let i = 0; i < GARMENTS.length; i += 6) {
      const batch = GARMENTS.slice(i, i + 6)
      const id = window.setTimeout(() => {
        batch.forEach((g) => {
          useGLTF.preload(g.model, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
        })
      }, 650 + (i / 6) * 260)
      timers.push(id)
    }
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [])

  return (
    <>
      <Suspense fallback={null}>
        <Environment preset="studio" environmentIntensity={0.34} />
      </Suspense>
      <ChoreographyRig
        progressRef={progressRef}
        smoothProgressRef={smoothProgressRef}
        isMobile={isMobile}
        portalTick={portalTick}
        overscrollTick={overscrollTick}
        loopCommandRef={loopCommandRef}
        loopActiveRef={loopActiveRef}
        onEnterJuego={onEnterJuego}
      />

      <Sparkles
        count={isMobile ? 28 : 65}
        scale={[10, 4.5, 14]}
        position={[0, 2.0, 2.0]}
        size={1.4}
        speed={0.18}
        opacity={0.4}
        color="#D4D4D8"
      />

      {/* Entry 3D NORTH logo (single instance spinning brightly in front of seamless volumetric dark fog) */}
      <Suspense fallback={null}>
        <HeroCenterLogo smoothProgressRef={smoothProgressRef} isMobile={isMobile} onLogoReady={onLogoReady} />
      </Suspense>

      {/* Entry Double Doors (z = 0) */}
      <DoubleDoorsPortal z={0} openStart={0.03} openEnd={0.22} smoothProgressRef={smoothProgressRef} />

      {/* Left & Right Showroom Garments with white linear bottom lights */}
      <Suspense fallback={null}>
        {SIDE_SLOTS.map((slot) => {
          const prod = GARMENTS[slot.garmentIdx]
          return (
            <InteractiveShowroomGarment
              key={`side-${prod.id}`}
              product={prod}
              basePosition={[slot.side * sideX, 1.48, slot.z]}
              baseRotationY={slot.side === -1 ? 0.42 : -0.42}
              baseScale={isMobile ? 1.38 : 1.68}
              isHighlighted={activeProductId === prod.id}
              anyHighlighted={Boolean(activeProductId)}
              canInteract={canInteract}
              smoothProgressRef={smoothProgressRef}
              onHover={onHoverProduct}
              onSelect={onSelectProduct}
            />
          )
        })}
      </Suspense>

      {/* Final Centerpiece Trio (1 center + 2 flanking) */}
      <Suspense fallback={null}>
        <InteractiveShowroomGarment
          key={`trio-l-${leftProduct.id}`}
          product={leftProduct}
          basePosition={[-trioX, 1.48, -45.8]}
          baseRotationY={0.24}
          baseScale={isMobile ? 1.32 : 1.58}
          isHighlighted={activeProductId === leftProduct.id}
          anyHighlighted={Boolean(activeProductId)}
          canInteract={canInteract}
          smoothProgressRef={smoothProgressRef}
          onHover={onHoverProduct}
          onSelect={onSelectProduct}
        />
        <InteractiveShowroomGarment
          key={`trio-c-${centerProduct.id}`}
          product={centerProduct}
          basePosition={[0, 1.56, -45.0]}
          baseRotationY={0}
          baseScale={isMobile ? 1.48 : 1.78}
          isHighlighted={activeProductId === centerProduct.id}
          anyHighlighted={Boolean(activeProductId)}
          canInteract={canInteract}
          smoothProgressRef={smoothProgressRef}
          onHover={onHoverProduct}
          onSelect={onSelectProduct}
        />
        <InteractiveShowroomGarment
          key={`trio-r-${rightProduct.id}`}
          product={rightProduct}
          basePosition={[trioX, 1.48, -45.8]}
          baseRotationY={-0.24}
          baseScale={isMobile ? 1.32 : 1.58}
          isHighlighted={activeProductId === rightProduct.id}
          anyHighlighted={Boolean(activeProductId)}
          canInteract={canInteract}
          smoothProgressRef={smoothProgressRef}
          onHover={onHoverProduct}
          onSelect={onSelectProduct}
        />
      </Suspense>

      <ContactShadows
        position={[0, 0.01, -45.4]}
        opacity={0.35}
        scale={10}
        blur={2.5}
        far={3.5}
        color="#000000"
      />

      {/* Two Freestanding Dual-Pathway Doors placed deeper in hall with comfortable breathing room ("JUGAR" left / "CATÁLOGO" right) */}
      <EndPathwayDoor
        label="JUGAR"
        position={[isMobile ? -1.32 : -2.68, 0, -62.5]}
        scale={isMobile ? 0.60 : 0.90}
        smoothProgressRef={smoothProgressRef}
        disabledRef={loopActiveRef}
        onActivate={() => {
          loopCommandRef.current = 'juego'
        }}
      />
      <EndPathwayDoor
        label="CATÁLOGO"
        position={[isMobile ? 1.32 : 2.68, 0, -62.5]}
        scale={isMobile ? 0.60 : 0.90}
        smoothProgressRef={smoothProgressRef}
        disabledRef={loopActiveRef}
        onActivate={() => {
          loopCommandRef.current = 'catalogo'
          onEnterCatalogo()
        }}
      />
    </>
  )
}

export default function ShowroomZScene(props: ShowroomZSceneProps) {
  return (
    <div className="fixed inset-0 z-0">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [0, 1.56, props.isMobile ? 8.2 : 7.3],
          fov: props.isMobile ? 46 : 36,
          near: 0.1,
          far: 110,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
      >
        <ShowroomWorldContent {...props} />
      </Canvas>
    </div>
  )
}
