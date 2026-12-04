/**
 * @file EscenaGaleriaPrincipal.tsx
 * @description Galería 3D principal sobre el eje Z (`#inicio`).
 * Renderiza el logotipo monumental `NORTH` girando al entrar, puertas dobles de acceso,
 * pasillo interactivo con 14 prendas laterales + trío central final y las puertas finales
 * hacia el modo Juego (`JUGAR`) y el Catálogo editorial (`CATÁLOGO`).
 */

import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Center, ContactShadows, Environment, Sparkles, useGLTF } from '@react-three/drei'
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react'
import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'
import { PRENDAS, type PrendaCatalogo } from '../../datos/catalogoNorth'

useGLTF.preload('/models/north-logo.glb', false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))

/** Umbral de scroll necesario para cruzar las puertas e habilitar selección de prendas. */
export const UMBRAL_PASO_PUERTA = 0.13

const RAYCAST_NULO = () => null

let texturaBrilloLinealCompartida: THREE.CanvasTexture | null = null
function obtenerTexturaBrilloLineal(): THREE.CanvasTexture | null {
  if (texturaBrilloLinealCompartida || typeof document === 'undefined') {
    return texturaBrilloLinealCompartida
  }
  const lienzo = document.createElement('canvas')
  lienzo.width = 256
  lienzo.height = 128
  const ctx = lienzo.getContext('2d')
  if (!ctx) return null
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
  const tex = new THREE.CanvasTexture(lienzo)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  texturaBrilloLinealCompartida = tex
  return tex
}

interface PropiedadesEscenaGaleria {
  progresoRef: MutableRefObject<number>
  pulsoPortal?: number
  pulsoSobresalto?: number
  idPrendaActiva: string | null
  indiceCentroTrio: number
  esMovil: boolean
  puedeInteractuar: boolean
  alPasarCursorPrenda: (prenda: PrendaCatalogo | null) => void
  alSeleccionarPrenda: (prenda: PrendaCatalogo) => void
  alEntrarJuego: () => void
  alEntrarCatalogo: () => void
  alEstarLogoListo?: () => void
}

