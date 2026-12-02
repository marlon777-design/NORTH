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

// Preload logo + showroom garments
useGLTF.preload('/models/north-logo.glb', false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
GARMENTS.slice(0, 10).forEach((g) => {
  useGLTF.preload(g.model, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
})

interface ShowroomZSceneProps {
  progressRef: MutableRefObject<number>
  activeProductId: string | null
  trioCenterIndex: number
  isMobile: boolean
  onHoverProduct: (product: GarmentProduct | null) => void
  onSelectProduct: (product: GarmentProduct) => void
}

const DARK_BG = new THREE.Color('#08080A')
const CAFECITO_GALLERY_BG = new THREE.Color('#D4C3AF')
const DARK_FLOOR = new THREE.Color('#0D0D11')
const CAFECITO_FLOOR = new THREE.Color('#C6B29B')

// 10 garments exhibited along the left & right sides of the showroom corridor
const SIDE_SLOTS: { garmentIdx: number; side: -1 | 1; z: number }[] = [
  { garmentIdx: 0, side: -1, z: -9.5 },
  { garmentIdx: 4, side: 1, z: -11.5 },
  { garmentIdx: 1, side: -1, z: -15.5 },
  { garmentIdx: 8, side: 1, z: -17.5 },
  { garmentIdx: 5, side: -1, z: -21.5 },
  { garmentIdx: 10, side: 1, z: -23.5 },
  { garmentIdx: 13, side: -1, z: -27.5 },
  { garmentIdx: 15, side: 1, z: -29.5 },
  { garmentIdx: 2, side: -1, z: -34.0 },
  { garmentIdx: 11, side: 1, z: -36.0 },
]

function HeroCenterLogo({
  progressRef,
  isMobile,
}: {
  progressRef: MutableRefObject<number>
  isMobile: boolean
}) {
  const gltf = useGLTF('/models/north-logo.glb', false, false, (l) => {
    l.setMeshoptDecoder(MeshoptDecoder)
  })
  const groupRef = useRef<THREE.Group>(null)

  const model = useMemo(() => {
    const clone = gltf.scene.clone(true)
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#B8BCC4',
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.6,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.45,
    })
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        ;(child as THREE.Mesh).material = mat
      }
    })
    return clone
  }, [gltf.scene])

  useFrame((state, rawDt) => {
    if (!groupRef.current) return
    const dt = Math.min(rawDt, 0.05)
    const p = progressRef.current

    groupRef.current.rotation.y += dt * 0.45
    groupRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.65) * 0.06

    const fade = 1 - THREE.MathUtils.smoothstep(p, 0.05, 0.18)
    groupRef.current.visible = fade > 0.01
    const baseScale = isMobile ? 0.72 : 1.08
    groupRef.current.scale.setScalar(baseScale * (0.85 + 0.15 * fade))
    groupRef.current.position.y = 1.65 + (1 - fade) * 1.1
  })

  return (
    <group ref={groupRef} position={[0, 1.65, 2.3]}>
      <Center>
        <primitive object={model} />
      </Center>
    </group>
  )
}

