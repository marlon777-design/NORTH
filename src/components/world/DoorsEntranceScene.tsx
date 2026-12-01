import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Center, ContactShadows, Environment, Sparkles, useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'

// Preload central NORTH 3D logo + 3 storefront showcase garments
useGLTF.preload('/models/north-logo.glb', false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
useGLTF.preload('/models/north-01.glb', false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
useGLTF.preload('/models/north-07.glb', false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
useGLTF.preload('/models/north-12.glb', false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))

interface DoorsEntranceSceneProps {
  /** Normalized scroll progress inside the entrance -> storefront hero [0, 1] */
  progressRef: MutableRefObject<number>
  isMobile: boolean
}

const DARK_BG = new THREE.Color('#08080A')
const LIGHT_BG = new THREE.Color('#ECECE8')
const DARK_FLOOR = new THREE.Color('#0D0D11')
const LIGHT_FLOOR = new THREE.Color('#E5E5E0')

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

    // Once user scrolls past threshold through the doors, central logo exits smoothly
    const fade = 1 - THREE.MathUtils.smoothstep(p, 0.08, 0.26)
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

function ArchitecturalDoubleDoors({
  progressRef,
}: {
  progressRef: MutableRefObject<number>
}) {
  const leftLeafRef = useRef<THREE.Group>(null)
  const rightLeafRef = useRef<THREE.Group>(null)

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const openFactor = THREE.MathUtils.smoothstep(progressRef.current, 0.04, 0.46)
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
    <group position={[0, 0, 0]}>
      {/* Outer beveled stone/anodized portal surround */}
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
      {/* Brushed silver inner bevel trim */}
      <mesh position={[-1.56, doorHeight / 2, 0.38]}>
        <boxGeometry args={[0.03, doorHeight, 0.04]} />
        <meshStandardMaterial color="#8E929B" roughness={0.25} metalness={0.9} />
      </mesh>
      <mesh position={[1.56, doorHeight / 2, 0.38]}>
        <boxGeometry args={[0.03, doorHeight, 0.04]} />
        <meshStandardMaterial color="#8E929B" roughness={0.25} metalness={0.9} />
      </mesh>

      {/* Left hinged door leaf */}
      <group ref={leftLeafRef} position={[-leafWidth, 0, 0]}>
        <mesh position={[leafWidth / 2, doorHeight / 2, 0]}>
          <boxGeometry args={[leafWidth - 0.015, doorHeight, 0.14]} />
          <meshPhysicalMaterial
            color="#111216"
            roughness={0.42}
            metalness={0.68}
            clearcoat={0.25}
          />
        </mesh>
        {/* Architectural relief panel */}
        <mesh position={[leafWidth / 2, doorHeight / 2, 0.08]}>
          <boxGeometry args={[leafWidth * 0.74, doorHeight * 0.82, 0.03]} />
          <meshStandardMaterial color="#18191E" roughness={0.48} metalness={0.58} />
        </mesh>
        {/* Minimalist vertical pull bar */}
        <mesh position={[leafWidth - 0.16, 1.55, 0.13]}>
          <boxGeometry args={[0.035, 1.15, 0.05]} />
          <meshStandardMaterial color="#A8ACB5" roughness={0.22} metalness={0.92} />
        </mesh>
      </group>

      {/* Right hinged door leaf */}
      <group ref={rightLeafRef} position={[leafWidth, 0, 0]}>
        <mesh position={[-leafWidth / 2, doorHeight / 2, 0]}>
          <boxGeometry args={[leafWidth - 0.015, doorHeight, 0.14]} />
          <meshPhysicalMaterial
            color="#111216"
            roughness={0.42}
            metalness={0.68}
            clearcoat={0.25}
          />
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

function StorefrontGarment({
  modelPath,
  position,
  scaleFactor = 1.6,
  phase = 0,
}: {
  modelPath: string
  position: [number, number, number]
  scaleFactor?: number
  phase?: number
}) {
  const gltf = useGLTF(modelPath, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
  const groupRef = useRef<THREE.Group>(null)

  const normalized = useMemo(() => {
    const clone = gltf.scene.clone(true)
    const box = new THREE.Box3().setFromObject(clone)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)
    const maxDim = Math.max(size.x, size.y, size.z, 0.001)
    const sc = scaleFactor / maxDim
    clone.position.set(-center.x * sc, -center.y * sc, -center.z * sc)
    clone.scale.setScalar(sc)
    return clone
  }, [gltf.scene, scaleFactor])

  useFrame((state, rawDt) => {
    if (!groupRef.current) return
    const dt = Math.min(rawDt, 0.05)
    const t = state.clock.elapsedTime + phase
    groupRef.current.position.y = position[1] + Math.sin(t * 1.05) * 0.055
    groupRef.current.rotation.y = THREE.MathUtils.damp(
      groupRef.current.rotation.y,
      Math.sin(t * 0.45) * 0.18 + state.pointer.x * 0.22,
      4.2,
      dt,
    )
    groupRef.current.rotation.x = THREE.MathUtils.damp(
      groupRef.current.rotation.x,
      state.pointer.y * 0.08,
      4.2,
      dt,
    )
  })

  return (
    <group ref={groupRef} position={position}>
      <Center>
        <primitive object={normalized} />
      </Center>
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
  const fog = useMemo(() => new THREE.FogExp2('#08080A', 0.045), [])

  useEffect(() => {
    scene.background = bgColor
    scene.fog = fog
  }, [scene, bgColor, fog])

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera
    persp.fov = size.width < size.height || isMobile ? 44 : 34
    persp.updateProjectionMatrix()
  }, [camera, size.width, size.height, isMobile])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const p = THREE.MathUtils.clamp(progressRef.current, 0, 1)

    // Smooth camera advancement through opening doors into storefront
    const startZ = isMobile ? 8.2 : 7.3
    const endZ = isMobile ? -4.8 : -5.6
    const camTrack = THREE.MathUtils.smoothstep(p, 0.05, 0.85)
    const targetZ = THREE.MathUtils.lerp(startZ, endZ, camTrack)
    const px = isMobile ? 0 : state.pointer.x * 0.18
    const py = isMobile ? 0 : state.pointer.y * 0.09

    camera.position.x = THREE.MathUtils.damp(camera.position.x, px, 5.5, dt)
    camera.position.y = THREE.MathUtils.damp(camera.position.y, 1.55 + py, 5.5, dt)
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetZ, 5.5, dt)
    camera.lookAt(px * 0.3, 1.48, targetZ - 6.0)

    // Smooth cinematic dark -> light transition as doors open
    const lightMix = THREE.MathUtils.smoothstep(p, 0.14, 0.56)
    bgColor.lerpColors(DARK_BG, LIGHT_BG, lightMix)
    fog.color.copy(bgColor)
    fog.density = THREE.MathUtils.lerp(0.048, 0.022, lightMix)

    if (floorMatRef.current) {
      floorMatRef.current.color.lerpColors(DARK_FLOOR, LIGHT_FLOOR, lightMix)
      floorMatRef.current.roughness = THREE.MathUtils.lerp(0.28, 0.65, lightMix)
      floorMatRef.current.metalness = THREE.MathUtils.lerp(0.32, 0.06, lightMix)
    }
    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(0.22, 0.82, lightMix)
    }
    if (dirLightRef.current) {
      dirLightRef.current.intensity = THREE.MathUtils.lerp(0.45, 1.42, lightMix)
    }
    if (spotRef.current) {
      spotRef.current.intensity = THREE.MathUtils.lerp(34, 4, lightMix)
    }
  })

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.22} color="#F4F4F0" />
      <directionalLight ref={dirLightRef} position={[4, 6, 4]} intensity={0.45} color="#FFF9EE" />
      <spotLight
        ref={spotRef}
        position={[0, 5.6, 3.2]}
        angle={0.46}
        penumbra={0.92}
        intensity={34}
        distance={16}
        color="#FFFFFF"
      />

      {/* Specular obsidian -> matte gallery floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -4]} receiveShadow>
        <planeGeometry args={[48, 48]} />
        <meshStandardMaterial ref={floorMatRef} color="#0D0D11" roughness={0.28} metalness={0.32} />
      </mesh>
    </>
  )
}

function DoorsWorldContent({ progressRef, isMobile }: DoorsEntranceSceneProps) {
  return (
    <>
      <Environment preset="studio" environmentIntensity={0.62} />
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

      {/* Opening 3D NORTH logo (exits as doors open) */}
      <Suspense fallback={null}>
        <HeroCenterLogo progressRef={progressRef} isMobile={isMobile} />
      </Suspense>

      {/* Architectural double doors */}
      <ArchitecturalDoubleDoors progressRef={progressRef} />

      {/* Storefront 3D garment trio revealed behind the doors */}
      <Suspense fallback={null}>
        <StorefrontGarment
          modelPath="/models/north-01.glb"
          position={[isMobile ? -1.05 : -1.85, 1.55, -10.8]}
          scaleFactor={isMobile ? 1.32 : 1.65}
          phase={0.0}
        />
        <StorefrontGarment
          modelPath="/models/north-07.glb"
          position={[0, 1.62, -9.8]}
          scaleFactor={isMobile ? 1.38 : 1.72}
          phase={1.8}
        />
        <StorefrontGarment
          modelPath="/models/north-12.glb"
          position={[isMobile ? 1.05 : 1.85, 1.56, -10.8]}
          scaleFactor={isMobile ? 1.4 : 1.75}
          phase={3.4}
        />
      </Suspense>

      <ContactShadows
        position={[0, 0.01, -10.3]}
        opacity={0.28}
        scale={10}
        blur={2.5}
        far={3.5}
        color="#121215"
      />
    </>
  )
}

export default function DoorsEntranceScene(props: DoorsEntranceSceneProps) {
  return (
    <div className="absolute inset-0 pointer-events-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 1.55, props.isMobile ? 8.2 : 7.3], fov: props.isMobile ? 44 : 34, near: 0.1, far: 60 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
      >
        <DoorsWorldContent {...props} />
      </Canvas>
    </div>
  )
}
