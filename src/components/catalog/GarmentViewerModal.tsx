import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Center, ContactShadows, Environment, OrbitControls, useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { MeshoptDecoder } from 'meshoptimizer'
import {
  GARMENTS,
  formatCOP,
  type GarmentProduct,
  type GarmentSize,
} from '../../data/northCatalog'

interface GarmentViewerModalProps {
  product: GarmentProduct | null
  isMobile: boolean
  onClose: () => void
  onSelectProduct: (product: GarmentProduct) => void
  onAddToCart: (product: GarmentProduct, size: GarmentSize) => void
}

function ModalSpinner() {
  const ref = useRef<THREE.Mesh>(null)
  useFrame((_, rawDt) => {
    if (!ref.current) return
    ref.current.rotation.y += Math.min(rawDt, 0.05) * 1.1
  })
  return (
    <mesh ref={ref}>
      <octahedronGeometry args={[0.18, 0]} />
      <meshStandardMaterial color="#1A1714" wireframe transparent opacity={0.35} />
    </mesh>
  )
}

function ModalGarmentModel({ path }: { path: string }) {
  const gltf = useGLTF(path, false, false, (l) => {
    l.setMeshoptDecoder(MeshoptDecoder)
  })
  const animRef = useRef<THREE.Group>(null)

  const normalized = useMemo(() => {
    const clone = gltf.scene.clone(true)
    const box = new THREE.Box3().setFromObject(clone)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)

    const maxDim = Math.max(size.x, size.y, size.z, 0.001)
    const sc = 1.48 / maxDim
    clone.position.set(-center.x * sc, -center.y * sc, -center.z * sc)
    clone.scale.setScalar(sc)
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        mats.forEach((m) => {
          if (m) m.side = THREE.DoubleSide
        })
      }
    })
    return clone
  }, [gltf.scene])

  useEffect(() => {
    if (animRef.current) {
      animRef.current.scale.setScalar(0.92)
      animRef.current.rotation.y = -0.28
    }
  }, [path])

  useFrame((_, rawDt) => {
    if (!animRef.current) return
    const dt = Math.min(rawDt, 0.05)
    const sc = THREE.MathUtils.damp(animRef.current.scale.x, 1.0, 5.2, dt)
    animRef.current.scale.setScalar(sc)
    animRef.current.rotation.y = THREE.MathUtils.damp(animRef.current.rotation.y, 0, 4.4, dt)
  })

  return (
    <group ref={animRef} position={[0, 0.06, 0]}>
      <Center>
        <primitive object={normalized} />
      </Center>
    </group>
  )
}

function ModalCameraRig({ productId, isMobile }: { productId: string; isMobile: boolean }) {
  const { camera, size } = useThree()
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const target = useMemo(() => new THREE.Vector3(0, 0.05, 0), [])

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera
    const portrait = size.width < size.height || isMobile
    persp.fov = portrait ? 36 : 28
    persp.updateProjectionMatrix()
    persp.position.set(0, 0.08, portrait ? 5.95 : 4.95)
    if (controlsRef.current) {
      controlsRef.current.target.copy(target)
      controlsRef.current.update()
    }
  }, [camera, size.width, size.height, isMobile, productId, target])

  return (
    <OrbitControls
      ref={controlsRef}
      target={[0, 0.05, 0]}
      enablePan={false}
      enableZoom={false}
      enableDamping
      dampingFactor={0.055}
      rotateSpeed={0.85}
      minPolarAngle={Math.PI / 3.4}
      maxPolarAngle={Math.PI / 1.72}
    />
  )
}

