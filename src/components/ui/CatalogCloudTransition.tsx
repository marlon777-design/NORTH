import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Center, useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'

useGLTF.preload('/models/north-logo.glb', false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))

function IntroCamSync({ isMobile }: { isMobile: boolean }) {
  const { camera } = useThree()
  useEffect(() => {
    const startZ = isMobile ? 8.2 : 7.3
    camera.position.set(0, 1.56, startZ)
    camera.lookAt(0, 1.46, startZ - 6.5)
    const persp = camera as THREE.PerspectiveCamera
    persp.fov = isMobile ? 46 : 36
    persp.updateProjectionMatrix()
  }, [camera, isMobile])
  return null
}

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
      color: '#B8BCC4',
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.6,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.45,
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

    // Give a brisk initial 360° spin then decelerate into calm alignment with HeroCenterLogo
    const spinProgress = Math.min(t / 0.86, 1)
    const theta = Math.PI * 2 * (1 - Math.pow(1 - spinProgress, 3.6)) + t * 0.22
    groupRef.current.rotation.y = theta
    groupRef.current.rotation.x = Math.sin(t * 2.0) * 0.04 * (1 - spinProgress)

    const isFront = Math.cos(theta) >= 0
    if (frontRef.current) frontRef.current.visible = isFront
    if (backRef.current) backRef.current.visible = !isFront

    const settle = 1 - Math.pow(1 - Math.min(t / 0.42, 1), 3)
    const baseScale = isMobile ? 0.72 : 1.08
    groupRef.current.scale.setScalar(baseScale * (0.86 + 0.14 * settle))
  })

  return (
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
  )
}

interface CatalogCloudTransitionProps {
  active: boolean
  isMobile: boolean
  immediateOpaque?: boolean
  minHoldMs?: number
  onSwitchView?: () => void
  onDone: () => void
}

export default function CatalogCloudTransition({
  active,
  isMobile,
  immediateOpaque = false,
  minHoldMs = 840,
  onSwitchView,
  onDone,
}: CatalogCloudTransitionProps) {
  const [stage, setStage] = useState<'enter' | 'hold' | 'dissolve'>(
    immediateOpaque ? 'hold' : 'enter',
  )

  useEffect(() => {
    if (!active) return
    setStage(immediateOpaque ? 'hold' : 'enter')

    let tHold = 0
    if (!immediateOpaque) {
      tHold = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setStage('hold'))
      })
    }

    const tSwitch = window.setTimeout(() => {
      onSwitchView?.()
      setStage('dissolve')
    }, minHoldMs)
    const tFinish = window.setTimeout(() => {
      onDone()
    }, minHoldMs + 340)

    return () => {
      if (tHold) window.cancelAnimationFrame(tHold)
      window.clearTimeout(tSwitch)
      window.clearTimeout(tFinish)
    }
  }, [active, immediateOpaque, minHoldMs, onSwitchView, onDone])

  if (!active) return null

  const opacityClass =
    stage === 'hold' ? 'opacity-100' : 'opacity-0 pointer-events-none'

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-50 overflow-hidden transition-opacity duration-300 ease-out ${opacityClass}`}
    >
      {/* Layered dark obsidian smoke/cloud haze masking initial loading & seamless transitions */}
      <div
        className="absolute inset-0 backdrop-blur-md"
        style={{
          background:
            'radial-gradient(ellipse 90% 80% at 50% 50%, rgba(14,14,20,0.96) 0%, rgba(8,8,10,0.985) 58%, rgba(5,5,7,1) 100%)',
        }}
      />
      <div
        className={`absolute -inset-16 transition-transform duration-1000 ease-out ${
          stage === 'hold' ? 'scale-105' : stage === 'dissolve' ? 'scale-115' : 'scale-95'
        }`}
        style={{
          background:
            'radial-gradient(circle 42% at 32% 45%, rgba(44,46,56,0.36), transparent 70%), radial-gradient(circle 46% at 68% 55%, rgba(36,38,48,0.38), transparent 72%), radial-gradient(circle 34% at 50% 50%, rgba(216,199,180,0.08), transparent 68%)',
          filter: 'blur(28px)',
        }}
      />

      {/* Exact Hero-aligned 3D NORTH logo spinning fast then slowing calmly */}
      <div className="relative z-10 h-full w-full pointer-events-none">
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 1.56, isMobile ? 8.2 : 7.3], fov: isMobile ? 46 : 36, near: 0.1, far: 40 }}
          gl={{
            alpha: true,
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.0,
          }}
        >
          <IntroCamSync isMobile={isMobile} />
          <ambientLight intensity={0.48} color="#F4F5F7" />
          <hemisphereLight args={['#FFFFFF', '#181920', 1.1]} />
          <spotLight position={[0, 5.6, 3.8]} intensity={36} angle={0.5} penumbra={0.9} color="#FFFFFF" />
          <directionalLight position={[4, 6, 5]} intensity={1.25} color="#FFFFFF" />
          <directionalLight position={[-4, 4, 4]} intensity={0.95} color="#DCE4F2" />
          <directionalLight position={[0, -3, 3]} intensity={0.45} color="#D8C7B4" />
          <Suspense fallback={null}>
            <FastDeceleratingLogo isMobile={isMobile} />
          </Suspense>
        </Canvas>
      </div>
    </div>
  )
}
