import { Canvas, useFrame } from '@react-three/fiber'
import { Center, Environment, useGLTF } from '@react-three/drei'
import { Suspense, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'

useGLTF.preload('/models/north-logo.glb', false, false, (l) => {
  l.setMeshoptDecoder(MeshoptDecoder)
})

function SpinningCornerMesh() {
  const gltf = useGLTF('/models/north-logo.glb', false, false, (l) => {
    l.setMeshoptDecoder(MeshoptDecoder)
  })
  const ref = useRef<THREE.Group>(null)

  const model = useMemo(() => {
    const clone = gltf.scene.clone(true)
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#C8CBD0',
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.6,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.4,
    })
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        ;(child as THREE.Mesh).material = mat
      }
    })
    return clone
  }, [gltf.scene])

  useFrame((_, rawDt) => {
    if (!ref.current) return
    const dt = Math.min(rawDt, 0.05)
    ref.current.rotation.y += dt * 0.72
  })

  return (
    <group ref={ref}>
      <Center>
        <primitive object={model} />
      </Center>
    </group>
  )
}

export default function CornerNorthLogo({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="NORTH — Volver al inicio"
      className="fixed top-2.5 left-2.5 sm:top-4 sm:left-6 z-50 h-[38px] w-[88px] sm:h-[46px] sm:w-[132px] rounded-full glass-dark overflow-hidden cursor-pointer hover:border-white/35 transition-colors"
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0.06, 2.55], fov: 26, near: 0.1, far: 20 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
      >
        <ambientLight intensity={0.45} />
        <directionalLight position={[2, 3, 3]} intensity={1.8} color="#FFFFFF" />
        <directionalLight position={[-2, -1, 2]} intensity={0.9} color="#C9B99B" />
        <Environment preset="studio" environmentIntensity={0.85} />
        <Suspense fallback={null}>
          <SpinningCornerMesh />
        </Suspense>
      </Canvas>
    </button>
  )
}