function DoubleDoorsPortal({
  z,
  openStart,
  openEnd,
  progressRef,
}: {
  z: number
  openStart: number
  openEnd: number
  progressRef: MutableRefObject<number>
}) {
  const leftLeafRef = useRef<THREE.Group>(null)
  const rightLeafRef = useRef<THREE.Group>(null)

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const openFactor = THREE.MathUtils.smoothstep(progressRef.current, openStart, openEnd)
    const targetAngle = openFactor * 1.62

    if (leftLeafRef.current) {
      leftLeafRef.current.rotation.y = THREE.MathUtils.damp(
        leftLeafRef.current.rotation.y,
        -targetAngle,
        5.5,
        dt,
      )
    }
    if (rightLeafRef.current) {
      rightLeafRef.current.rotation.y = THREE.MathUtils.damp(
        rightLeafRef.current.rotation.y,
        targetAngle,
        5.5,
        dt,
      )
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
  onHover,
  onSelect,
}: {
  product: GarmentProduct
  basePosition: [number, number, number]
  baseRotationY: number
  baseScale: number
  isHighlighted: boolean
  anyHighlighted: boolean
  onHover: (p: GarmentProduct | null) => void
  onSelect: (p: GarmentProduct) => void
}) {
  const gltf = useGLTF(product.model, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
  const groupRef = useRef<THREE.Group>(null)
  const ringRef = useRef<THREE.Mesh>(null)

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

  useFrame((state, rawDt) => {
    if (!groupRef.current) return
    const dt = Math.min(rawDt, 0.05)
    const t = state.clock.elapsedTime

    // Highlight pulls garment slightly inward/upward and brightens ring; others gently recede
    const inwardShift = basePosition[0] === 0 ? 0 : basePosition[0] < 0 ? 0.38 : -0.38
    const targetX = basePosition[0] + (isHighlighted ? inwardShift : 0)
    const targetY =
      basePosition[1] +
      (isHighlighted ? 0.16 : 0) +
      Math.sin(t * 1.1 + basePosition[2] * 0.3) * 0.035
    const targetScale = isHighlighted ? 1.12 : anyHighlighted ? 0.94 : 1.0
    const targetRotY = isHighlighted ? baseRotationY * 0.35 + Math.sin(t * 0.8) * 0.12 : baseRotationY

    groupRef.current.position.x = THREE.MathUtils.damp(groupRef.current.position.x, targetX, 6, dt)
    groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, targetY, 6, dt)
    groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, targetRotY, 5.5, dt)
    const sc = THREE.MathUtils.damp(groupRef.current.scale.x, targetScale, 6, dt)
    groupRef.current.scale.setScalar(sc)

    if (ringRef.current) {
      const mat = ringRef.current.material as THREE.MeshStandardMaterial
      mat.opacity = THREE.MathUtils.damp(mat.opacity, isHighlighted ? 0.9 : 0.22, 6, dt)
    }
  })

  return (
    <group position={[0, 0, 0]}>
      {/* Matte stone pedestal base at floor */}
      <mesh position={[basePosition[0], 0.14, basePosition[2]]}>
        <cylinderGeometry args={[0.72, 0.82, 0.28, 36]} />
        <meshStandardMaterial color="#3A332D" roughness={0.85} metalness={0.08} />
      </mesh>
      <mesh
        ref={ringRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[basePosition[0], 0.29, basePosition[2]]}
      >
        <ringGeometry args={[0.66, 0.71, 36]} />
        <meshStandardMaterial color="#B8925A" roughness={0.28} metalness={0.85} transparent opacity={0.22} />
      </mesh>

      <group
        ref={groupRef}
        position={basePosition}
        rotation={[0, baseRotationY, 0]}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          onHover(product)
        }}
        onPointerOut={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'auto'
          onHover(null)
        }}
        onClick={(e) => {
          e.stopPropagation()
          onSelect(product)
        }}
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
  isMobile,
}: {
  progressRef: MutableRefObject<number>
  isMobile: boolean
}) {
  const { camera, scene, size } = useThree()
  const floorMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const ambientRef = useRef<THREE.AmbientLight>(null)
  const dirLightRef = useRef<THREE.DirectionalLight>(null)
  const spotRef = useRef<THREE.SpotLight>(null)
  const bgColor = useMemo(() => new THREE.Color('#08080A'), [])
  const fog = useMemo(() => new THREE.FogExp2('#08080A', 0.046), [])

  useEffect(() => {
    scene.background = bgColor
    scene.fog = fog
  }, [scene, bgColor, fog])

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera
    persp.fov = size.width < size.height || isMobile ? 46 : 36
    persp.updateProjectionMatrix()
  }, [camera, size.width, size.height, isMobile])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const p = THREE.MathUtils.clamp(progressRef.current, 0, 1)

    // Strictly Z-axis forward travel: Entrance (+7.3) -> Doors (0) -> Side Showroom (-10..-36) -> Trio (-43) -> Exit Door (-56)
    const startZ = isMobile ? 8.2 : 7.3
    const endZ = -56.5
    const targetZ = THREE.MathUtils.lerp(startZ, endZ, p)
    const px = isMobile ? 0 : state.pointer.x * 0.22
    const py = isMobile ? 0 : state.pointer.y * 0.1

    camera.position.x = THREE.MathUtils.damp(camera.position.x, px, 6, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, 1.56 + py, 6, dt)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ, 6, dt)
    camera.lookAt(px * 0.35, 1.48, targetZ - 6.5)

    // Smooth dark -> warm cafecito gallery transition after entry doors, then dim back for exit door loop
    const enterLight = THREE.MathUtils.smoothstep(p, 0.08, 0.25)
    const exitDim = 1 - THREE.MathUtils.smoothstep(p, 0.86, 0.99)
    const lightMix = enterLight * exitDim

    bgColor.lerpColors(DARK_BG, CAFECITO_GALLERY_BG, lightMix)
    fog.color.copy(bgColor)
    fog.density = THREE.MathUtils.lerp(0.048, 0.022, lightMix)

    if (floorMatRef.current) {
      floorMatRef.current.color.lerpColors(DARK_FLOOR, CAFECITO_FLOOR, lightMix)
      floorMatRef.current.roughness = THREE.MathUtils.lerp(0.28, 0.72, lightMix)
      floorMatRef.current.metalness = THREE.MathUtils.lerp(0.32, 0.06, lightMix)
    }
    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(0.22, 0.82, lightMix)
    }
    if (dirLightRef.current) {
      dirLightRef.current.intensity = THREE.MathUtils.lerp(0.45, 1.32, lightMix)
    }
    if (spotRef.current) {
      spotRef.current.intensity = THREE.MathUtils.lerp(34, 4, lightMix)
    }
  })

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.22} color="#FFF6EA" />
      <directionalLight ref={dirLightRef} position={[4, 7, 5]} intensity={0.45} color="#FFF5E6" />
      <spotLight
        ref={spotRef}
        position={[0, 5.6, 3.2]}
        angle={0.46}
        penumbra={0.92}
        intensity={34}
        distance={16}
        color="#FFFFFF"
      />

      {/* Continuous architectural floor running all the way through exit door */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -26]} receiveShadow>
        <planeGeometry args={[48, 92]} />
        <meshStandardMaterial ref={floorMatRef} color="#0D0D11" roughness={0.28} metalness={0.32} />
      </mesh>
    </>
  )
}

