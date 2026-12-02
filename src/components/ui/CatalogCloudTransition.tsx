import { Canvas, useFrame } from '@react-three/fiber'
import { Center, Environment, useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'

useGLTF.preload('/models/north-logo.glb', false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))

function FastDeceleratingLogo({ isMobile }: { isMobile: boolean }) {
  const gltf = useGLTF('/models/north-logo.glb', false, false, (l) => {
    l.setMeshoptDecoder(MeshoptDecoder)
  })
  const groupRef = useRef<THREE.Group>(null)
  const frontRef = useRef<THREE.Group>(null)
  const backRef = useRef<THREE.Group>(null)
  const elapsedRef = useRef(0)

  const { frontModel, backModel, disposeMaterial } = useMemo(() => {
    const front = gltf.scene.clone(true)
    const back = gltf.scene.clone(true)
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#C2C7D0',
      metalness: 0.92,
      roughness: 0.20,
      clearcoat: 0.65,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.55,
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

  useEffect(() => disposeMaterial, [disposeMaterial])

  useFrame((_, rawDt) => {
    if (!groupRef.current) return
    const dt = Math.min(rawDt, 0.033)
    elapsedRef.current += dt
    const t = elapsedRef.current

    // Whip around quickly for 1 full 360° turn, then brake rapidly into a calm slow drift
    const spinProgress = Math.min(t / 0.84, 1)
    const theta = Math.PI * 2 * (1 - Math.pow(1 - spinProgress, 3.6)) + t * 0.22
    groupRef.current.rotation.y = theta
    groupRef.current.rotation.x = Math.sin(t * 2.2) * 0.04 * (1 - spinProgress)

    const isFront = Math.cos(theta) >= 0
    if (frontRef.current) frontRef.current.visible = isFront
    if (backRef.current) backRef.current.visible = !isFront

    const settle = 1 - Math.pow(1 - Math.min(t / 0.42, 1), 3)
    const baseScale = isMobile ? 0.92 : 1.32
    groupRef.current.scale.setScalar(baseScale * (0.76 + 0.24 * settle))
  })

  return (
    <group ref={groupRef}>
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
  )
}

interface CatalogCloudTransitionProps {
  active: boolean
  isMobile: boolean
  onSwitchToCatalog: () => void
  onDone: () => void
}

export default function CatalogCloudTransition({
  active,
  isMobile,
  onSwitchToCatalog,
  onDone,
}: CatalogCloudTransitionProps) {
  const [stage, setStage] = useState<'enter' | 'hold' | 'dissolve'>('enter')

  useEffect(() => {
    if (!active) return
    setStage('enter')

    const tHold = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setStage('hold'))
    })
    const tSwitch = window.setTimeout(() => {
      onSwitchToCatalog()
      setStage('dissolve')
    }, 840)
    const tFinish = window.setTimeout(() => {
      onDone()
    }, 1180)

    return () => {
      window.cancelAnimationFrame(tHold)
      window.clearTimeout(tSwitch)
      window.clearTimeout(tFinish)
    }
  }, [active, onSwitchToCatalog, onDone])

  if (!active) return null

  const opacityClass =
    stage === 'hold' ? 'opacity-100' : stage === 'dissolve' ? 'opacity-0 pointer-events-none' : 'opacity-0'

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-50 overflow-hidden transition-opacity duration-300 ease-out ${opacityClass}`}
    >
      {/* Layered dark obsidian smoke/cloud haze */}
      <div
        className="absolute inset-0 backdrop-blur-md"
        style={{
          background:
            'radial-gradient(ellipse 90% 80% at 50% 50%, rgba(16,16,22,0.94) 0%, rgba(8,8,10,0.97) 58%, rgba(5,5,7,0.99) 100%)',
        }}
      />
      <div
        className={`absolute -inset-16 transition-transform duration-1000 ease-out ${
          stage === 'hold' ? 'scale-105' : stage === 'dissolve' ? 'scale-115' : 'scale-95'
        }`}
        style={{
          background:
            'radial-gradient(circle 42% at 32% 45%, rgba(44,46,56,0.34), transparent 70%), radial-gradient(circle 46% at 68% 55%, rgba(36,38,48,0.36), transparent 72%), radial-gradient(circle 34% at 50% 50%, rgba(216,199,180,0.08), transparent 68%)',
          filter: 'blur(28px)',
        }}
      />

      {/* Fast-spin -> slow-drift 3D NORTH logo suspended inside the dark cloud */}
      <div className="relative z-10 h-full w-full pointer-events-none">
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 0, 5.2], fov: 36, near: 0.1, far: 40 }}
          gl={{
            alpha: true,
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
        >
          <Environment preset="studio" environmentIntensity={0.48} />
          <ambientLight intensity={0.35} color="#F4F5F7" />
          <spotLight position={[0, 4.5, 4.5]} intensity={32} angle={0.55} penumbra={0.9} color="#FFFFFF" />
          <directionalLight position={[-3, 2, 3]} intensity={0.8} color="#DCE4F2" />
          <Suspense fallback={null}>
            <FastDeceleratingLogo isMobile={isMobile} />
          </Suspense>
        </Canvas>
      </div>
    </div>
  )
}
