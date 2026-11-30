import { Canvas, useLoader, useFrame } from '@react-three/fiber'
import { OrbitControls, Environment, Center } from '@react-three/drei'
import { Suspense, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'meshoptimizer'

/* ─── Loading spinner (wireframe octahedron in NORTE brass) ─── */

function Spinner() {
  const ref = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.y += dt * 0.7
      ref.current.rotation.x += dt * 0.25
    }
  })
  return (
    <mesh ref={ref}>
      <octahedronGeometry args={[0.12, 0]} />
      <meshStandardMaterial color="#C2A36B" wireframe transparent opacity={0.35} />
    </mesh>
  )
}

/* ─── GLB model with meshopt decoder ──────────────────────────── */

function Model({ path }: { path: string }) {
  const gltf = useLoader(GLTFLoader, path, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder)
  })

  return (
    <Center>
      <primitive object={gltf.scene} />
    </Center>
  )
}

/* ─── Main viewer canvas ──────────────────────────────────────── */

export default function GarmentViewer({ modelPath }: { modelPath: string }) {
  return (
    <Canvas
      camera={{ position: [0, 0.05, 2.5], fov: 32 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      style={{ background: 'transparent' }}
    >
      <Suspense fallback={<Spinner />}>
        <Model path={modelPath} />
      </Suspense>

      {/* Studio lighting — key, fill, rim */}
      <ambientLight intensity={0.3} />
      <directionalLight position={[4, 5, 4]} intensity={1.1} />
      <directionalLight position={[-3, 3, -2]} intensity={0.4} />
      <directionalLight position={[0, -1, 3]} intensity={0.25} />

      {/* Environment reflections for fabric PBR */}
      <Environment preset="studio" environmentIntensity={0.45} />

      {/* 360° drag — auto-rotate, no zoom, constrained vertical */}
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate
        autoRotateSpeed={1}
        minPolarAngle={Math.PI / 3.5}
        maxPolarAngle={Math.PI / 1.65}
        dampingFactor={0.04}
        enableDamping
      />
    </Canvas>
  )
}