function crearTexturaLetreroNeon(etiqueta: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const lienzo = document.createElement('canvas')
  lienzo.width = 1024
  lienzo.height = 256
  const ctx = lienzo.getContext('2d')
  if (!ctx) return null

  ctx.clearRect(0, 0, lienzo.width, lienzo.height)
  const tamFuente = etiqueta.length > 6 ? 102 : 124
  ctx.save()
  ctx.font = `600 ${tamFuente}px "Cormorant Garamond", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = 'rgba(232, 242, 255, 0.96)'
  ctx.shadowBlur = 30
  ctx.fillStyle = '#F6FAFF'
  ctx.fillText(etiqueta.split('').join(' '), lienzo.width / 2, lienzo.height / 2 + 12, 920)
  ctx.shadowBlur = 10
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(etiqueta.split('').join(' '), lienzo.width / 2, lienzo.height / 2 + 12, 920)
  ctx.restore()

  const tex = new THREE.CanvasTexture(lienzo)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function PuertaFinalRuta({
  etiqueta,
  posicion,
  escala = 0.86,
  progresoSuaveRef,
  deshabilitadaRef,
  alActivar,
}: {
  etiqueta: string
  posicion: [number, number, number]
  escala?: number
  progresoSuaveRef: MutableRefObject<number>
  deshabilitadaRef: MutableRefObject<boolean>
  alActivar: () => void
}) {
  const hojaIzqRef = useRef<THREE.Group>(null)
  const hojaDerRef = useRef<THREE.Group>(null)
  const grupoLetreroRef = useRef<THREE.Group>(null)
  const matLetreroRef = useRef<THREE.MeshStandardMaterial>(null)
  const luzLetreroRef = useRef<THREE.PointLight>(null)
  const sobreRef = useRef(false)
  const activadaRef = useRef(false)

  const texLetrero = useMemo(() => crearTexturaLetreroNeon(etiqueta), [etiqueta])
  useEffect(() => {
    return () => {
      texLetrero?.dispose()
    }
  }, [texLetrero])

  useFrame((estado, rawDt) => {
    const dt = Math.min(rawDt, 0.033)
    if (progresoSuaveRef.current < 0.74 && !deshabilitadaRef.current) {
      activadaRef.current = false
    }
    const activa =
      (sobreRef.current || activadaRef.current) &&
      (progresoSuaveRef.current >= 0.78 || deshabilitadaRef.current)
    const anguloObjetivo = activadaRef.current ? 1.62 : activa ? 0.28 : 0
    if (hojaIzqRef.current) {
      hojaIzqRef.current.rotation.y = THREE.MathUtils.damp(hojaIzqRef.current.rotation.y, -anguloObjetivo, 9, dt)
    }
    if (hojaDerRef.current) {
      hojaDerRef.current.rotation.y = THREE.MathUtils.damp(hojaDerRef.current.rotation.y, anguloObjetivo, 9, dt)
    }
    if (grupoLetreroRef.current) {
      grupoLetreroRef.current.position.y =
        3.85 + 0.9 + Math.sin(estado.clock.elapsedTime * 1.45 + posicion[0]) * 0.04
    }
    if (matLetreroRef.current) {
      matLetreroRef.current.emissiveIntensity = THREE.MathUtils.damp(
        matLetreroRef.current.emissiveIntensity,
        activadaRef.current ? 3.4 : activa ? 2.8 : 1.9,
        7,
        dt,
      )
    }
    if (luzLetreroRef.current) {
      luzLetreroRef.current.intensity = THREE.MathUtils.damp(
        luzLetreroRef.current.intensity,
        activadaRef.current ? 6.5 : activa ? 5.6 : 3.2,
        7,
        dt,
      )
    }
  })

  const altoPuerta = 3.85
  const anchoHoja = 1.18

  return (
    <group
      position={posicion}
      scale={[escala, escala, escala]}
      onPointerOver={(e) => {
        if (deshabilitadaRef.current || progresoSuaveRef.current < 0.78) return
        e.stopPropagation()
        sobreRef.current = true
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={(e) => {
        e.stopPropagation()
        sobreRef.current = false
        document.body.style.cursor = 'auto'
      }}
      onClick={(e) => {
        if (deshabilitadaRef.current || progresoSuaveRef.current < 0.78) return
        e.stopPropagation()
        sobreRef.current = false
        activadaRef.current = true
        document.body.style.cursor = 'auto'
        alActivar()
      }}
    >
      <mesh position={[-(anchoHoja + 0.22), altoPuerta / 2, 0]}>
        <boxGeometry args={[0.42, altoPuerta + 0.35, 0.68]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[anchoHoja + 0.22, altoPuerta / 2, 0]}>
        <boxGeometry args={[0.42, altoPuerta + 0.35, 0.68]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[0, altoPuerta + 0.2, 0]}>
        <boxGeometry args={[anchoHoja * 2 + 0.86, 0.44, 0.68]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[-(anchoHoja + 0.01), altoPuerta / 2, 0.35]}>
        <boxGeometry args={[0.028, altoPuerta, 0.035]} />
        <meshStandardMaterial color="#8E929B" roughness={0.25} metalness={0.9} />
      </mesh>
      <mesh position={[anchoHoja + 0.01, altoPuerta / 2, 0.35]}>
        <boxGeometry args={[0.028, altoPuerta, 0.035]} />
        <meshStandardMaterial color="#8E929B" roughness={0.25} metalness={0.9} />
      </mesh>
      <mesh position={[0, 0.012, 0.42]}>
        <boxGeometry args={[anchoHoja * 2, 0.014, 0.06]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#F0F5FF" emissiveIntensity={1.4} />
      </mesh>

      <group ref={hojaIzqRef} position={[-anchoHoja, 0, 0]}>
        <mesh position={[anchoHoja / 2, altoPuerta / 2, 0]}>
          <boxGeometry args={[anchoHoja - 0.015, altoPuerta, 0.14]} />
          <meshPhysicalMaterial color="#111216" roughness={0.42} metalness={0.68} clearcoat={0.25} />
        </mesh>
        <mesh position={[anchoHoja / 2, altoPuerta / 2, 0.08]}>
          <boxGeometry args={[anchoHoja * 0.74, altoPuerta * 0.82, 0.03]} />
          <meshStandardMaterial color="#18191E" roughness={0.48} metalness={0.58} />
        </mesh>
        <mesh position={[anchoHoja - 0.14, 1.48, 0.13]}>
          <boxGeometry args={[0.032, 1.05, 0.05]} />
          <meshStandardMaterial color="#A8ACB5" roughness={0.22} metalness={0.92} />
        </mesh>
      </group>

      <group ref={hojaDerRef} position={[anchoHoja, 0, 0]}>
        <mesh position={[-anchoHoja / 2, altoPuerta / 2, 0]}>
          <boxGeometry args={[anchoHoja - 0.015, altoPuerta, 0.14]} />
          <meshPhysicalMaterial color="#111216" roughness={0.42} metalness={0.68} clearcoat={0.25} />
        </mesh>
        <mesh position={[-anchoHoja / 2, altoPuerta / 2, 0.08]}>
          <boxGeometry args={[anchoHoja * 0.74, altoPuerta * 0.82, 0.03]} />
          <meshStandardMaterial color="#18191E" roughness={0.48} metalness={0.58} />
        </mesh>
        <mesh position={[-anchoHoja + 0.14, 1.48, 0.13]}>
          <boxGeometry args={[0.032, 1.05, 0.05]} />
          <meshStandardMaterial color="#A8ACB5" roughness={0.22} metalness={0.92} />
        </mesh>
      </group>

      <group ref={grupoLetreroRef} position={[0, altoPuerta + 0.9, 0.18]}>
        {texLetrero && (
          <mesh position={[0, 0, 0.005]}>
            <planeGeometry args={[2.58, 0.64]} />
            <meshStandardMaterial
              ref={matLetreroRef}
              map={texLetrero}
              emissive="#F4F8FF"
              emissiveMap={texLetrero}
              emissiveIntensity={1.9}
              transparent
              alphaTest={0.02}
              depthWrite={false}
              roughness={0.25}
            />
          </mesh>
        )}
        <pointLight
          ref={luzLetreroRef}
          position={[0, -0.35, 1.4]}
          color="#F4F8FF"
          intensity={3.6}
          distance={5.5}
          decay={1.9}
        />
      </group>
      <pointLight position={[0, 2.0, 2.2]} color="#E8EEF8" intensity={2.8} distance={5.2} decay={2.0} />
    </group>
  )
}

const FONDO_OBSIDIANA = new THREE.Color('#08080A')
const PISO_OBSIDIANA = new THREE.Color('#0D0D11')

const EXHIBIDORES_LATERALES: { idxPrenda: number; lado: -1 | 1; z: number }[] = [
  { idxPrenda: 0, lado: -1, z: -12.8 },
  { idxPrenda: 16, lado: 1, z: -14.8 },
  { idxPrenda: 20, lado: -1, z: -16.8 },
  { idxPrenda: 18, lado: 1, z: -18.8 },
  { idxPrenda: 24, lado: -1, z: -21.0 },
  { idxPrenda: 17, lado: 1, z: -23.2 },
  { idxPrenda: 23, lado: -1, z: -25.4 },
  { idxPrenda: 19, lado: 1, z: -27.6 },
  { idxPrenda: 26, lado: -1, z: -29.8 },
  { idxPrenda: 28, lado: 1, z: -32.0 },
  { idxPrenda: 21, lado: -1, z: -34.2 },
  { idxPrenda: 29, lado: 1, z: -36.4 },
  { idxPrenda: 25, lado: -1, z: -38.6 },
  { idxPrenda: 27, lado: 1, z: -40.8 },
]

function LogoPrincipalHero({
  progresoSuaveRef,
  esMovil,
  alEstarLogoListo,
}: {
  progresoSuaveRef: MutableRefObject<number>
  esMovil: boolean
  alEstarLogoListo?: () => void
}) {
  const gltf = useGLTF('/models/north-logo.glb', false, false, (l) => {
    l.setMeshoptDecoder(MeshoptDecoder)
  })
  const grupoRef = useRef<THREE.Group>(null)
  const frenteRef = useRef<THREE.Group>(null)
  const reversoRef = useRef<THREE.Group>(null)
  const focoHeroRef = useRef<THREE.SpotLight>(null)
  const objetivoHero = useMemo(() => new THREE.Object3D(), [])
  const velAngularRef = useRef(1.25)
  const anguloRef = useRef(0)

  const { modeloFrente, modeloReverso, liberarMaterial } = useMemo(() => {
    const frente = gltf.scene.clone(true)
    const reverso = gltf.scene.clone(true)
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#C2C6CE',
      metalness: 0.9,
      roughness: 0.2,
      clearcoat: 0.65,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.5,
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

  useEffect(() => {
    if (focoHeroRef.current) {
      focoHeroRef.current.target = objetivoHero
    }
    alEstarLogoListo?.()
    return liberarMaterial
  }, [alEstarLogoListo, liberarMaterial, objetivoHero])

  useFrame((estado, rawDt) => {
    if (!grupoRef.current) return
    const dt = Math.min(rawDt, 0.033)
    const p = progresoSuaveRef.current

    // Rotación inicial suave desacelerando de forma continua sin cortes ni tirones
    velAngularRef.current = THREE.MathUtils.damp(velAngularRef.current, 0.38, 1.15, dt)
    anguloRef.current += velAngularRef.current * dt
    const theta = anguloRef.current

    grupoRef.current.rotation.y = theta
    grupoRef.current.rotation.x = Math.sin(estado.clock.elapsedTime * 0.55) * 0.045

    const esFrente = Math.cos(theta) >= 0
    if (frenteRef.current) frenteRef.current.visible = esFrente
    if (reversoRef.current) reversoRef.current.visible = !esFrente

    const desvanecer = 1 - THREE.MathUtils.smoothstep(p, 0.05, 0.18)
    grupoRef.current.visible = desvanecer > 0.01
    const escalaBase = esMovil ? 0.56 : 1.08
    const flotacion = Math.sin(estado.clock.elapsedTime * 0.9) * 0.025
    grupoRef.current.scale.setScalar(escalaBase * (0.86 + 0.14 * desvanecer))
    grupoRef.current.position.y = 1.65 + flotacion + (1 - desvanecer) * 1.1

    if (focoHeroRef.current) {
      focoHeroRef.current.intensity = 22 * desvanecer
    }
  })

  return (
    <>
      <primitive object={objetivoHero} position={[0, 1.65, 2.3]} />
      <spotLight
        ref={focoHeroRef}
        position={[0.6, 3.8, 5.4]}
        angle={0.45}
        penumbra={0.9}
        intensity={22}
        distance={8}
        decay={1.4}
        color="#F8FAFC"
      />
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
    </>
  )
}

function PuertasDoblesEntrada({
  z,
  inicioApertura,
  finApertura,
  progresoSuaveRef,
}: {
  z: number
  inicioApertura: number
  finApertura: number
  progresoSuaveRef: MutableRefObject<number>
}) {
  const hojaIzqRef = useRef<THREE.Group>(null)
  const hojaDerRef = useRef<THREE.Group>(null)

  useFrame(() => {
    const apertura = THREE.MathUtils.smoothstep(progresoSuaveRef.current, inicioApertura, finApertura)
    const angulo = apertura * 1.62
    if (hojaIzqRef.current) hojaIzqRef.current.rotation.y = -angulo
    if (hojaDerRef.current) hojaDerRef.current.rotation.y = angulo
  })

  const altoPuerta = 4.2
  const anchoHoja = 1.55

  return (
    <group position={[0, 0, z]}>
      <mesh position={[-1.82, altoPuerta / 2, 0]}>
        <boxGeometry args={[0.52, altoPuerta + 0.4, 0.75]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[1.82, altoPuerta / 2, 0]}>
        <boxGeometry args={[0.52, altoPuerta + 0.4, 0.75]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[0, altoPuerta + 0.25, 0]}>
        <boxGeometry args={[4.16, 0.52, 0.75]} />
        <meshStandardMaterial color="#141418" roughness={0.58} metalness={0.42} />
      </mesh>
      <mesh position={[-1.56, altoPuerta / 2, 0.38]}>
        <boxGeometry args={[0.03, altoPuerta, 0.04]} />
        <meshStandardMaterial color="#8E929B" roughness={0.25} metalness={0.9} />
      </mesh>
      <mesh position={[1.56, altoPuerta / 2, 0.38]}>
        <boxGeometry args={[0.03, altoPuerta, 0.04]} />
        <meshStandardMaterial color="#8E929B" roughness={0.25} metalness={0.9} />
      </mesh>

      <group ref={hojaIzqRef} position={[-anchoHoja, 0, 0]}>
        <mesh position={[anchoHoja / 2, altoPuerta / 2, 0]}>
          <boxGeometry args={[anchoHoja - 0.015, altoPuerta, 0.14]} />
          <meshPhysicalMaterial color="#111216" roughness={0.42} metalness={0.68} clearcoat={0.25} />
        </mesh>
        <mesh position={[anchoHoja / 2, altoPuerta / 2, 0.08]}>
          <boxGeometry args={[anchoHoja * 0.74, altoPuerta * 0.82, 0.03]} />
          <meshStandardMaterial color="#18191E" roughness={0.48} metalness={0.58} />
        </mesh>
        <mesh position={[anchoHoja - 0.16, 1.55, 0.13]}>
          <boxGeometry args={[0.035, 1.15, 0.05]} />
          <meshStandardMaterial color="#A8ACB5" roughness={0.22} metalness={0.92} />
        </mesh>
      </group>

      <group ref={hojaDerRef} position={[anchoHoja, 0, 0]}>
        <mesh position={[-anchoHoja / 2, altoPuerta / 2, 0]}>
          <boxGeometry args={[anchoHoja - 0.015, altoPuerta, 0.14]} />
          <meshPhysicalMaterial color="#111216" roughness={0.42} metalness={0.68} clearcoat={0.25} />
        </mesh>
        <mesh position={[-anchoHoja / 2, altoPuerta / 2, 0.08]}>
          <boxGeometry args={[anchoHoja * 0.74, altoPuerta * 0.82, 0.03]} />
          <meshStandardMaterial color="#18191E" roughness={0.48} metalness={0.58} />
        </mesh>
        <mesh position={[-anchoHoja + 0.16, 1.55, 0.13]}>
          <boxGeometry args={[0.035, 1.15, 0.05]} />
          <meshStandardMaterial color="#A8ACB5" roughness={0.22} metalness={0.92} />
        </mesh>
      </group>
    </group>
  )
}

function PrendaInteractivaGaleria({
  prenda,
  posicionBase,
  rotacionBaseY,
  escalaBase,
  resaltada,
  algunaResaltada,
  puedeInteractuar,
  progresoSuaveRef,
  alPasarCursor,
  alSeleccionar,
}: {
  prenda: PrendaCatalogo
  posicionBase: [number, number, number]
  rotacionBaseY: number
  escalaBase: number
  resaltada: boolean
  algunaResaltada: boolean
  puedeInteractuar: boolean
  progresoSuaveRef: MutableRefObject<number>
  alPasarCursor: (p: PrendaCatalogo | null) => void
  alSeleccionar: (p: PrendaCatalogo) => void
}) {
  const gltf = useGLTF(prenda.modelo, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
  const grupoRef = useRef<THREE.Group>(null)
  const barraLuzRef = useRef<THREE.Mesh>(null)
  const rebotePisoRef = useRef<THREE.Mesh>(null)
  const luzReboteRef = useRef<THREE.PointLight>(null)
  const focoAscendenteRef = useRef<THREE.SpotLight>(null)
  const objetivoFoco = useMemo(() => new THREE.Object3D(), [])
  const texBrillo = useMemo(() => obtenerTexturaBrilloLineal(), [])

  useEffect(() => {
    if (focoAscendenteRef.current) {
      focoAscendenteRef.current.target = objetivoFoco
    }
  }, [objetivoFoco])

  const normalizado = useMemo(() => {
    const clon = gltf.scene.clone(true)
    const caja = new THREE.Box3().setFromObject(clon)
    const tam = new THREE.Vector3()
    const centro = new THREE.Vector3()
    caja.getSize(tam)
    caja.getCenter(centro)
    const maxDim = Math.max(tam.x, tam.y, tam.z, 0.001)
    const esc = escalaBase / maxDim
    clon.position.set(-centro.x * esc, -centro.y * esc, -centro.z * esc)
    clon.scale.setScalar(esc)
    return clon
  }, [gltf.scene, escalaBase])

  useEffect(() => {
    normalizado.traverse((hijo) => {
      if ((hijo as THREE.Mesh).isMesh) {
        ;(hijo as THREE.Mesh).raycast = puedeInteractuar
          ? THREE.Mesh.prototype.raycast
          : RAYCAST_NULO
      }
    })
  }, [normalizado, puedeInteractuar])

  useFrame((estado, rawDt) => {
    if (!grupoRef.current) return
    const dt = Math.min(rawDt, 0.033)
    const t = estado.clock.elapsedTime
    const desbloqueada = puedeInteractuar && progresoSuaveRef.current >= UMBRAL_PASO_PUERTA
    const activaResaltada = desbloqueada && resaltada
    const activaAlguna = desbloqueada && algunaResaltada

    const giroInterno = posicionBase[0] === 0 ? 0 : posicionBase[0] < 0 ? 0.65 : -0.65
    const objX = posicionBase[0] + (activaResaltada ? giroInterno : 0)
    const objY =
      posicionBase[1] +
      (activaResaltada ? 0.2 : 0) +
      Math.sin(t * 1.1 + posicionBase[2] * 0.3) * 0.035
    const objZ = posicionBase[2] + (activaResaltada ? 0.95 : 0)
    const escalaObj = activaResaltada ? 1.24 : activaAlguna ? 0.92 : 1.0
    const rotObjY = activaResaltada
      ? rotacionBaseY * 0.2 + Math.sin(t * 0.9) * 0.14
      : rotacionBaseY

    grupoRef.current.position.x = THREE.MathUtils.damp(grupoRef.current.position.x, objX, 6.5, dt)
    grupoRef.current.position.y = THREE.MathUtils.damp(grupoRef.current.position.y, objY, 6.5, dt)
    grupoRef.current.position.z = THREE.MathUtils.damp(grupoRef.current.position.z, objZ, 6.5, dt)
    grupoRef.current.rotation.y = THREE.MathUtils.damp(grupoRef.current.rotation.y, rotObjY, 5.5, dt)
    const esc = THREE.MathUtils.damp(grupoRef.current.scale.x, escalaObj, 6.5, dt)
    grupoRef.current.scale.setScalar(esc)

    if (barraLuzRef.current) {
      const mat = barraLuzRef.current.material as THREE.MeshStandardMaterial
      mat.emissiveIntensity = THREE.MathUtils.damp(
        mat.emissiveIntensity,
        activaResaltada ? 2.6 : 1.6,
        6,
        dt,
      )
    }
    if (rebotePisoRef.current) {
      const mat = rebotePisoRef.current.material as THREE.MeshBasicMaterial
      mat.opacity = THREE.MathUtils.damp(mat.opacity, activaResaltada ? 0.48 : 0.24, 6, dt)
    }
    if (luzReboteRef.current) {
      luzReboteRef.current.intensity = THREE.MathUtils.damp(
        luzReboteRef.current.intensity,
        activaResaltada ? 5.2 : 2.6,
        6,
        dt,
      )
    }
    if (focoAscendenteRef.current) {
      focoAscendenteRef.current.intensity = THREE.MathUtils.damp(
        focoAscendenteRef.current.intensity,
        activaResaltada ? 44 : 23,
        6,
        dt,
      )
    }
  })

  const anchoBarra = escalaBase * 0.68

  return (
    <group position={[0, 0, 0]}>
      <group position={[posicionBase[0], 0, posicionBase[2]]} rotation={[0, rotacionBaseY, 0]}>
        <mesh position={[0, 0.016, 0]}>
          <boxGeometry args={[anchoBarra + 0.08, 0.032, 0.12]} />
          <meshStandardMaterial color="#111216" roughness={0.42} metalness={0.55} />
        </mesh>
        <mesh ref={barraLuzRef} position={[0, 0.036, 0]}>
          <boxGeometry args={[anchoBarra, 0.012, 0.068]} />
          <meshStandardMaterial
            color="#FFFFFF"
            emissive="#F4F7FB"
            emissiveIntensity={1.6}
            roughness={0.22}
          />
        </mesh>

        {texBrillo && (
          <mesh ref={rebotePisoRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0.06]}>
            <planeGeometry args={[anchoBarra * 1.85, 1.25]} />
            <meshBasicMaterial
              map={texBrillo}
              transparent
              opacity={0.24}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        )}

        <pointLight
          ref={luzReboteRef}
          position={[0, 0.24, 0.14]}
          color="#F2F6FC"
          intensity={2.6}
          distance={3.6}
          decay={2.1}
        />

        <primitive object={objetivoFoco} position={[0, 1.85, 0]} />
        <spotLight
          ref={focoAscendenteRef}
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
        ref={grupoRef}
        position={posicionBase}
        rotation={[0, rotacionBaseY, 0]}
        onPointerOver={
          puedeInteractuar
            ? (e) => {
                if (progresoSuaveRef.current < UMBRAL_PASO_PUERTA) return
                e.stopPropagation()
                document.body.style.cursor = 'pointer'
                alPasarCursor(prenda)
              }
            : undefined
        }
        onPointerMove={
          puedeInteractuar
            ? (e) => {
                if (progresoSuaveRef.current < UMBRAL_PASO_PUERTA) return
                e.stopPropagation()
                document.body.style.cursor = 'pointer'
                alPasarCursor(prenda)
              }
            : undefined
        }
        onPointerOut={
          puedeInteractuar
            ? (e) => {
                e.stopPropagation()
                document.body.style.cursor = 'auto'
                alPasarCursor(null)
              }
            : undefined
        }
        onClick={
          puedeInteractuar
            ? (e) => {
                if (progresoSuaveRef.current < UMBRAL_PASO_PUERTA) return
                e.stopPropagation()
                alSeleccionar(prenda)
              }
            : undefined
        }
      >
        <Center>
          <primitive object={normalizado} />
        </Center>
      </group>
    </group>
  )
}

function ControladorCoreografia({
  progresoRef,
  progresoSuaveRef,
  esMovil,
  pulsoPortal = 0,
  pulsoSobresalto = 0,
  comandoBucleRef,
  bucleActivoRef,
  alEntrarJuego,
}: {
  progresoRef: MutableRefObject<number>
  progresoSuaveRef: MutableRefObject<number>
  esMovil: boolean
  pulsoPortal?: number
  pulsoSobresalto?: number
  comandoBucleRef: MutableRefObject<'catalogo' | 'juego' | 'sobresalto' | null>
  bucleActivoRef: MutableRefObject<boolean>
  alEntrarJuego: () => void
}) {
  const { camera, scene, size } = useThree()
  const focoRef = useRef<THREE.SpotLight>(null)
  const ambienteRef = useRef<THREE.AmbientLight>(null)
  const dirClaveRef = useRef<THREE.DirectionalLight>(null)
  const dirRellenoRef = useRef<THREE.DirectionalLight>(null)
  const relojInicioRef = useRef(0)
  const niebla = useMemo(() => new THREE.FogExp2('#08080A', 0.24), [])

  const puertaX = esMovil ? 1.32 : 2.68
  const zOrigenInicial = esMovil ? 8.2 : 7.3

  const animRef = useRef({
    modo: 'reposo' as 'reposo' | 'catalogo' | 'juego' | 'sobresalto',
    t: 0,
    inicioX: 0,
    inicioY: 1.56,
    inicioZ: -48.6,
    inicioVistaX: 0,
    inicioVistaY: 1.94,
  })

  useEffect(() => {
    if (pulsoSobresalto > 0 && animRef.current.modo === 'reposo') {
      comandoBucleRef.current = 'sobresalto'
    }
  }, [pulsoSobresalto, comandoBucleRef])

  useEffect(() => {
    if (pulsoPortal > 0) {
      animRef.current.modo = 'reposo'
      bucleActivoRef.current = false
      comandoBucleRef.current = null
      progresoSuaveRef.current = THREE.MathUtils.clamp(progresoRef.current, 0, 1)
    }
  }, [pulsoPortal, progresoRef, progresoSuaveRef, bucleActivoRef, comandoBucleRef])

  useEffect(() => {
    scene.background = FONDO_OBSIDIANA
    scene.fog = niebla
  }, [scene, niebla])

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera
    persp.fov = size.width < size.height || esMovil ? 46 : 36
    persp.updateProjectionMatrix()
  }, [camera, size.width, size.height, esMovil])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.033)

    if (comandoBucleRef.current && animRef.current.modo === 'reposo') {
      const cmd = comandoBucleRef.current
      comandoBucleRef.current = null
      bucleActivoRef.current = true
      const pAct = progresoSuaveRef.current
      const elevacionFinal = THREE.MathUtils.smoothstep(pAct, 0.84, 1.0)
      animRef.current = {
        modo: cmd,
        t: 0,
        inicioX: camera.position.x,
        inicioY: camera.position.y,
        inicioZ: camera.position.z,
        inicioVistaX: 0,
        inicioVistaY: THREE.MathUtils.lerp(1.46, 1.94, elevacionFinal),
      }
    }

    if (animRef.current.modo === 'sobresalto') {
      animRef.current.t = Math.min(1, animRef.current.t + dt / 0.72)
      const t = animRef.current.t
      const e = t * t * (3 - 2 * t)
      const camX = THREE.MathUtils.lerp(animRef.current.inicioX, 0, THREE.MathUtils.smoothstep(t, 0, 0.45))
      const camZ = THREE.MathUtils.lerp(animRef.current.inicioZ, -66.5, e)
      const lookX = THREE.MathUtils.lerp(animRef.current.inicioVistaX, 0, THREE.MathUtils.smoothstep(t, 0, 0.4))
      const lookY = THREE.MathUtils.lerp(animRef.current.inicioVistaY, 1.56, e)

      camera.position.set(camX, 1.56, camZ)
      camera.lookAt(lookX, lookY, camZ - 6.5)
      return
    }

    if (animRef.current.modo === 'catalogo') {
      animRef.current.t = Math.min(1, animRef.current.t + dt / 0.55)
      const t = animRef.current.t
      const e = t * t * (3 - 2 * t)
      const camX = THREE.MathUtils.lerp(animRef.current.inicioX, puertaX, THREE.MathUtils.smoothstep(t, 0, 0.72))
      const camZ = THREE.MathUtils.lerp(animRef.current.inicioZ, -60.5, e)
      const lookX = THREE.MathUtils.lerp(animRef.current.inicioVistaX, puertaX, THREE.MathUtils.smoothstep(t, 0, 0.6))
      const lookY = THREE.MathUtils.lerp(animRef.current.inicioVistaY, 1.56, e)

      camera.position.set(camX, 1.56, camZ)
      camera.lookAt(lookX, lookY, camZ - 6.5)
      return
    }

    if (animRef.current.modo === 'juego') {
      animRef.current.t = Math.min(1, animRef.current.t + dt / 0.58)
      const t = animRef.current.t
      const e = t * t * (3 - 2 * t)
      const objX = -puertaX
      const camX = THREE.MathUtils.lerp(animRef.current.inicioX, objX, THREE.MathUtils.smoothstep(t, 0, 0.72))
      const camZ = THREE.MathUtils.lerp(animRef.current.inicioZ, -63.4, e)
      const lookX = THREE.MathUtils.lerp(animRef.current.inicioVistaX, objX, THREE.MathUtils.smoothstep(t, 0, 0.6))
      const lookY = THREE.MathUtils.lerp(animRef.current.inicioVistaY, 1.56, e)

      camera.position.set(camX, 1.56, camZ)
      camera.lookAt(lookX, lookY, camZ - 6.5)

      if (t >= 1) {
        animRef.current.modo = 'reposo'
        bucleActivoRef.current = false
        alEntrarJuego()
      }
      return
    }

    const pObj = THREE.MathUtils.clamp(progresoRef.current, 0, 1)
    const pSig = THREE.MathUtils.damp(progresoSuaveRef.current, pObj, 8.0, dt)
    const pasoAcotado = THREE.MathUtils.clamp(pSig - progresoSuaveRef.current, -0.045, 0.045)
    const p = THREE.MathUtils.clamp(progresoSuaveRef.current + pasoAcotado, 0, 1)
    progresoSuaveRef.current = p

    const zFin = esMovil ? -47.4 : -48.6
    const targetZ = THREE.MathUtils.lerp(zOrigenInicial, zFin, p)
    const elevFinal = THREE.MathUtils.smoothstep(p, 0.84, 1.0)
    const lookY = THREE.MathUtils.lerp(1.46, 1.94, elevFinal)

    camera.position.set(0, 1.56, targetZ)
    camera.lookAt(0, lookY, targetZ - 6.5)

    relojInicioRef.current += dt
    const revelacionInicio = THREE.MathUtils.smoothstep(relojInicioRef.current, 0.35, 2.85)
    const revelacionScroll = THREE.MathUtils.smoothstep(p, 0.0, 0.08)
    const revelar = Math.max(revelacionInicio, revelacionScroll)

    if (ambienteRef.current) ambienteRef.current.intensity = THREE.MathUtils.lerp(0.08, 0.28, revelar)
    if (dirClaveRef.current) dirClaveRef.current.intensity = THREE.MathUtils.lerp(0.16, 0.55, revelar)
    if (dirRellenoRef.current) dirRellenoRef.current.intensity = THREE.MathUtils.lerp(0.12, 0.4, revelar)
    if (focoRef.current) {
      const focoObj = THREE.MathUtils.lerp(28, 6, THREE.MathUtils.smoothstep(p, 0.08, 0.3))
      focoRef.current.intensity = focoObj * revelar
    }
    const nieblaBase = THREE.MathUtils.lerp(0.044, 0.018, THREE.MathUtils.smoothstep(p, 0.08, 0.95))
    niebla.density = THREE.MathUtils.lerp(0.115, nieblaBase, revelar)
  })

  return (
    <>
      <ambientLight ref={ambienteRef} intensity={0.06} color="#F4F5F7" />
      <directionalLight ref={dirClaveRef} position={[4, 7, 5]} intensity={0.14} color="#FFFFFF" />
      <directionalLight ref={dirRellenoRef} position={[-4, 6, 5]} intensity={0.1} color="#E6ECF5" />
      <spotLight
        ref={focoRef}
        position={[0, 5.6, 3.2]}
        angle={0.46}
        penumbra={0.92}
        intensity={0}
        distance={16}
        color="#FFFFFF"
      />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -48]} receiveShadow>
        <planeGeometry args={[64, 160]} />
        <meshStandardMaterial color={PISO_OBSIDIANA} roughness={0.46} metalness={0.18} />
      </mesh>
    </>
  )
}

function ContenidoMundoGaleria({
  progresoRef,
  pulsoPortal = 0,
  pulsoSobresalto = 0,
  idPrendaActiva,
  indiceCentroTrio,
  esMovil,
  puedeInteractuar,
  alPasarCursorPrenda,
  alSeleccionarPrenda,
  alEntrarJuego,
  alEntrarCatalogo,
  alEstarLogoListo,
}: PropiedadesEscenaGaleria) {
  const progresoSuaveRef = useRef(0)
  const comandoBucleRef = useRef<'catalogo' | 'juego' | 'sobresalto' | null>(null)
  const bucleActivoRef = useRef(false)
  const [interiorListo, setInteriorListo] = useState(false)
  const prendaIzq = PRENDAS[(indiceCentroTrio - 1 + PRENDAS.length) % PRENDAS.length]
  const prendaCentro = PRENDAS[indiceCentroTrio % PRENDAS.length]
  const prendaDer = PRENDAS[(indiceCentroTrio + 1) % PRENDAS.length]

  const ladoX = esMovil ? 1.48 : 2.15
  const trioX = esMovil ? 1.52 : 2.1

  // Montar exhibidores interiores tras asentarse la intro (o al hacer scroll) para arranque instantáneo
  useEffect(() => {
    const activar = () => setInteriorListo(true)
    const idTimer = window.setTimeout(activar, 950)
    window.addEventListener('scroll', activar, { once: true, passive: true })
    return () => {
      window.clearTimeout(idTimer)
      window.removeEventListener('scroll', activar)
    }
  }, [])

  // Precarga escalonada tras asentarse la intro para evitar tirones durante el giro inicial
  useEffect(() => {
    const temporizadores: number[] = []
    for (let i = 0; i < PRENDAS.length; i += 6) {
      const lote = PRENDAS.slice(i, i + 6)
      const id = window.setTimeout(() => {
        lote.forEach((g) => {
          useGLTF.preload(g.modelo, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
        })
      }, 2600 + (i / 6) * 380)
      temporizadores.push(id)
    }
    return () => temporizadores.forEach((id) => window.clearTimeout(id))
  }, [])

  return (
    <>
      {esMovil ? (
        <>
          <ambientLight intensity={0.62} color="#FFF4E6" />
          <hemisphereLight args={['#EDE5D9', '#141418', 0.45]} />
        </>
      ) : (
        <Suspense fallback={null}>
          <Environment preset="studio" environmentIntensity={0.34} />
        </Suspense>
      )}
      <ControladorCoreografia
        progresoRef={progresoRef}
        progresoSuaveRef={progresoSuaveRef}
        esMovil={esMovil}
        pulsoPortal={pulsoPortal}
        pulsoSobresalto={pulsoSobresalto}
        comandoBucleRef={comandoBucleRef}
        bucleActivoRef={bucleActivoRef}
        alEntrarJuego={alEntrarJuego}
      />

      {!esMovil && (
        <Sparkles
          count={65}
          scale={[10, 4.5, 14]}
          position={[0, 2.0, 2.0]}
          size={1.4}
          speed={0.18}
          opacity={0.4}
          color="#D4D4D8"
        />
      )}

      <Suspense fallback={null}>
        <LogoPrincipalHero
          progresoSuaveRef={progresoSuaveRef}
          esMovil={esMovil}
          alEstarLogoListo={alEstarLogoListo}
        />
      </Suspense>

      <PuertasDoblesEntrada z={0} inicioApertura={0.03} finApertura={0.22} progresoSuaveRef={progresoSuaveRef} />

      {interiorListo && (
      <>
      <Suspense fallback={null}>
        {EXHIBIDORES_LATERALES.map((slot) => {
          const prod = PRENDAS[slot.idxPrenda]
          return (
            <PrendaInteractivaGaleria
              key={`lado-${prod.id}`}
              prenda={prod}
              posicionBase={[slot.lado * ladoX, 1.48, slot.z]}
              rotacionBaseY={slot.lado === -1 ? 0.42 : -0.42}
              escalaBase={esMovil ? 1.38 : 1.68}
              resaltada={idPrendaActiva === prod.id}
              algunaResaltada={Boolean(idPrendaActiva)}
              puedeInteractuar={puedeInteractuar}
              progresoSuaveRef={progresoSuaveRef}
              alPasarCursor={alPasarCursorPrenda}
              alSeleccionar={alSeleccionarPrenda}
            />
          )
        })}
      </Suspense>

      <Suspense fallback={null}>
        <PrendaInteractivaGaleria
          key={`trio-i-${prendaIzq.id}`}
          prenda={prendaIzq}
          posicionBase={[-trioX, 1.48, -45.8]}
          rotacionBaseY={0.24}
          escalaBase={esMovil ? 1.32 : 1.58}
          resaltada={idPrendaActiva === prendaIzq.id}
          algunaResaltada={Boolean(idPrendaActiva)}
          puedeInteractuar={puedeInteractuar}
          progresoSuaveRef={progresoSuaveRef}
          alPasarCursor={alPasarCursorPrenda}
          alSeleccionar={alSeleccionarPrenda}
        />
        <PrendaInteractivaGaleria
          key={`trio-c-${prendaCentro.id}`}
          prenda={prendaCentro}
          posicionBase={[0, 1.56, -45.0]}
          rotacionBaseY={0}
          escalaBase={esMovil ? 1.48 : 1.78}
          resaltada={idPrendaActiva === prendaCentro.id}
          algunaResaltada={Boolean(idPrendaActiva)}
          puedeInteractuar={puedeInteractuar}
          progresoSuaveRef={progresoSuaveRef}
          alPasarCursor={alPasarCursorPrenda}
          alSeleccionar={alSeleccionarPrenda}
        />
        <PrendaInteractivaGaleria
          key={`trio-d-${prendaDer.id}`}
          prenda={prendaDer}
          posicionBase={[trioX, 1.48, -45.8]}
          rotacionBaseY={-0.24}
          escalaBase={esMovil ? 1.32 : 1.58}
          resaltada={idPrendaActiva === prendaDer.id}
          algunaResaltada={Boolean(idPrendaActiva)}
          puedeInteractuar={puedeInteractuar}
          progresoSuaveRef={progresoSuaveRef}
          alPasarCursor={alPasarCursorPrenda}
          alSeleccionar={alSeleccionarPrenda}
        />
      </Suspense>

      {!esMovil && (
        <ContactShadows frames={1} position={[0, 0.01, -45.4]} opacity={0.35} scale={10} blur={2.5} far={3.5} color="#000000" />
      )}

      <PuertaFinalRuta
        etiqueta="JUGAR"
        posicion={[esMovil ? -1.32 : -2.68, 0, -62.5]}
        escala={esMovil ? 0.6 : 0.9}
        progresoSuaveRef={progresoSuaveRef}
        deshabilitadaRef={bucleActivoRef}
        alActivar={() => {
          comandoBucleRef.current = 'juego'
        }}
      />
      <PuertaFinalRuta
        etiqueta="CATÁLOGO"
        posicion={[esMovil ? 1.32 : 2.68, 0, -62.5]}
        escala={esMovil ? 0.6 : 0.9}
        progresoSuaveRef={progresoSuaveRef}
        deshabilitadaRef={bucleActivoRef}
        alActivar={() => {
          comandoBucleRef.current = 'catalogo'
          alEntrarCatalogo()
        }}
      />
      </>
      )}
    </>
  )
}

/** Lienzo principal de la galería 3D en eje Z (`#inicio`). */
export default function EscenaGaleriaPrincipal(props: PropiedadesEscenaGaleria) {
  return (
    <div className="fixed inset-0 z-0 touch-none">
      <Canvas
        shadows={!props.esMovil}
        dpr={props.esMovil ? 0.78 : [1, 1.5]}
        camera={{
          position: [0, 1.56, props.esMovil ? 8.2 : 7.3],
          fov: props.esMovil ? 46 : 36,
          near: 0.1,
          far: props.esMovil ? 75 : 110,
        }}
        gl={{
          antialias: !props.esMovil,
          powerPreference: 'high-performance',
          precision: props.esMovil ? 'mediump' : 'highp',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
      >
        <ContenidoMundoGaleria {...props} />
      </Canvas>
    </div>
  )
}