export default function GarmentViewerModal({
  product,
  isMobile,
  onClose,
  onSelectProduct,
  onAddToCart,
}: GarmentViewerModalProps) {
  const [size, setSize] = useState<GarmentSize>('M')
  const [added, setAdded] = useState(false)

  useEffect(() => {
    if (!product) return
    setAdded(false)
    const idx = GARMENTS.findIndex((g) => g.id === product.id)
    const prev = GARMENTS[(idx - 1 + GARMENTS.length) % GARMENTS.length]
    const next = GARMENTS[(idx + 1) % GARMENTS.length]
    useGLTF.preload(prev.model, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
    useGLTF.preload(next.model, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
  }, [product])

  useEffect(() => {
    if (!product) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [product, onClose])

  if (!product) return null

  const currentIdx = GARMENTS.findIndex((g) => g.id === product.id)
  const goPrev = () =>
    onSelectProduct(GARMENTS[(currentIdx - 1 + GARMENTS.length) % GARMENTS.length])
  const goNext = () =>
    onSelectProduct(GARMENTS[(currentIdx + 1) % GARMENTS.length])

  const handleAdd = () => {
    onAddToCart(product, size)
    setAdded(true)
    setTimeout(() => setAdded(false), 1500)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      className="fixed inset-0 z-50 select-none"
      style={{
        background:
          'radial-gradient(ellipse 75% 70% at 50% 44%, #DFD0BE 0%, #D8C7B4 56%, #C6B199 100%)',
      }}
    >
      {/* Full-body calibrated 3D 360° Cafecito Studio Canvas */}
      <div className="absolute inset-0 cursor-grab active:cursor-grabbing">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{
            position: [0, 0.08, isMobile ? 5.95 : 4.95],
            fov: isMobile ? 36 : 28,
            near: 0.1,
            far: 40,
          }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 0.94,
          }}
        >
          <ambientLight intensity={0.6} color="#FFF6EA" />
          <directionalLight position={[3.2, 4.8, 4.2]} intensity={1.15} color="#FFF5E6" castShadow />
          <directionalLight position={[-3.5, 2.2, 2.8]} intensity={0.5} color="#EADBCB" />
          <directionalLight position={[0.4, 3.0, -4.0]} intensity={0.7} color="#E6D4BF" />
          <Environment preset="studio" environmentIntensity={0.32} />

          <Suspense fallback={<ModalSpinner />}>
            <ModalGarmentModel key={product.id} path={product.model} />
          </Suspense>

          <ContactShadows
            position={[0, -0.84, 0]}
            opacity={0.28}
            scale={4.2}
            blur={2.8}
            far={2.2}
            color="#1A1714"
          />

          <ModalCameraRig productId={product.id} isMobile={isMobile} />
        </Canvas>
      </div>

      {/* Top overlay: product header & glass close X button */}
      <div className="pointer-events-none relative z-10 flex items-start justify-between gap-4 px-4 sm:px-8 md:px-12 pt-4 sm:pt-7">
        <div className="glass-light rounded-2xl px-4 py-3 max-w-sm">
          <p className="text-[10px] font-mono tracking-[0.22em] uppercase text-[#1A1714]/65">
            {product.code} · {product.shortColor}
          </p>
          <h2 className="mt-1 text-xs sm:text-sm font-semibold tracking-[0.16em] uppercase text-[#1A1714]">
            {product.name}
          </h2>
          <p className="mt-1 text-[10px] text-[#1A1714]/75">{product.logoPlacement}</p>
        </div>

        <button
          onClick={onClose}
          aria-label="Cerrar visor 3D"
          className="pointer-events-auto glass-light w-10 h-10 rounded-full flex items-center justify-center text-[#1A1714] hover:bg-white/75 transition-colors cursor-pointer"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M2 2L14 14M14 2L2 14" />
          </svg>
        </button>
      </div>

      {/* Bottom centered frosted glass control bar */}
      <div className="pointer-events-none fixed bottom-4 sm:bottom-7 inset-x-0 z-10 flex flex-col items-center gap-2 px-4">
        <p className="text-[9.5px] font-mono tracking-[0.22em] uppercase text-[#1A1714]/60">
          Arrastra 360° para inspeccionar costuras y emblema NORTH
        </p>

        <div className="pointer-events-auto glass-light rounded-2xl sm:rounded-full px-3.5 sm:px-5 py-2.5 w-full max-w-3xl flex flex-wrap items-center justify-between gap-3 text-[#1A1714]">
          <div className="flex items-center gap-2.5">
            <button
              onClick={goPrev}
              aria-label="Prenda anterior"
              className="glass-light w-8 h-8 rounded-full flex items-center justify-center text-xs hover:bg-white/70 cursor-pointer"
            >
              ←
            </button>
            <span className="text-xs font-mono font-semibold text-[#1A1714] px-1">
              {formatCOP(product.price)}
            </span>
            <button
              onClick={goNext}
              aria-label="Siguiente prenda"
              className="glass-light w-8 h-8 rounded-full flex items-center justify-center text-xs hover:bg-white/70 cursor-pointer"
            >
              →
            </button>
          </div>

          <div className="flex items-center gap-1">
            {product.sizes.map((s) => (
              <button
                key={s}
                onClick={() => setSize(s)}
                className={`w-8 h-8 rounded-full text-[10px] font-mono transition-all cursor-pointer ${
                  size === s
                    ? 'bg-[#1A1714] text-[#F3ECE3] font-semibold'
                    : 'glass-light text-[#1A1714]/80 hover:text-[#1A1714]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <button
            onClick={handleAdd}
            className={`whitespace-nowrap px-5 py-2 rounded-full text-[10px] tracking-[0.18em] uppercase font-medium transition-all cursor-pointer ${
              added
                ? 'bg-[#1A1714] text-[#F3ECE3]'
                : 'glass-light text-[#1A1714] hover:bg-white/75'
            }`}
          >
            {added ? '✓ Añadido al carrito' : 'Añadir al carrito'}
          </button>
        </div>
      </div>
    </div>
  )
}
