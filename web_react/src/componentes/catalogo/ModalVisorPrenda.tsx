/**
 * @file ModalVisorPrenda.tsx
 * @description Modal interactivo de inspección 360° en Three.js para cada prenda del catálogo,
 * con selector de tallas, navegación entre prendas e incorporación directa al carrito.
 */

import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Center, ContactShadows, Environment, OrbitControls, useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { MeshoptDecoder } from 'meshoptimizer'
import {
  PRENDAS,
  formatearCOP,
  type PrendaCatalogo,
  type TallaPrenda,
} from '../../datos/catalogoNorth'

interface PropiedadesModalVisorPrenda {
  prenda: PrendaCatalogo | null
  esMovil: boolean
  alCerrar: () => void
  alSeleccionarPrenda: (prenda: PrendaCatalogo) => void
  alAgregarCarrito: (prenda: PrendaCatalogo, talla: TallaPrenda) => void
}

function IndicadorCargaModal() {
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

function ModeloPrendaModal({ ruta }: { ruta: string }) {
  const gltf = useGLTF(ruta, false, false, (l) => {
    l.setMeshoptDecoder(MeshoptDecoder)
  })
  const animRef = useRef<THREE.Group>(null)

  const normalizado = useMemo(() => {
    const clon = gltf.scene.clone(true)
    const caja = new THREE.Box3().setFromObject(clon)
    const tam = new THREE.Vector3()
    const centro = new THREE.Vector3()
    caja.getSize(tam)
    caja.getCenter(centro)

    const maxDim = Math.max(tam.x, tam.y, tam.z, 0.001)
    const esc = 1.48 / maxDim
    clon.position.set(-centro.x * esc, -centro.y * esc, -centro.z * esc)
    clon.scale.setScalar(esc)
    clon.traverse((hijo) => {
      if ((hijo as THREE.Mesh).isMesh) {
        const malla = hijo as THREE.Mesh
        malla.castShadow = true
        malla.receiveShadow = true
        const mats = Array.isArray(malla.material) ? malla.material : [malla.material]
        mats.forEach((m) => {
          if (m) m.side = THREE.DoubleSide
        })
      }
    })
    return clon
  }, [gltf.scene])

  useEffect(() => {
    if (animRef.current) {
      animRef.current.scale.setScalar(0.92)
      animRef.current.rotation.y = -0.28
    }
  }, [ruta])

  useFrame((_, rawDt) => {
    if (!animRef.current) return
    const dt = Math.min(rawDt, 0.05)
    const esc = THREE.MathUtils.damp(animRef.current.scale.x, 1.0, 5.2, dt)
    animRef.current.scale.setScalar(esc)
    animRef.current.rotation.y = THREE.MathUtils.damp(animRef.current.rotation.y, 0, 4.4, dt)
  })

  return (
    <group ref={animRef} position={[0, 0.06, 0]}>
      <Center>
        <primitive object={normalizado} />
      </Center>
    </group>
  )
}

function ControladorCamaraModal({ prendaId, esMovil }: { prendaId: string; esMovil: boolean }) {
  const { camera, size } = useThree()
  const controlesRef = useRef<OrbitControlsImpl | null>(null)
  const objetivo = useMemo(() => new THREE.Vector3(0, 0.05, 0), [])

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera
    const vertical = size.width < size.height || esMovil
    persp.fov = vertical ? 36 : 28
    persp.updateProjectionMatrix()
    persp.position.set(0, 0.08, vertical ? 5.95 : 4.95)
    if (controlesRef.current) {
      controlesRef.current.target.copy(objetivo)
      controlesRef.current.update()
    }
  }, [camera, size.width, size.height, esMovil, prendaId, objetivo])

  return (
    <OrbitControls
      ref={controlesRef}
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

/** Visor 3D 360° en pantalla completa sobre fondo arena cálido. */
export default function ModalVisorPrenda({
  prenda,
  esMovil,
  alCerrar,
  alSeleccionarPrenda,
  alAgregarCarrito,
}: PropiedadesModalVisorPrenda) {
  const [talla, setTalla] = useState<TallaPrenda>('M')
  const [agregada, setAgregada] = useState(false)
  const esFlutterEmbebido =
    typeof window !== 'undefined' && window.location.search.includes('app=flutter')

  useEffect(() => {
    if (!prenda) return
    setAgregada(false)
    const idx = PRENDAS.findIndex((g) => g.id === prenda.id)
    const anterior = PRENDAS[(idx - 1 + PRENDAS.length) % PRENDAS.length]
    const siguiente = PRENDAS[(idx + 1) % PRENDAS.length]
    useGLTF.preload(anterior.modelo, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
    useGLTF.preload(siguiente.modelo, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
  }, [prenda])

  useEffect(() => {
    if (!prenda) return
    const alPresionarTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') alCerrar()
    }
    window.addEventListener('keydown', alPresionarTecla)
    return () => window.removeEventListener('keydown', alPresionarTecla)
  }, [prenda, alCerrar])

  if (!prenda) return null

  const idxActual = PRENDAS.findIndex((g) => g.id === prenda.id)
  const irAnterior = () =>
    alSeleccionarPrenda(PRENDAS[(idxActual - 1 + PRENDAS.length) % PRENDAS.length])
  const irSiguiente = () =>
    alSeleccionarPrenda(PRENDAS[(idxActual + 1) % PRENDAS.length])

  const manejarAgregar = () => {
    alAgregarCarrito(prenda, talla)
    setAgregada(true)
    setTimeout(() => setAgregada(false), 1500)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={prenda.nombre}
      className="fixed inset-0 z-50 select-none"
      style={{
        background:
          'radial-gradient(ellipse 76% 70% at 50% 45%, #C7B9A6 0%, #B7A793 58%, #A3927D 100%)',
      }}
    >
      <div className="absolute inset-0 cursor-grab active:cursor-grabbing">
        <Canvas
          shadows={!esMovil}
          dpr={esMovil ? 0.82 : [1, 1.5]}
          camera={{
            position: [0, 0.08, esMovil ? 5.95 : 4.95],
            fov: esMovil ? 36 : 28,
            near: 0.1,
            far: 40,
          }}
          gl={{
            antialias: !esMovil,
            alpha: true,
            powerPreference: 'high-performance',
            precision: esMovil ? 'mediump' : 'highp',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 0.94,
          }}
        >
          <ambientLight intensity={esMovil ? 0.92 : 0.6} color="#FFF6EA" />
          <directionalLight position={[3.2, 4.8, 4.2]} intensity={1.15} color="#FFF5E6" castShadow={!esMovil} />
          <directionalLight position={[-3.5, 2.2, 2.8]} intensity={0.5} color="#EADBCB" />
          <directionalLight position={[0.4, 3.0, -4.0]} intensity={0.7} color="#E6D4BF" />
          {!esMovil && <Environment preset="studio" environmentIntensity={0.32} />}

          <Suspense fallback={<IndicadorCargaModal />}>
            <ModeloPrendaModal key={prenda.id} ruta={prenda.modelo} />
          </Suspense>

          {!esMovil && (
            <ContactShadows
              frames={1}
              position={[0, -0.84, 0]}
              opacity={0.28}
              scale={4.2}
              blur={2.8}
              far={2.2}
              color="#1A1714"
            />
          )}

          <ControladorCamaraModal prendaId={prenda.id} esMovil={esMovil} />
        </Canvas>
      </div>

      <div
        className={`pointer-events-none relative z-10 flex items-start justify-between gap-4 px-4 sm:px-8 md:px-12 ${
          esFlutterEmbebido ? 'pt-16 sm:pt-16' : 'pt-4 sm:pt-7'
        }`}
      >
        <div className="glass-light rounded-2xl px-4 py-3 max-w-sm">
          <p className="text-[10px] font-mono tracking-[0.22em] uppercase text-[#1A1714]/65">
            {prenda.codigo} · {prenda.colorCorto}
          </p>
          <h2 className="mt-1 text-xs sm:text-sm font-semibold tracking-[0.16em] uppercase text-[#1A1714]">
            {prenda.nombre}
          </h2>
          <p className="mt-1 text-[10px] text-[#1A1714]/75">{prenda.ubicacionLogo}</p>
        </div>

        {!esFlutterEmbebido && (
          <button
            onClick={alCerrar}
            aria-label="Cerrar visor 3D"
            className="pointer-events-auto glass-light w-10 h-10 rounded-full flex items-center justify-center text-[#1A1714] hover:bg-white/75 transition-colors cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M2 2L14 14M14 2L2 14" />
            </svg>
          </button>
        )}
      </div>

      <div className="pointer-events-none fixed bottom-4 sm:bottom-7 inset-x-0 z-10 flex flex-col items-center gap-2 px-4">
        <p className="text-[9.5px] font-mono tracking-[0.22em] uppercase text-[#1A1714]/60">
          Arrastra 360° para inspeccionar costuras y emblema NORTH
        </p>

        <div className="pointer-events-auto glass-light rounded-2xl sm:rounded-full px-3.5 sm:px-5 py-2.5 w-full max-w-3xl flex flex-wrap items-center justify-between gap-3 text-[#1A1714]">
          <div className="flex items-center gap-2.5">
            <button
              onClick={irAnterior}
              aria-label="Prenda anterior"
              className="glass-light w-8 h-8 rounded-full flex items-center justify-center text-xs hover:bg-white/70 cursor-pointer"
            >
              ←
            </button>
            <span className="text-xs font-mono font-semibold text-[#1A1714] px-1">
              {formatearCOP(prenda.precio)}
            </span>
            <button
              onClick={irSiguiente}
              aria-label="Siguiente prenda"
              className="glass-light w-8 h-8 rounded-full flex items-center justify-center text-xs hover:bg-white/70 cursor-pointer"
            >
              →
            </button>
          </div>

          <div className="flex items-center gap-1">
            {prenda.tallas.map((s) => (
              <button
                key={s}
                onClick={() => setTalla(s)}
                className={`w-8 h-8 rounded-full text-[10px] font-mono transition-all cursor-pointer ${
                  talla === s
                    ? 'bg-[#1A1714] text-[#F3ECE3] font-semibold'
                    : 'glass-light text-[#1A1714]/80 hover:text-[#1A1714]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <button
            onClick={manejarAgregar}
            className={`whitespace-nowrap px-5 py-2 rounded-full text-[10px] tracking-[0.18em] uppercase font-medium transition-all cursor-pointer ${
              agregada
                ? 'bg-[#1A1714] text-[#F3ECE3]'
                : 'glass-light text-[#1A1714] hover:bg-white/75'
            }`}
          >
            {agregada ? 'Añadido al carrito' : 'Añadir al carrito'}
          </button>
        </div>
      </div>
    </div>
  )
}