function ShowroomWorldContent({
  progressRef,
  activeProductId,
  trioCenterIndex,
  isMobile,
  onHoverProduct,
  onSelectProduct,
}: ShowroomZSceneProps) {
  const leftProduct = GARMENTS[(trioCenterIndex - 1 + GARMENTS.length) % GARMENTS.length]
  const centerProduct = GARMENTS[trioCenterIndex % GARMENTS.length]
  const rightProduct = GARMENTS[(trioCenterIndex + 1) % GARMENTS.length]

  const sideX = isMobile ? 1.48 : 2.15
  const trioX = isMobile ? 1.52 : 2.1

  return (
    <>
      <Environment preset="studio" environmentIntensity={0.48} />
      <ChoreographyRig progressRef={progressRef} isMobile={isMobile} />

      <Sparkles
        count={isMobile ? 28 : 65}
        scale={[10, 4.5, 14]}
        position={[0, 2.0, 2.0]}
        size={1.4}
        speed={0.18}
        opacity={0.4}
        color="#D4D4D8"
      />

      {/* Entry 3D NORTH logo */}
      <Suspense fallback={null}>
        <HeroCenterLogo progressRef={progressRef} isMobile={isMobile} />
      </Suspense>

      {/* Entry Double Doors (z = 0) */}
      <DoubleDoorsPortal z={0} openStart={0.03} openEnd={0.22} progressRef={progressRef} />

      {/* Left & Right Showroom Garments */}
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
          basePosition={[-trioX, 1.48, -48.6]}
          baseRotationY={0.24}
          baseScale={isMobile ? 1.32 : 1.58}
          isHighlighted={activeProductId === leftProduct.id}
          anyHighlighted={Boolean(activeProductId)}
          onHover={onHoverProduct}
          onSelect={onSelectProduct}
        />
        <InteractiveShowroomGarment
          key={`trio-c-${centerProduct.id}`}
          product={centerProduct}
          basePosition={[0, 1.56, -47.6]}
          baseRotationY={0}
          baseScale={isMobile ? 1.48 : 1.78}
          isHighlighted={activeProductId === centerProduct.id}
          anyHighlighted={Boolean(activeProductId)}
          onHover={onHoverProduct}
          onSelect={onSelectProduct}
        />
        <InteractiveShowroomGarment
          key={`trio-r-${rightProduct.id}`}
          product={rightProduct}
          basePosition={[trioX, 1.48, -48.6]}
          baseRotationY={-0.24}
          baseScale={isMobile ? 1.32 : 1.58}
          isHighlighted={activeProductId === rightProduct.id}
          anyHighlighted={Boolean(activeProductId)}
          onHover={onHoverProduct}
          onSelect={onSelectProduct}
        />
      </Suspense>

      <ContactShadows
        position={[0, 0.01, -48.2]}
        opacity={0.28}
        scale={10}
        blur={2.5}
        far={3.5}
        color="#1A1714"
      />

      {/* Exit Double Doors (z = -54) returning back to Inicio */}
      <DoubleDoorsPortal z={-54} openStart={0.84} openEnd={0.96} progressRef={progressRef} />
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
          far: 75,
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
