/**
 * @file TransicionNubeCatalogo.tsx
 * @description Cortina cinematográfica con nube oscura volumétrica y logotipo 3D NORTH
 * girando rápido y desacelerando al cruzar las puertas hacia el catálogo o regresar al inicio.
 */

import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Center, useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'

useGLTF.preload('/models/north-logo.glb', false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))

function SincronizarCamaraIntro({ esMovil }: { esMovil: boolean }) {
  const { camera } = useThree()
  useEffect(() => {
    const zInicial = esMovil ? 8.2 : 7.3
    camera.position.set(0, 1.56, zInicial)
    camera.lookAt(0, 1.46, zInicial - 6.5)
    const persp = camera as THREE.PerspectiveCamera
    persp.fov = esMovil ? 46 : 36
    persp.updateProjectionMatrix()
  }, [camera, esMovil])
  return null
}

function LogoDesacelerandoRapido({ esMovil }: { esMovil: boolean }) {
  const gltf = useGLTF('/models/north-logo.glb', false, false, (l) => {
    l.setMeshoptDecoder(MeshoptDecoder)
  })
  const grupoRef = useRef<THREE.Group>(null)
  const frenteRef = useRef<THREE.Group>(null)
  const reversoRef = useRef<THREE.Group>(null)
  const transcurridoRef = useRef(0)

  const { modeloFrente, modeloReverso, liberarMaterial } = useMemo(() => {
    const frente = gltf.scene.clone(true)
    const reverso = gltf.scene.clone(true)
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#B8BCC4',
      metalness: 0.9,
      roughness: 0.22,
      clearcoat: 0.6,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.45,
    })
    for (const raiz of [frente, reverso]) {
      raiz.traverse((hijo) => {
        if ((hijo as THREE.Mesh).isMesh) {
          ;(hijo as THREE.Mesh).material = mat
        }
      })
    }
    return {
      modeloFrente: frente,
      modeloReverso: reverso,
      liberarMaterial: () => mat.dispose(),
    }
  }, [gltf.scene])

  useEffect(() => liberarMaterial, [liberarMaterial])

  useFrame((_, rawDt) => {
    if (!grupoRef.current) return
    const dt = Math.min(rawDt, 0.033)
    transcurridoRef.current += dt
    const t = transcurridoRef.current

    const progresoGiro = Math.min(t / 0.86, 1)
    const theta = Math.PI * 2 * (1 - Math.pow(1 - progresoGiro, 3.6)) + t * 0.22
    grupoRef.current.rotation.y = theta
    grupoRef.current.rotation.x = Math.sin(t * 2.0) * 0.04 * (1 - progresoGiro)

    const esFrente = Math.cos(theta) >= 0
    if (frenteRef.current) frenteRef.current.visible = esFrente
    if (reversoRef.current) reversoRef.current.visible = !esFrente

    const asentamiento = 1 - Math.pow(1 - Math.min(t / 0.42, 1), 3)
    const escalaBase = esMovil ? 0.72 : 1.08
    grupoRef.current.scale.setScalar(escalaBase * (0.86 + 0.14 * asentamiento))
  })

  return (
    <group ref={grupoRef} position={[0, 1.65, 2.3]}>
      <group ref={frenteRef}>
        <Center>
          <primitive object={modeloFrente} />
        </Center>
      </group>
      <group ref={reversoRef} rotation={[0, Math.PI, 0]} visible={false}>
        <Center>
          <primitive object={modeloReverso} />
        </Center>
      </group>
    </group>
  )
}

interface PropiedadesTransicionNube {
  activa: boolean
  esMovil: boolean
  opacaInmediata?: boolean
  duracionMinMs?: number
  alCambiarVista?: () => void
  alFinalizar: () => void
}

/** Superposición de nube oscura con giro 3D del emblema NORTH entre vistas. */
export default function TransicionNubeCatalogo({
  activa,
  esMovil,
  opacaInmediata = false,
  duracionMinMs = 840,
  alCambiarVista,
  alFinalizar,
}: PropiedadesTransicionNube) {
  const [etapa, setEtapa] = useState<'entrar' | 'sostener' | 'disolver'>(
    opacaInmediata ? 'sostener' : 'entrar',
  )

  useEffect(() => {
    if (!activa) return
    setEtapa(opacaInmediata ? 'sostener' : 'entrar')

    let tSostener = 0
    if (!opacaInmediata) {
      tSostener = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setEtapa('sostener'))
      })
    }

    const tCambio = window.setTimeout(() => {
      alCambiarVista?.()
      setEtapa('disolver')
    }, duracionMinMs)
    const tFin = window.setTimeout(() => {
      alFinalizar()
    }, duracionMinMs + 340)

    return () => {
      if (tSostener) window.cancelAnimationFrame(tSostener)
      window.clearTimeout(tCambio)
      window.clearTimeout(tFin)
    }
  }, [activa, opacaInmediata, duracionMinMs, alCambiarVista, alFinalizar])

  if (!activa) return null

  const claseOpacidad =
    etapa === 'sostener' ? 'opacity-100' : 'opacity-0 pointer-events-none'

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-50 overflow-hidden transition-opacity duration-300 ease-out ${claseOpacidad}`}
    >
      <div
        className="absolute inset-0 backdrop-blur-md"
        style={{
          background:
            'radial-gradient(ellipse 90% 80% at 50% 50%, rgba(14,14,20,0.96) 0%, rgba(8,8,10,0.985) 58%, rgba(5,5,7,1) 100%)',
        }}
      />
      <div
        className={`absolute -inset-16 transition-transform duration-1000 ease-out ${
          etapa === 'sostener' ? 'scale-105' : etapa === 'disolver' ? 'scale-115' : 'scale-95'
        }`}
        style={{
          background:
            'radial-gradient(circle 42% at 32% 45%, rgba(44,46,56,0.36), transparent 70%), radial-gradient(circle 46% at 68% 55%, rgba(36,38,48,0.38), transparent 72%), radial-gradient(circle 34% at 50% 50%, rgba(216,199,180,0.08), transparent 68%)',
          filter: 'blur(28px)',
        }}
      />

      <div className="relative z-10 h-full w-full pointer-events-none">
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 1.56, esMovil ? 8.2 : 7.3], fov: esMovil ? 46 : 36, near: 0.1, far: 40 }}
          gl={{
            alpha: true,
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.0,
          }}
        >
          <SincronizarCamaraIntro esMovil={esMovil} />
          <ambientLight intensity={0.48} color="#F4F5F7" />
          <hemisphereLight args={['#FFFFFF', '#181920', 1.1]} />
          <spotLight position={[0, 5.6, 3.8]} intensity={36} angle={0.5} penumbra={0.9} color="#FFFFFF" />
          <directionalLight position={[4, 6, 5]} intensity={1.25} color="#FFFFFF" />
          <directionalLight position={[-4, 4, 4]} intensity={0.95} color="#DCE4F2" />
          <directionalLight position={[0, -3, 3]} intensity={0.45} color="#D8C7B4" />
          <Suspense fallback={null}>
            <LogoDesacelerandoRapido esMovil={esMovil} />
          </Suspense>
        </Canvas>
      </div>
    </div>
  )
}
