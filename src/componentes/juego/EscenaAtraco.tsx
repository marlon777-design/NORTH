/**
 * @file EscenaAtraco.tsx
 * @description Escena 3D en primera persona del modo de sigilo ("Atraco Nocturno en NORTH").
 * Incluye calle exterior con fachada iluminada y puertas automáticas, showroom amplio,
 * manos articuladas con reloj inteligente, coberturas de mármol, escáneres, terminal de sabotaje,
 * IA policial de 4 estados (patrulla, alerta, persecución, noqueado) y golpe sigiloso por la espalda.
 */

import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  Center,
  Environment,
  Lightformer,
  MeshReflectorMaterial,
  Sparkles,
  useGLTF,
} from '@react-three/drei'
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from 'react'
import * as THREE from 'three'
import { MeshoptDecoder } from 'meshoptimizer'
import { PRENDAS, type PrendaCatalogo } from '../../datos/catalogoNorth'

/** Estilo arquitectónico del exhibidor dentro de la boutique. */
export type EstiloExhibidor = 'arco' | 'vitrina' | 'pedestal'

/** Ubicación de una prenda sustraíble en la tienda. */
export interface PuestoBotin {
  id: string
  prenda: PrendaCatalogo
  x: number
  z: number
  rotY: number
  estilo: EstiloExhibidor
}

/** Bloque arquitectónico sólido que sirve como cobertura visual ante la policía. */
export interface BloqueCobertura {
  x: number
  z: number
  ancho: number
  fondo: number
  alto: number
  cubreDePie: boolean
  etiqueta: string
}

/** Estado táctico individual de cada policía patrullando la tienda. */
export type EstadoPolicia = 'patrulla' | 'alerta' | 'persecucion' | 'noqueado'

/** Motivo de finalización de una ronda. */
export type MotivoFinRonda = 'escapado' | 'policia' | 'escaner' | 'tiempo'

/** Instantánea sincronizada a 60fps para el mini-radar SVG sin causar re-renders en React. */
export interface InstantaneaRadar {
  px: number
  pz: number
  yaw: number
  segundosSabotaje: number
  sospecha: number
  agachado: boolean
  exterior: boolean
  camaras: { x: number; z: number; r: number }[]
  laseres: { z: number; minX: number; maxX: number }[]
  policias: { x: number; z: number; yaw: number; estado: EstadoPolicia }[]
  anguloRotor: number
}

/** Estado mutable de entradas de teclado, ratón, rueda, joystick y acciones táctiles. */
export interface EstadoEntradaAtraco {
  adelante: boolean
  atras: boolean
  izquierda: boolean
  derecha: boolean
  girarIzquierda: boolean
  girarDerecha: boolean
  correr: boolean
  agacharse: boolean
  interactuar: boolean
  disparoGiro180: number
  disparoGolpe: number
  impulsoRueda: number
  joyX: number
  joyY: number
  deltaVistaX: number
  deltaVistaY: number
}

/** Elemento interactuable cercano al jugador para mostrar en el indicador central. */
export type InteraccionCercana =
  | { tipo: 'prenda'; prenda: PrendaCatalogo }
  | { tipo: 'sabotaje'; enfriamiento: number; activo: boolean }
  | { tipo: 'policia'; indice: number }
  | null

interface PropiedadesEscenaAtraco {
  idRonda: number
  jugando: boolean
  entradaRef: MutableRefObject<EstadoEntradaAtraco>
  anilloProgresoRef: MutableRefObject<SVGCircleElement | null>
  radarRef: MutableRefObject<InstantaneaRadar>
  botinSetRef: MutableRefObject<Set<string>>
  idsRecolectados: string[]
  idObjetivo: string | null
  sabotajeRestante: number
  enfriamientoSabotaje: number
  alCambiarCercano: (cercano: InteraccionCercana) => void
  alCompletarRobo: (prenda: PrendaCatalogo) => void
  alActivarSabotaje: () => void
  alGolpearPolicia: () => void
  alActualizarSabotaje: (restante: number, enfriamiento: number) => void
  alActualizarTiempo: (segundosRestantes: number) => void
  alActualizarSigilo: (sospecha: number, agachado: boolean, exterior: boolean) => void
  alTerminarRonda: (motivo: MotivoFinRonda) => void
}

// 16 prendas exclusivas distribuidas con pasillos amplios (3.4m - 4.2m)
const ESPECIFICACION_BOTIN: {
  idx: number
  x: number
  z: number
  rotY: number
  estilo: EstiloExhibidor
}[] = [
  { idx: 0, x: -6.9, z: 6.2, rotY: 0.45, estilo: 'arco' },
  { idx: 16, x: 6.9, z: 6.2, rotY: -0.45, estilo: 'arco' },
  { idx: 1, x: -7.6, z: 0.4, rotY: 0.42, estilo: 'vitrina' },
  { idx: 5, x: 7.6, z: 0.4, rotY: -0.42, estilo: 'vitrina' },
  { idx: 20, x: -7.0, z: -5.6, rotY: 0.4, estilo: 'arco' },
  { idx: 18, x: 7.0, z: -5.6, rotY: -0.4, estilo: 'arco' },
  { idx: 24, x: 0.0, z: -7.0, rotY: 0.0, estilo: 'pedestal' },
  { idx: 23, x: -7.6, z: -11.4, rotY: 0.36, estilo: 'vitrina' },
  { idx: 17, x: 7.6, z: -11.4, rotY: -0.36, estilo: 'vitrina' },
  { idx: 26, x: -7.0, z: -17.0, rotY: 0.4, estilo: 'arco' },
  { idx: 28, x: 7.0, z: -17.0, rotY: -0.4, estilo: 'arco' },
  { idx: 29, x: 0.0, z: -18.4, rotY: 0.0, estilo: 'pedestal' },
  { idx: 25, x: -6.4, z: -22.8, rotY: 0.34, estilo: 'pedestal' },
  { idx: 19, x: 6.4, z: -22.8, rotY: -0.34, estilo: 'pedestal' },
  { idx: 11, x: -3.2, z: -25.4, rotY: 0.22, estilo: 'arco' },
  { idx: 27, x: 3.2, z: -25.4, rotY: -0.22, estilo: 'arco' },
]

export const PUESTOS_BOTIN: PuestoBotin[] = ESPECIFICACION_BOTIN.map((s) => ({
  id: PRENDAS[s.idx].id,
  prenda: PRENDAS[s.idx],
  x: s.x,
  z: s.z,
  rotY: s.rotY,
  estilo: s.estilo,
}))

/** Pilares cilíndricos estructurales que bloquean la visión policial. */
export const PILARES_COBERTURA: { x: number; z: number }[] = [
  { x: -3.85, z: 5.4 },
  { x: 3.85, z: 5.4 },
  { x: -3.85, z: -3.8 },
  { x: 3.85, z: -3.8 },
  { x: -3.85, z: -12.8 },
  { x: 3.85, z: -12.8 },
  { x: -3.85, z: -21.6 },
  { x: 3.85, z: -21.6 },
]

/** Mostradores bajos (cubren al agacharse) y monolitos altos de mármol para esconderse. */
export const CUBIERTAS_SIGILO: BloqueCobertura[] = [
  { x: -2.0, z: 7.4, ancho: 2.1, fondo: 0.68, alto: 1.28, cubreDePie: false, etiqueta: 'Mostrador Acceso' },
  { x: 2.1, z: 1.2, ancho: 2.1, fondo: 0.68, alto: 1.95, cubreDePie: true, etiqueta: 'Monolito Mármol' },
  { x: -2.1, z: -9.6, ancho: 2.1, fondo: 0.68, alto: 1.28, cubreDePie: false, etiqueta: 'Isla Central' },
  { x: 2.1, z: -15.6, ancho: 2.1, fondo: 0.68, alto: 1.95, cubreDePie: true, etiqueta: 'Muro VIP' },
]

export const POSICION_SABOTAJE = { x: -8.9, z: -14.2 }
export const APARICION_EXTERIOR = { x: 0, z: 17.6 }
export const FACHADA_Z = 11.0
export const SEMIANCHO_PUERTA = 1.85

export const LIMITE_X_ARENA = 9.75
const LIMITE_Z_FONDO = -28.0
export const LIMITE_Z_CALLE = 20.6
const RADIO_JUGADOR = 0.4
const RADIO_ROBO = 2.6
const TIEMPO_ROBO_SEG = 1.0
const TIEMPO_SABOTAJE_SEG = 0.85
const DURACION_SABOTAJE_SEG = 7.0
const DURACION_NOQUEO_SEG = 18.0
const DURACION_RONDA_SEG = 75

interface BarreraLaser {
  zBase: number
  zAmp: number
  frec: number
  fase: number
  minX: number
  maxX: number
}

const BARRERAS_LASER: BarreraLaser[] = [
  { zBase: -1.6, zAmp: 1.75, frec: 1.0, fase: 0.0, minX: -3.35, maxX: 3.35 },
  { zBase: -13.4, zAmp: 1.75, frec: 1.15, fase: 1.6, minX: -3.35, maxX: 3.35 },
  { zBase: -23.6, zAmp: 1.25, frec: 1.25, fase: 2.9, minX: -3.35, maxX: 3.35 },
]

interface BarridoCamara {
  anclajeX: number
  anclajeZ: number
  baseX: number
  baseZ: number
  amplitudX: number
  amplitudZ: number
  velocidad: number
  fase: number
  radio: number
}

const BARRIDOS_CAMARA: BarridoCamara[] = [
  { anclajeX: -9.8, anclajeZ: -2.4, baseX: -5.0, baseZ: -2.4, amplitudX: 2.2, amplitudZ: 2.4, velocidad: 0.85, fase: 0.0, radio: 1.55 },
  { anclajeX: 9.8, anclajeZ: -8.6, baseX: 5.0, baseZ: -8.6, amplitudX: 2.2, amplitudZ: 2.4, velocidad: 0.92, fase: 1.9, radio: 1.55 },
  { anclajeX: -9.8, anclajeZ: -19.2, baseX: -4.6, baseZ: -19.2, amplitudX: 2.4, amplitudZ: 2.0, velocidad: 1.0, fase: 3.4, radio: 1.55 },
]

interface RutaPatrullaPolicia {
  puntos: [number, number][]
  velocidadPatrulla: number
  rangoVision: number
  cosMedioAngulo: number
}

const RUTAS_POLICIA: RutaPatrullaPolicia[] = [
  {
    puntos: [
      [-4.8, 3.4],
      [-4.8, 8.6],
      [4.8, 8.6],
      [4.8, 3.4],
    ],
    velocidadPatrulla: 2.05,
    rangoVision: 5.5,
    cosMedioAngulo: 0.82,
  },
  {
    puntos: [
      [4.9, -2.0],
      [4.9, -11.4],
      [-4.9, -11.4],
      [-4.9, -2.0],
    ],
    velocidadPatrulla: 2.25,
    rangoVision: 5.7,
    cosMedioAngulo: 0.82,
  },
  {
    puntos: [
      [-4.9, -14.8],
      [-4.9, -24.0],
      [4.9, -24.0],
      [4.9, -14.8],
    ],
    velocidadPatrulla: 2.35,
    rangoVision: 5.7,
    cosMedioAngulo: 0.82,
  },
]

const ROTOR_CENTRAL = { x: 0, z: -18.4, largo: 4.5, velocidad: 0.56 }

interface PoliciaEnVivo {
  x: number
  z: number
  yaw: number
  indicePunto: number
  estado: EstadoPolicia
  objetivoX: number
  objetivoZ: number
  pausaRestante: number
  alertaTimer: number
  noqueoRestante: number
  fasePaso: number
}

function crearTexturaLetrero(
  texto: string,
  color: string,
  resplandor: string,
  fuente = '600 68px "Cormorant Garamond", Georgia, serif',
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const lienzo = document.createElement('canvas')
  lienzo.width = 512
  lienzo.height = 128
  const ctx = lienzo.getContext('2d')
  if (!ctx) return null
  ctx.clearRect(0, 0, lienzo.width, lienzo.height)
  ctx.font = fuente
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = resplandor
  ctx.shadowBlur = 22
  ctx.fillStyle = color
  ctx.fillText(texto, 256, 66)
  const tex = new THREE.CanvasTexture(lienzo)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Normaliza un ángulo al rango [-PI, PI] para rotaciones suaves de IA. */
function normalizarAngulo(a: number): number {
  let r = (a + Math.PI) % (Math.PI * 2)
  if (r < 0) r += Math.PI * 2
  return r - Math.PI
}

function girarHaciaYaw(actual: number, objetivo: number, tasa: number, dt: number): number {
  const diff = normalizarAngulo(objetivo - actual)
  return normalizarAngulo(actual + diff * Math.min(1, tasa * dt))
}

function segmentoIntersectaCirculo(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  r: number,
): boolean {
  const vx = bx - ax
  const vz = bz - az
  const lenSq = vx * vx + vz * vz
  if (lenSq < 1e-6) return Math.hypot(cx - ax, cz - az) < r
  const t = Math.max(0, Math.min(1, ((cx - ax) * vx + (cz - az) * vz) / lenSq))
  return Math.hypot(cx - (ax + t * vx), cz - (az + t * vz)) < r
}

function segmentoIntersectaAABB(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): boolean {
  let t0 = 0
  let t1 = 1
  const dx = bx - ax
  const dz = bz - az
  const pruebas: [number, number][] = [
    [-dx, ax - minX],
    [dx, maxX - ax],
    [-dz, az - minZ],
    [dz, maxZ - az],
  ]
  for (const [p, q] of pruebas) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false
    } else {
      const r = q / p
      if (p < 0) {
        if (r > t1) return false
        if (r > t0) t0 = r
      } else {
        if (r < t0) return false
        if (r < t1) t1 = r
      }
    }
  }
  return t0 <= t1
}

function resolverColisionCirculoAABB(
  px: number,
  pz: number,
  r: number,
  cx: number,
  cz: number,
  medioAncho: number,
  medioFondo: number,
): { x: number; z: number } {
  const cercanoX = Math.max(cx - medioAncho, Math.min(px, cx + medioAncho))
  const cercanoZ = Math.max(cz - medioFondo, Math.min(pz, cz + medioFondo))
  const dx = px - cercanoX
  const dz = pz - cercanoZ
  const distSq = dx * dx + dz * dz
  if (distSq >= r * r) return { x: px, z: pz }
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq)
    const empuje = r - dist
    return { x: px + (dx / dist) * empuje, z: pz + (dz / dist) * empuje }
  }
  const penIzq = px - (cx - medioAncho)
  const penDer = cx + medioAncho - px
  const penArr = pz - (cz - medioFondo)
  const penAbj = cz + medioFondo - pz
  const menor = Math.min(penIzq, penDer, penArr, penAbj)
  if (menor === penArr) return { x: px, z: cz - medioFondo - r }
  if (menor === penAbj) return { x: px, z: cz + medioFondo + r }
  if (menor === penIzq) return { x: cx - medioAncho - r, z: pz }
  return { x: cx + medioAncho + r, z: pz }
}

/** Verifica si columnas, fachada, vitrinas o mostradores bloquean la línea de visión policial. */
function hayCoberturaEntre(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  agachado: boolean,
): boolean {
  if (
    segmentoIntersectaAABB(ax, az, bx, bz, -10.5, -5.15, FACHADA_Z - 0.35, FACHADA_Z + 0.35) ||
    segmentoIntersectaAABB(ax, az, bx, bz, 5.15, 10.5, FACHADA_Z - 0.35, FACHADA_Z + 0.35)
  ) {
    return true
  }
  for (const col of PILARES_COBERTURA) {
    if (segmentoIntersectaCirculo(ax, az, bx, bz, col.x, col.z, 0.44)) return true
  }
  for (const blk of CUBIERTAS_SIGILO) {
    if (!blk.cubreDePie && !agachado) continue
    if (
      segmentoIntersectaAABB(
        ax,
        az,
        bx,
        bz,
        blk.x - blk.ancho * 0.5,
        blk.x + blk.ancho * 0.5,
        blk.z - blk.fondo * 0.5,
        blk.z + blk.fondo * 0.5,
      )
    ) {
      return true
    }
  }
  if (agachado) {
    for (const puesto of PUESTOS_BOTIN) {
      if (puesto.estilo === 'vitrina' && segmentoIntersectaCirculo(ax, az, bx, bz, puesto.x, puesto.z, 0.54)) {
        return true
      }
    }
  }
  return false
}

function ExhibidorPrendaBotin({
  puesto,
  recolectada,
  esObjetivo,
}: {
  puesto: PuestoBotin
  recolectada: boolean
  esObjetivo: boolean
}) {
  const gltf = useGLTF(puesto.prenda.modelo, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
  const modeloRef = useRef<THREE.Group>(null)
  const barraMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const luzRef = useRef<THREE.PointLight>(null)

  const normalizado = useMemo(() => {
    const clon = gltf.scene.clone(true)
    clon.traverse((hijo) => {
      if ((hijo as THREE.Mesh).isMesh) {
        const malla = hijo as THREE.Mesh
        if (Array.isArray(malla.material)) {
          malla.material.forEach((m) => {
            if (m) m.side = THREE.DoubleSide
          })
        } else if (malla.material) {
          malla.material.side = THREE.DoubleSide
        }
      }
    })
    const caja = new THREE.Box3().setFromObject(clon)
    const tam = new THREE.Vector3()
    const centro = new THREE.Vector3()
    caja.getSize(tam)
    caja.getCenter(centro)
    const maxDim = Math.max(tam.x, tam.y, tam.z, 0.001)
    const esc = (puesto.estilo === 'pedestal' ? 1.65 : 1.5) / maxDim
    clon.position.set(-centro.x * esc, -centro.y * esc, -centro.z * esc)
    clon.scale.setScalar(esc)
    return clon
  }, [gltf.scene, puesto.estilo])

  useFrame((estado, rawDt) => {
    const dt = Math.min(rawDt, 0.033)
    const t = estado.clock.elapsedTime
    if (modeloRef.current) {
      const escalaObj = recolectada ? 0.001 : esObjetivo ? 1.1 : 1.0
      const esc = THREE.MathUtils.damp(modeloRef.current.scale.x, escalaObj, 8, dt)
      modeloRef.current.scale.setScalar(esc)
      modeloRef.current.visible = esc > 0.02
      modeloRef.current.position.y = 1.5 + Math.sin(t * 1.4 + puesto.z * 0.4) * 0.035
      modeloRef.current.rotation.y = puesto.rotY + Math.sin(t * 0.65 + puesto.x) * 0.14
    }
    if (barraMatRef.current) {
      barraMatRef.current.emissive.set(recolectada ? '#1C1E26' : esObjetivo ? '#D8C7B4' : '#F4F7FB')
      barraMatRef.current.emissiveIntensity = THREE.MathUtils.damp(
        barraMatRef.current.emissiveIntensity,
        recolectada ? 0.08 : esObjetivo ? 2.6 : 1.6,
        8,
        dt,
      )
    }
    if (luzRef.current) {
      luzRef.current.intensity = THREE.MathUtils.damp(
        luzRef.current.intensity,
        recolectada ? 0.1 : esObjetivo ? 4.8 : 2.9,
        8,
        dt,
      )
    }
  })

  return (
    <group position={[puesto.x, 0, puesto.z]}>
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.62, 0.68, 0.18, 28]} />
        <meshStandardMaterial color="#121319" roughness={0.36} metalness={0.58} />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.52, 0.56, 0.14, 28]} />
        <meshStandardMaterial color="#181922" roughness={0.3} metalness={0.62} />
      </mesh>

      {puesto.estilo === 'pedestal' && (
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.315, 0]}>
          <torusGeometry args={[0.52, 0.016, 12, 36]} />
          <meshStandardMaterial color="#D8C7B4" metalness={0.88} roughness={0.22} />
        </mesh>
      )}

      {puesto.estilo === 'arco' && (
        <group rotation={[0, puesto.rotY, 0]}>
          <mesh position={[-0.48, 1.38, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 2.22, 12]} />
            <meshStandardMaterial color="#B4BAC6" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.48, 1.38, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 2.22, 12]} />
            <meshStandardMaterial color="#B4BAC6" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 2.48, 0]}>
            <torusGeometry args={[0.48, 0.02, 12, 28, Math.PI]} />
            <meshStandardMaterial color="#B4BAC6" metalness={0.92} roughness={0.18} />
          </mesh>
        </group>
      )}

      {puesto.estilo === 'vitrina' && !recolectada && (
        <group position={[0, 1.32, 0]}>
          <mesh>
            <cylinderGeometry args={[0.53, 0.53, 2.02, 32, 1, true]} />
            <meshPhysicalMaterial
              color={esObjetivo ? '#D8C7B4' : '#DCE5F2'}
              transparent
              opacity={esObjetivo ? 0.16 : 0.1}
              roughness={0.06}
              metalness={0.1}
              clearcoat={1.0}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 1.02, 0]}>
            <cylinderGeometry args={[0.56, 0.56, 0.06, 32]} />
            <meshStandardMaterial color="#181A22" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.99, 0]}>
            <torusGeometry args={[0.54, 0.012, 10, 32]} />
            <meshStandardMaterial color="#8E94A0" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      )}

      <mesh position={[0, 0.32, 0]} rotation={[0, puesto.rotY, 0]}>
        <boxGeometry args={[0.72, 0.02, 0.07]} />
        <meshStandardMaterial
          ref={barraMatRef}
          color="#FFFFFF"
          emissive="#F4F7FB"
          emissiveIntensity={1.6}
        />
      </mesh>

      <pointLight
        ref={luzRef}
        position={[0, 0.92, 0.42]}
        color={esObjetivo ? '#FFE9CF' : '#F2F6FF'}
        intensity={2.9}
        distance={5.0}
        decay={1.9}
      />

      <group ref={modeloRef} position={[0, 1.5, 0]}>
        <Center>
          <primitive object={normalizado} />
        </Center>
      </group>
    </group>
  )
}

function OficialPoliciaActor({
  grupoRef,
  piernaIzqRef,
  piernaDerRef,
  brazoIzqRef,
  brazoDerRef,
  cabezaRef,
  balizaHombroRef,
  hazLinternaRef,
  texturaPolicia,
  sabotajeActivo,
}: {
  grupoRef: (el: THREE.Group | null) => void
  piernaIzqRef: (el: THREE.Group | null) => void
  piernaDerRef: (el: THREE.Group | null) => void
  brazoIzqRef: (el: THREE.Group | null) => void
  brazoDerRef: (el: THREE.Group | null) => void
  cabezaRef: (el: THREE.Group | null) => void
  balizaHombroRef: (el: THREE.MeshStandardMaterial | null) => void
  hazLinternaRef: (el: THREE.Group | null) => void
  texturaPolicia: THREE.CanvasTexture | null
  sabotajeActivo: boolean
}) {
  return (
    <group ref={grupoRef} position={[0, 0, -5]}>
      {/* Sombra de contacto bajo los pies */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.45, 24]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.48} />
      </mesh>

      {/* Torso policial azul marino con chaleco táctico y letrero POLICÍA en espalda */}
      <group position={[0, 1.18, 0]}>
        <mesh>
          <capsuleGeometry args={[0.178, 0.36, 8, 18]} />
          <meshStandardMaterial color="#0F172A" roughness={0.46} metalness={0.28} />
        </mesh>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.192, 0.184, 0.34, 20]} />
          <meshStandardMaterial color="#172554" roughness={0.44} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <cylinderGeometry args={[0.196, 0.196, 0.032, 20]} />
          <meshStandardMaterial color="#93C5FD" emissive="#3B82F6" emissiveIntensity={0.45} metalness={0.7} />
        </mesh>
        {texturaPolicia && (
          <mesh position={[0, 0.06, -0.198]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.26, 0.065]} />
            <meshBasicMaterial map={texturaPolicia} transparent depthWrite={false} />
          </mesh>
        )}
        <mesh position={[0, -0.29, 0]}>
          <cylinderGeometry args={[0.178, 0.194, 0.18, 20]} />
          <meshStandardMaterial color="#0F172A" roughness={0.5} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0.29, 0]}>
          <cylinderGeometry args={[0.058, 0.072, 0.16, 16]} />
          <meshStandardMaterial color="#27272A" roughness={0.48} />
        </mesh>
        <mesh position={[0, 0.19, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.092, 0.3, 6, 14]} />
          <meshStandardMaterial color="#0F172A" roughness={0.42} metalness={0.32} />
        </mesh>
        {/* Baliza de hombro policial */}
        <mesh position={[-0.17, 0.27, 0.02]}>
          <cylinderGeometry args={[0.026, 0.03, 0.045, 14]} />
          <meshStandardMaterial
            ref={balizaHombroRef}
            color="#3B82F6"
            emissive="#3B82F6"
            emissiveIntensity={1.2}
          />
        </mesh>
        {/* Placa metálica y cinturón */}
        <mesh position={[0.1, 0.14, 0.186]}>
          <cylinderGeometry args={[0.03, 0.024, 0.014, 6]} />
          <meshStandardMaterial color="#E2E8F0" emissive="#93C5FD" emissiveIntensity={0.45} metalness={0.92} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.21, 0]}>
          <cylinderGeometry args={[0.194, 0.194, 0.056, 20]} />
          <meshStandardMaterial color="#090A0E" metalness={0.65} roughness={0.32} />
        </mesh>

        {/* Cabeza y gorra policial */}
        <group ref={cabezaRef} position={[0, 0.42, 0]}>
          <mesh>
            <sphereGeometry args={[0.125, 20, 20]} />
            <meshStandardMaterial color="#2A2624" roughness={0.5} metalness={0.12} />
          </mesh>
          <mesh position={[0, 0.062, -0.01]}>
            <cylinderGeometry args={[0.136, 0.142, 0.074, 20]} />
            <meshStandardMaterial color="#0B1324" roughness={0.38} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.068, 0.138]}>
            <cylinderGeometry args={[0.026, 0.022, 0.014, 6]} />
            <meshStandardMaterial color="#FCD34D" emissive="#F59E0B" emissiveIntensity={0.6} metalness={0.9} />
          </mesh>
          <mesh position={[0, 0.032, 0.122]} rotation={[0.18, 0, 0]}>
            <cylinderGeometry args={[0.122, 0.122, 0.016, 16, 1, false, -0.8, 1.6]} />
            <meshStandardMaterial color="#090A0D" roughness={0.22} metalness={0.65} />
          </mesh>
          <mesh position={[0, 0.008, 0.116]}>
            <cylinderGeometry args={[0.116, 0.116, 0.03, 16, 1, false, -0.55, 1.1]} />
            <meshStandardMaterial
              color={sabotajeActivo ? '#38BDF8' : '#60A5FA'}
              emissive={sabotajeActivo ? '#38BDF8' : '#3B82F6'}
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>

        {/* Brazo izquierdo */}
        <group ref={brazoIzqRef} position={[-0.245, 0.18, 0]}>
          <mesh position={[0, -0.21, 0]}>
            <capsuleGeometry args={[0.052, 0.34, 6, 12]} />
            <meshStandardMaterial color="#0F172A" roughness={0.48} />
          </mesh>
          <mesh position={[0, -0.42, 0]}>
            <sphereGeometry args={[0.05, 12, 12]} />
            <meshStandardMaterial color="#111216" roughness={0.4} />
          </mesh>
        </group>

        {/* Brazo derecho + linterna cromada y haz volumétrico */}
        <group ref={brazoDerRef} position={[0.245, 0.18, 0]}>
          <mesh position={[0, -0.16, 0.09]} rotation={[0.96, 0, 0]}>
            <capsuleGeometry args={[0.052, 0.34, 6, 12]} />
            <meshStandardMaterial color="#0F172A" roughness={0.48} />
          </mesh>
          <mesh position={[0, -0.29, 0.27]}>
            <sphereGeometry args={[0.05, 12, 12]} />
            <meshStandardMaterial color="#111216" roughness={0.38} />
          </mesh>
          <group position={[0, -0.3, 0.33]} rotation={[Math.PI / 2 - 0.14, 0, 0]}>
            <mesh>
              <cylinderGeometry args={[0.03, 0.025, 0.23, 14]} />
              <meshStandardMaterial color="#9CA3AF" metalness={0.92} roughness={0.18} />
            </mesh>
            <mesh position={[0, 0.125, 0]}>
              <cylinderGeometry args={[0.036, 0.03, 0.03, 14]} />
              <meshStandardMaterial
                color={sabotajeActivo ? '#38BDF8' : '#EFF6FF'}
                emissive={sabotajeActivo ? '#38BDF8' : '#BAE6FD'}
                emissiveIntensity={sabotajeActivo ? 0.5 : 3.0}
              />
            </mesh>
            <group ref={hazLinternaRef}>
              {!sabotajeActivo && (
                <>
                  <mesh position={[0, 2.5, 0]}>
                    <coneGeometry args={[1.65, 5.0, 28, 1, true]} />
                    <meshBasicMaterial
                      color="#E0F2FE"
                      transparent
                      opacity={0.12}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                      blending={THREE.AdditiveBlending}
                    />
                  </mesh>
                  <pointLight
                    position={[0, 2.0, 0]}
                    color="#E0F2FE"
                    intensity={5.8}
                    distance={7.2}
                    decay={1.7}
                  />
                </>
              )}
            </group>
          </group>
        </group>
      </group>

      {/* Piernas continuas con esferas de cadera y botas tácticas */}
      <group ref={piernaIzqRef} position={[-0.095, 0.87, 0]}>
        <mesh>
          <sphereGeometry args={[0.074, 12, 12]} />
          <meshStandardMaterial color="#0B1324" roughness={0.54} />
        </mesh>
        <mesh position={[0, -0.36, 0]}>
          <capsuleGeometry args={[0.07, 0.56, 6, 14]} />
          <meshStandardMaterial color="#0B1324" roughness={0.56} />
        </mesh>
        <mesh position={[0, -0.78, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.064, 0.12, 6, 12]} />
          <meshStandardMaterial color="#090A0D" roughness={0.35} metalness={0.3} />
        </mesh>
      </group>
      <group ref={piernaDerRef} position={[0.095, 0.87, 0]}>
        <mesh>
          <sphereGeometry args={[0.074, 12, 12]} />
          <meshStandardMaterial color="#0B1324" roughness={0.54} />
        </mesh>
        <mesh position={[0, -0.36, 0]}>
          <capsuleGeometry args={[0.07, 0.56, 6, 14]} />
          <meshStandardMaterial color="#0B1324" roughness={0.56} />
        </mesh>
        <mesh position={[0, -0.78, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.064, 0.12, 6, 12]} />
          <meshStandardMaterial color="#090A0D" roughness={0.35} metalness={0.3} />
        </mesh>
      </group>
    </group>
  )
}

function ManoPrimeraPersona({
  lado,
  sabotajeActivo,
  manoRef,
  dedosRef,
}: {
  lado: 'izquierda' | 'derecha'
  sabotajeActivo: boolean
  manoRef: MutableRefObject<THREE.Group | null>
  dedosRef: MutableRefObject<THREE.Group | null>
}) {
  const s = lado === 'izquierda' ? -1 : 1
  const dedos = [
    { x: s * 0.02, largo: 0.036, grosor: 0.0068 },
    { x: s * 0.006, largo: 0.041, grosor: 0.0068 },
    { x: -s * 0.008, largo: 0.038, grosor: 0.0065 },
    { x: -s * 0.021, largo: 0.031, grosor: 0.0058 },
  ]

  return (
    <group
      ref={manoRef}
      position={[s * 0.175, -0.175, -0.265]}
      rotation={[0.24, -s * 0.24, s * 0.12]}
    >
      <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.027, 0.039, 0.24, 18]} />
        <meshStandardMaterial color="#151821" roughness={0.58} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0, -0.082]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.0265, 0.018, 18]} />
        <meshStandardMaterial color="#E2E8F0" roughness={0.42} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0, -0.105]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.023, 0.0245, 0.042, 16]} />
        <meshStandardMaterial color="#1E2028" roughness={0.45} metalness={0.22} />
      </mesh>

      {lado === 'izquierda' && (
        <group position={[0, 0, -0.098]}>
          <mesh>
            <torusGeometry args={[0.0255, 0.004, 10, 24]} />
            <meshStandardMaterial color="#111216" roughness={0.35} metalness={0.6} />
          </mesh>
          <mesh position={[0, 0.029, 0]}>
            <cylinderGeometry args={[0.019, 0.019, 0.009, 24]} />
            <meshStandardMaterial color="#0A0B0F" metalness={0.9} roughness={0.16} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0342, 0]}>
            <circleGeometry args={[0.0155, 24]} />
            <meshBasicMaterial color="#06080D" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
            <ringGeometry args={[0.01, 0.0145, 24]} />
            <meshBasicMaterial color={sabotajeActivo ? '#38BDF8' : '#D8C7B4'} />
          </mesh>
        </group>
      )}

      <mesh position={[0, -0.002, -0.152]} scale={[1.08, 0.56, 1.18]}>
        <sphereGeometry args={[0.029, 16, 14]} />
        <meshStandardMaterial color="#14151B" roughness={0.36} metalness={0.26} />
      </mesh>

      <group position={[-s * 0.025, 0.005, -0.148]} rotation={[0.25, -s * 0.42, s * 0.35]}>
        <mesh position={[0, 0, -0.016]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.0072, 0.024, 6, 10]} />
          <meshStandardMaterial color="#181920" roughness={0.34} metalness={0.28} />
        </mesh>
      </group>

      <group ref={dedosRef} position={[0, 0.002, -0.178]} rotation={[-0.22, 0, 0]}>
        {dedos.map((d, idx) => (
          <group key={idx} position={[d.x, 0, 0]}>
            <mesh position={[0, 0, -d.largo * 0.5]} rotation={[Math.PI / 2, 0, 0]}>
              <capsuleGeometry args={[d.grosor, d.largo, 6, 10]} />
              <meshStandardMaterial color="#16171E" roughness={0.34} metalness={0.28} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

function CamaraSeguridadDomo({
  barrido,
  sabotajeActivo,
  conoRef,
  cabezalRef,
}: {
  barrido: BarridoCamara
  sabotajeActivo: boolean
  conoRef: (el: THREE.Group | null) => void
  cabezalRef: (el: THREE.Group | null) => void
}) {
  return (
    <>
      <group position={[barrido.anclajeX, 3.85, barrido.anclajeZ]}>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[barrido.anclajeX < 0 ? 0.16 : -0.16, 0, 0]}>
          <cylinderGeometry args={[0.04, 0.055, 0.38, 12]} />
          <meshStandardMaterial color="#20222C" metalness={0.85} roughness={0.22} />
        </mesh>
        <group ref={cabezalRef}>
          <mesh>
            <sphereGeometry args={[0.14, 18, 18]} />
            <meshStandardMaterial color="#13141C" metalness={0.8} roughness={0.22} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.12]}>
            <cylinderGeometry args={[0.065, 0.075, 0.08, 16]} />
            <meshStandardMaterial color="#0A0B0F" metalness={0.9} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0, 0.165]}>
            <sphereGeometry args={[0.04, 14, 14]} />
            <meshStandardMaterial
              color={sabotajeActivo ? '#38BDF8' : '#EF4444'}
              emissive={sabotajeActivo ? '#38BDF8' : '#EF4444'}
              emissiveIntensity={sabotajeActivo ? 0.6 : 2.8}
            />
          </mesh>
        </group>
      </group>

      <group ref={conoRef} position={[barrido.baseX, 0, barrido.baseZ]}>
        <mesh position={[0, 1.85, 0]}>
          <coneGeometry args={[barrido.radio, 3.7, 36, 1, true]} />
          <meshBasicMaterial
            color={sabotajeActivo ? '#38BDF8' : '#EF4444'}
            transparent
            opacity={sabotajeActivo ? 0.045 : 0.11}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[barrido.radio - 0.11, barrido.radio, 40]} />
          <meshBasicMaterial
            color={sabotajeActivo ? '#38BDF8' : '#FCA5A5'}
            transparent
            opacity={sabotajeActivo ? 0.16 : 0.55}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </>
  )
}

function MundoAtraco({
  idRonda,
  jugando,
  entradaRef,
  anilloProgresoRef,
  radarRef,
  botinSetRef,
  idsRecolectados,
  idObjetivo,
  sabotajeRestante,
  enfriamientoSabotaje,
  alCambiarCercano,
  alCompletarRobo,
  alActivarSabotaje,
  alGolpearPolicia,
  alActualizarSabotaje,
  alActualizarTiempo,
  alActualizarSigilo,
  alTerminarRonda,
}: PropiedadesEscenaAtraco) {
  const { camera, scene } = useThree()
  const niebla = useMemo(() => new THREE.FogExp2('#07080B', 0.0155), [])

  const manosRef = useRef<THREE.Group | null>(null)
  const manoIzqRef = useRef<THREE.Group | null>(null)
  const manoDerRef = useRef<THREE.Group | null>(null)
  const dedosIzqRef = useRef<THREE.Group | null>(null)
  const dedosDerRef = useRef<THREE.Group | null>(null)

  const puertaIzqRef = useRef<THREE.Group | null>(null)
  const puertaDerRef = useRef<THREE.Group | null>(null)

  const laserRefs = useRef<(THREE.Group | null)[]>([])
  const camConoRefs = useRef<(THREE.Group | null)[]>([])
  const camCabezalRefs = useRef<(THREE.Group | null)[]>([])
  const rotorRef = useRef<THREE.Group | null>(null)

  const policiaGrupoRefs = useRef<(THREE.Group | null)[]>([])
  const policiaPiernaIzqRefs = useRef<(THREE.Group | null)[]>([])
  const policiaPiernaDerRefs = useRef<(THREE.Group | null)[]>([])
  const policiaBrazoIzqRefs = useRef<(THREE.Group | null)[]>([])
  const policiaBrazoDerRefs = useRef<(THREE.Group | null)[]>([])
  const policiaCabezaRefs = useRef<(THREE.Group | null)[]>([])
  const policiaBalizaRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const policiaLinternaRefs = useRef<(THREE.Group | null)[]>([])

  const crearEstadoInicialPolicias = (): PoliciaEnVivo[] =>
    RUTAS_POLICIA.map((r) => {
      const [x0, z0] = r.puntos[0]
      const [x1, z1] = r.puntos[1]
      return {
        x: x0,
        z: z0,
        yaw: Math.atan2(x1 - x0, z1 - z0),
        indicePunto: 1,
        estado: 'patrulla',
        objetivoX: x1,
        objetivoZ: z1,
        pausaRestante: 0,
        alertaTimer: 0,
        noqueoRestante: 0,
        fasePaso: Math.random() * Math.PI * 2,
      }
    })

  const simRef = useRef({
    x: APARICION_EXTERIOR.x,
    z: APARICION_EXTERIOR.z,
    yaw: 0,
    pitch: -0.03,
    camY: 1.64,
    agachado: false,
    ultimoAgachadoReportado: false,
    ultimoExteriorReportado: true,
    aperturaPuerta: 0,
    sospecha: 0,
    ultimaSospechaReportada: 0,
    ultimoDisparo180: 0,
    giroResidual: 0,
    ultimoDisparoGolpe: 0,
    golpeAnimTimer: 0,
    transcurrido: 0,
    tiempoRestante: DURACION_RONDA_SEG,
    ultimoSegundoReportado: DURACION_RONDA_SEG,
    sabotajeTimer: 0,
    sabotajeEnfriamiento: 0,
    ultimoSabotajeReportado: 0,
    ultimoEnfriamientoReportado: 0,
    claveAccion: null as string | null,
    tiempoAccion: 0,
    ultimaClaveCercana: null as string | null,
    fasePaso: 0,
    policias: crearEstadoInicialPolicias(),
    terminado: false,
  })

  useEffect(() => {
    simRef.current = {
      x: APARICION_EXTERIOR.x,
      z: APARICION_EXTERIOR.z,
      yaw: 0,
      pitch: -0.03,
      camY: 1.64,
      agachado: false,
      ultimoAgachadoReportado: false,
      ultimoExteriorReportado: true,
      aperturaPuerta: 0,
      sospecha: 0,
      ultimaSospechaReportada: 0,
      ultimoDisparo180: entradaRef.current.disparoGiro180,
      giroResidual: 0,
      ultimoDisparoGolpe: entradaRef.current.disparoGolpe,
      golpeAnimTimer: 0,
      transcurrido: 0,
      tiempoRestante: DURACION_RONDA_SEG,
      ultimoSegundoReportado: DURACION_RONDA_SEG,
      sabotajeTimer: 0,
      sabotajeEnfriamiento: 0,
      ultimoSabotajeReportado: 0,
      ultimoEnfriamientoReportado: 0,
      claveAccion: null,
      tiempoAccion: 0,
      ultimaClaveCercana: null,
      fasePaso: 0,
      policias: crearEstadoInicialPolicias(),
      terminado: false,
    }
    camera.rotation.order = 'YXZ'
    camera.position.set(APARICION_EXTERIOR.x, 1.64, APARICION_EXTERIOR.z)
    camera.rotation.set(-0.03, 0, 0)
    if (anilloProgresoRef.current) {
      anilloProgresoRef.current.style.strokeDashoffset = '113.1'
    }
  }, [idRonda, camera, anilloProgresoRef, entradaRef])

  useEffect(() => {
    scene.background = new THREE.Color('#07080B')
    scene.fog = niebla
  }, [scene, niebla])

  const listoParaEscapar = idsRecolectados.length > 0
  const sabotajeActivo = sabotajeRestante > 0

  const texturaSalida = useMemo(
    () =>
      crearTexturaLetrero(
        'S A L I D A',
        listoParaEscapar ? '#6EE7B7' : '#F4E9D9',
        listoParaEscapar ? 'rgba(52, 211, 153, 0.95)' : 'rgba(216, 199, 180, 0.9)',
      ),
    [listoParaEscapar],
  )
  const texturaLetreroNorth = useMemo(
    () =>
      crearTexturaLetrero(
        'N O R T H',
        '#F5E6D3',
        'rgba(216, 199, 180, 0.95)',
        '600 76px "Cormorant Garamond", Georgia, serif',
      ),
    [],
  )
  const texturaPolicia = useMemo(
    () =>
      crearTexturaLetrero(
        'POLICÍA',
        '#E0F2FE',
        'rgba(59, 130, 246, 0.9)',
        '700 68px ui-monospace, SFMono-Regular, sans-serif',
      ),
    [],
  )

  useEffect(() => {
    return () => {
      texturaSalida?.dispose()
      texturaLetreroNorth?.dispose()
      texturaPolicia?.dispose()
    }
  }, [texturaSalida, texturaLetreroNorth, texturaPolicia])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.033)
    const sim = simRef.current
    if (!jugando || sim.terminado) return

    sim.transcurrido += dt
    sim.tiempoRestante = Math.max(0, sim.tiempoRestante - dt)
    const segTecho = Math.ceil(sim.tiempoRestante)
    if (segTecho !== sim.ultimoSegundoReportado) {
      sim.ultimoSegundoReportado = segTecho
      alActualizarTiempo(segTecho)
    }
    if (sim.tiempoRestante <= 0) {
      sim.terminado = true
      alTerminarRonda('tiempo')
      return
    }

    if (sim.sabotajeTimer > 0) sim.sabotajeTimer = Math.max(0, sim.sabotajeTimer - dt)
    if (sim.sabotajeEnfriamiento > 0) {
      sim.sabotajeEnfriamiento = Math.max(0, sim.sabotajeEnfriamiento - dt)
    }
    const sabTecho = Math.ceil(sim.sabotajeTimer)
    const enfTecho = Math.ceil(sim.sabotajeEnfriamiento)
    if (sabTecho !== sim.ultimoSabotajeReportado || enfTecho !== sim.ultimoEnfriamientoReportado) {
      sim.ultimoSabotajeReportado = sabTecho
      sim.ultimoEnfriamientoReportado = enfTecho
      alActualizarSabotaje(sabTecho, enfTecho)
    }

    // 1. Vista primera persona + giro rápido 180° [V]
    const ent = entradaRef.current
    if (ent.disparoGiro180 !== sim.ultimoDisparo180) {
      sim.ultimoDisparo180 = ent.disparoGiro180
      sim.giroResidual += Math.PI
    }
    if (Math.abs(sim.giroResidual) > 0.001) {
      const paso = sim.giroResidual * Math.min(1, dt * 10)
      sim.yaw += paso
      sim.giroResidual -= paso
    }
    if (ent.deltaVistaX !== 0 || ent.deltaVistaY !== 0) {
      sim.yaw -= ent.deltaVistaX * 0.0032
      sim.pitch = THREE.MathUtils.clamp(sim.pitch - ent.deltaVistaY * 0.0028, -0.88, 0.78)
      ent.deltaVistaX = 0
      ent.deltaVistaY = 0
    }
    const dirGiro = (ent.girarIzquierda ? 1 : 0) - (ent.girarDerecha ? 1 : 0)
    if (dirGiro !== 0) {
      sim.yaw += dirGiro * 2.3 * dt
    }

    sim.agachado = ent.agacharse
    sim.camY = THREE.MathUtils.damp(sim.camY, sim.agachado ? 1.04 : 1.64, 12, dt)

    // 2. Desplazamiento en primera persona y colisiones con puertas/mobiliario
    const impulsoRueda = ent.impulsoRueda
    ent.impulsoRueda = 0

    const fEntrada = (ent.adelante ? 1 : 0) - (ent.atras ? 1 : 0) - ent.joyY + impulsoRueda
    const sEntrada = (ent.derecha ? 1 : 0) - (ent.izquierda ? 1 : 0) + ent.joyX
    const fwdX = -Math.sin(sim.yaw)
    const fwdZ = -Math.cos(sim.yaw)
    const rgtX = Math.cos(sim.yaw)
    const rgtZ = -Math.sin(sim.yaw)

    let mx = fwdX * fEntrada + rgtX * sEntrada
    let mz = fwdZ * fEntrada + rgtZ * sEntrada
    const mag = Math.hypot(mx, mz)
    if (mag > 1) {
      mx /= mag
      mz /= mag
    }

    const velocidad = sim.agachado ? 3.25 : ent.correr ? 7.6 : 5.15
    let sigX = THREE.MathUtils.clamp(sim.x + mx * velocidad * dt, -LIMITE_X_ARENA, LIMITE_X_ARENA)
    let sigZ = THREE.MathUtils.clamp(sim.z + mz * velocidad * dt, LIMITE_Z_FONDO, LIMITE_Z_CALLE)

    if (Math.abs(sigX) > SEMIANCHO_PUERTA - RADIO_JUGADOR) {
      const izq = resolverColisionCirculoAABB(sigX, sigZ, RADIO_JUGADOR, -6.15, FACHADA_Z, 4.3, 0.34)
      sigX = izq.x
      sigZ = izq.z
      const der = resolverColisionCirculoAABB(sigX, sigZ, RADIO_JUGADOR, 6.15, FACHADA_Z, 4.3, 0.34)
      sigX = der.x
      sigZ = der.z
    }

    const deseaAbrirPuerta = Math.abs(sigZ - FACHADA_Z) < 4.2 && Math.abs(sigX) < 3.4 ? 1 : 0
    sim.aperturaPuerta = THREE.MathUtils.damp(sim.aperturaPuerta, deseaAbrirPuerta, 7, dt)
    if (puertaIzqRef.current) puertaIzqRef.current.position.x = -0.96 - sim.aperturaPuerta * 1.45
    if (puertaDerRef.current) puertaDerRef.current.position.x = 0.96 + sim.aperturaPuerta * 1.45

    for (const puesto of PUESTOS_BOTIN) {
      const minDist = 0.68 + RADIO_JUGADOR
      const dx = sigX - puesto.x
      const dz = sigZ - puesto.z
      const d = Math.hypot(dx, dz)
      if (d < minDist) {
        const empuje = minDist - d
        sigX += (d > 0.001 ? dx / d : 0) * empuje
        sigZ += (d > 0.001 ? dz / d : 1) * empuje
      }
    }
    for (const col of PILARES_COBERTURA) {
      const minDist = 0.44 + RADIO_JUGADOR
      const dx = sigX - col.x
      const dz = sigZ - col.z
      const d = Math.hypot(dx, dz)
      if (d < minDist) {
        const empuje = minDist - d
        sigX += (d > 0.001 ? dx / d : 0) * empuje
        sigZ += (d > 0.001 ? dz / d : 1) * empuje
      }
    }
    for (const blk of CUBIERTAS_SIGILO) {
      const res = resolverColisionCirculoAABB(
        sigX,
        sigZ,
        RADIO_JUGADOR,
        blk.x,
        blk.z,
        blk.ancho * 0.5,
        blk.fondo * 0.5,
      )
      sigX = res.x
      sigZ = res.z
    }

    sim.x = THREE.MathUtils.clamp(sigX, -LIMITE_X_ARENA, LIMITE_X_ARENA)
    sim.z = THREE.MathUtils.clamp(sigZ, LIMITE_Z_FONDO, LIMITE_Z_CALLE)
    if (mag > 0.08) {
      sim.fasePaso += dt * (sim.agachado ? 7.0 : ent.correr ? 14 : 9.5)
    }

    // 3. Animación de golpe por la espalda [F] y manos de primera persona
    if (sim.golpeAnimTimer > 0) {
      sim.golpeAnimTimer = Math.max(0, sim.golpeAnimTimer - dt)
    }

    const ampBob = sim.agachado ? 0.018 : 0.032
    const bobY = mag > 0.08 ? Math.sin(sim.fasePaso * 2) * ampBob : Math.sin(sim.transcurrido * 2.0) * 0.006
    const bobX = mag > 0.08 ? Math.cos(sim.fasePaso) * 0.018 : 0
    const impactoSeno = sim.golpeAnimTimer > 0 ? Math.sin((sim.golpeAnimTimer / 0.28) * Math.PI) : 0
    camera.position.set(sim.x + rgtX * bobX, sim.camY + bobY, sim.z + rgtZ * bobX)
    camera.rotation.set(sim.pitch - impactoSeno * 0.04, sim.yaw, impactoSeno * 0.035)

    // 4. Detección de interacción cercana (Prenda, Sabotaje o Golpe por la Espalda)
    let policiaEspaldaIdx: number | null = null
    let minEspaldaDist = 2.4
    for (let i = 0; i < sim.policias.length; i++) {
      const p = sim.policias[i]
      if (p.estado === 'noqueado') continue
      const dx = sim.x - p.x
      const dz = sim.z - p.z
      const dist = Math.hypot(dx, dz)
      if (dist < minEspaldaDist && dist > 0.25) {
        const dirPolX = Math.sin(p.yaw)
        const dirPolZ = Math.cos(p.yaw)
        const dotPosicion = (dx * dirPolX + dz * dirPolZ) / dist
        // Detrás de los hombros del policía (-1 = espalda exacta, < -0.18 = arco trasero válido)
        if (dotPosicion < -0.18) {
          minEspaldaDist = dist
          policiaEspaldaIdx = i
        }
      }
    }

    if (ent.disparoGolpe !== sim.ultimoDisparoGolpe) {
      sim.ultimoDisparoGolpe = ent.disparoGolpe
      sim.golpeAnimTimer = 0.28
      if (policiaEspaldaIdx !== null) {
        const objetivo = sim.policias[policiaEspaldaIdx]
        objetivo.estado = 'noqueado'
        objetivo.noqueoRestante = DURACION_NOQUEO_SEG
        objetivo.alertaTimer = 0
        sim.sospecha = sim.sospecha * 0.25
        alGolpearPolicia()
        // Policías cercanos oyen un ruido leve si estaban a menos de 7.5m
        for (let j = 0; j < sim.policias.length; j++) {
          if (j === policiaEspaldaIdx || sim.policias[j].estado === 'noqueado') continue
          if (Math.hypot(sim.policias[j].x - objetivo.x, sim.policias[j].z - objetivo.z) < 7.5) {
            sim.policias[j].estado = 'alerta'
            sim.policias[j].objetivoX = objetivo.x
            sim.policias[j].objetivoZ = objetivo.z
            sim.policias[j].alertaTimer = 3.2
          }
        }
        policiaEspaldaIdx = null
      }
    }

    let mejorPrenda: PuestoBotin | null = null
    let mejorPuntaje = Infinity
    for (const puesto of PUESTOS_BOTIN) {
      if (botinSetRef.current.has(puesto.id)) continue
      const dx = puesto.x - sim.x
      const dz = puesto.z - sim.z
      const d = Math.hypot(dx, dz)
      if (d < RADIO_ROBO) {
        const dot = d > 0.01 ? (dx * fwdX + dz * fwdZ) / d : 1
        const puntaje = d - dot * 0.65
        if (puntaje < mejorPuntaje) {
          mejorPuntaje = puntaje
          mejorPrenda = puesto
        }
      }
    }

    const distSabotaje = Math.hypot(POSICION_SABOTAJE.x - sim.x, POSICION_SABOTAJE.z - sim.z)
    const cercaSabotaje =
      policiaEspaldaIdx === null &&
      !mejorPrenda &&
      distSabotaje < 2.4 &&
      sim.sabotajeEnfriamiento <= 0 &&
      sim.sabotajeTimer <= 0

    const sigClave =
      policiaEspaldaIdx !== null
        ? `policia-${policiaEspaldaIdx}`
        : mejorPrenda
          ? mejorPrenda.id
          : cercaSabotaje
            ? 'sabotaje'
            : null

    if (sigClave !== sim.ultimaClaveCercana) {
      sim.ultimaClaveCercana = sigClave
      if (policiaEspaldaIdx !== null) {
        alCambiarCercano({ tipo: 'policia', indice: policiaEspaldaIdx })
      } else if (mejorPrenda) {
        alCambiarCercano({ tipo: 'prenda', prenda: mejorPrenda.prenda })
      } else if (cercaSabotaje) {
        alCambiarCercano({
          tipo: 'sabotaje',
          enfriamiento: enfTecho,
          activo: sim.sabotajeTimer > 0,
        })
      } else {
        alCambiarCercano(null)
      }
    }

    if ((mejorPrenda || cercaSabotaje) && policiaEspaldaIdx === null && ent.interactuar) {
      if (sim.claveAccion !== sigClave) {
        sim.claveAccion = sigClave
        sim.tiempoAccion = 0
      }
      const requerido = cercaSabotaje ? TIEMPO_SABOTAJE_SEG : TIEMPO_ROBO_SEG
      sim.tiempoAccion = Math.min(requerido, sim.tiempoAccion + dt)
      const pct = sim.tiempoAccion / requerido
      if (anilloProgresoRef.current) {
        anilloProgresoRef.current.style.strokeDashoffset = (113.1 * (1 - pct)).toFixed(2)
      }
      if (sim.tiempoAccion >= requerido) {
        sim.claveAccion = null
        sim.tiempoAccion = 0
        sim.ultimaClaveCercana = null
        if (anilloProgresoRef.current) anilloProgresoRef.current.style.strokeDashoffset = '113.1'
        alCambiarCercano(null)
        if (cercaSabotaje) {
          sim.sabotajeTimer = DURACION_SABOTAJE_SEG
          sim.sabotajeEnfriamiento = DURACION_SABOTAJE_SEG + 9.0
          sim.sospecha = 0
          alActivarSabotaje()
        } else if (mejorPrenda) {
          botinSetRef.current.add(mejorPrenda.id)
          alCompletarRobo(mejorPrenda.prenda)
        }
      }
    } else {
      sim.claveAccion = null
      sim.tiempoAccion = 0
      if (anilloProgresoRef.current) anilloProgresoRef.current.style.strokeDashoffset = '113.1'
    }

    if (manosRef.current) {
      manosRef.current.position.copy(camera.position)
      manosRef.current.rotation.copy(camera.rotation)
      const alcance = sim.tiempoAccion > 0 ? Math.min(1, sim.tiempoAccion / 0.32) : 0
      const vaivenMano = Math.sin(sim.fasePaso * 2) * 0.01
      const inclAgachado = sim.agachado ? 0.018 : 0
      if (manoIzqRef.current) {
        manoIzqRef.current.position.z = -0.265 - alcance * 0.14
        manoIzqRef.current.position.y = -0.175 + vaivenMano + alcance * 0.055 + inclAgachado
      }
      if (manoDerRef.current) {
        manoDerRef.current.position.z = -0.265 - alcance * 0.16 - impactoSeno * 0.24
        manoDerRef.current.position.y = -0.175 - vaivenMano + alcance * 0.065 + inclAgachado + impactoSeno * 0.055
      }
      const flexDedos = -0.22 - alcance * 0.72 - impactoSeno * 0.85
      if (dedosIzqRef.current) dedosIzqRef.current.rotation.x = flexDedos
      if (dedosDerRef.current) dedosDerRef.current.rotation.x = flexDedos
    }

    // 5. IA Policial Inteligente de 4 estados (Patrulla / Alerta / Persecución / Noqueado)
    const estaFuera = sim.z > FACHADA_Z + 0.35
    const sensoresActivos = sim.sabotajeTimer <= 0 && !estaFuera && sim.transcurrido > 0.8
    const ruidoCorriendo = !sim.agachado && ent.correr && mag > 0.45
    const ruidoRapidoCerca = !sim.agachado && mag > 0.55

    const estadosRadarPolicia: { x: number; z: number; yaw: number; estado: EstadoPolicia }[] = []
    let avistadoEsteFrame = false
    let maxSubidaSospecha = 0

    for (let i = 0; i < sim.policias.length; i++) {
      const p = sim.policias[i]
      const ruta = RUTAS_POLICIA[i]

      if (p.estado === 'noqueado') {
        p.noqueoRestante = Math.max(0, p.noqueoRestante - dt)
        if (p.noqueoRestante <= 0) {
          p.estado = 'alerta'
          p.alertaTimer = 3.2
          p.objetivoX = p.x
          p.objetivoZ = p.z
        }
      } else {
        const dx = sim.x - p.x
        const dz = sim.z - p.z
        const dist = Math.hypot(dx, dz)
        const dirX = Math.sin(p.yaw)
        const dirZ = Math.cos(p.yaw)
        const dot = dist > 0.01 ? (dx * dirX + dz * dirZ) / dist : 1

        const loVe =
          sensoresActivos &&
          dist < ruta.rangoVision &&
          dot > ruta.cosMedioAngulo &&
          !hayCoberturaEntre(p.x, p.z, sim.x, sim.z, sim.agachado)

        // Detección auditiva realista: correr fuerte cerca o caminar sin agacharse pegado a su espalda
        const oyeRuido =
          sensoresActivos &&
          ((ruidoCorriendo && dist < 5.8) || (ruidoRapidoCerca && dist < 2.15))

        if (sensoresActivos && dist < 0.62) {
          sim.terminado = true
          alTerminarRonda('policia')
          return
        }

        if (loVe) {
          avistadoEsteFrame = true
          p.objetivoX = sim.x
          p.objetivoZ = sim.z
          p.alertaTimer = 4.2
          p.estado = sim.sospecha >= 0.4 ? 'persecucion' : 'alerta'
          const cercania = 1 - dist / ruta.rangoVision
          const factorAgachado = sim.agachado ? 0.72 : 1.0
          maxSubidaSospecha = Math.max(maxSubidaSospecha, (0.95 + cercania * 0.95) * factorAgachado)
        } else if (oyeRuido && p.estado === 'patrulla') {
          p.estado = 'alerta'
          p.objetivoX = sim.x
          p.objetivoZ = sim.z
          p.alertaTimer = 3.8
        }

        if (sim.sabotajeTimer <= 0) {
          if (p.estado === 'persecucion' || p.estado === 'alerta') {
            p.alertaTimer = Math.max(0, p.alertaTimer - dt)
            if (p.alertaTimer <= 0 && !loVe) {
              p.estado = 'patrulla'
              p.pausaRestante = 0.4
            } else {
              const tdx = p.objetivoX - p.x
              const tdz = p.objetivoZ - p.z
              const tdist = Math.hypot(tdx, tdz)
              const yawObj = Math.atan2(tdx, tdz)
              p.yaw = girarHaciaYaw(p.yaw, yawObj, 6.5, dt)
              if (tdist > 0.65) {
                const vel = p.estado === 'persecucion' ? 3.1 : 2.55
                p.x += (tdx / tdist) * vel * dt
                p.z += (tdz / tdist) * vel * dt
                p.fasePaso += dt * vel * 3.1
              }
            }
          } else {
            if (p.pausaRestante > 0) {
              p.pausaRestante = Math.max(0, p.pausaRestante - dt)
            } else {
              const [wx, wz] = ruta.puntos[p.indicePunto]
              const wdx = wx - p.x
              const wdz = wz - p.z
              const wdist = Math.hypot(wdx, wdz)
              if (wdist < 0.25) {
                p.indicePunto = (p.indicePunto + 1) % ruta.puntos.length
                p.pausaRestante = 0.55
              } else {
                const yawObj = Math.atan2(wdx, wdz)
                p.yaw = girarHaciaYaw(p.yaw, yawObj, 5.2, dt)
                p.x += (wdx / wdist) * ruta.velocidadPatrulla * dt
                p.z += (wdz / wdist) * ruta.velocidadPatrulla * dt
                p.fasePaso += dt * ruta.velocidadPatrulla * 3.1
              }
            }
          }
        }
      }

      estadosRadarPolicia.push({ x: p.x, z: p.z, yaw: p.yaw, estado: p.estado })

      // Sincronización visual directa en los nodos 3D
      const grp = policiaGrupoRefs.current[i]
      if (grp) {
        const estaNoqueado = p.estado === 'noqueado'
        grp.position.set(p.x, THREE.MathUtils.damp(grp.position.y, estaNoqueado ? 0.14 : 0, 12, dt), p.z)
        grp.rotation.y = p.yaw
        grp.rotation.x = THREE.MathUtils.damp(grp.rotation.x, estaNoqueado ? -Math.PI * 0.48 : 0, 10, dt)
      }
      const paso =
        p.estado === 'noqueado' || sim.sabotajeTimer > 0 || p.pausaRestante > 0
          ? 0
          : Math.sin(p.fasePaso) * 0.52
      if (policiaPiernaIzqRefs.current[i]) policiaPiernaIzqRefs.current[i]!.rotation.x = paso
      if (policiaPiernaDerRefs.current[i]) policiaPiernaDerRefs.current[i]!.rotation.x = -paso
      if (policiaBrazoIzqRefs.current[i]) policiaBrazoIzqRefs.current[i]!.rotation.x = -paso * 0.7
      if (policiaBrazoDerRefs.current[i]) {
        policiaBrazoDerRefs.current[i]!.rotation.y =
          p.estado === 'alerta' || p.estado === 'persecucion'
            ? 0
            : Math.sin(sim.transcurrido * 1.5 + i) * 0.14
      }
      if (policiaCabezaRefs.current[i]) {
        policiaCabezaRefs.current[i]!.rotation.y =
          p.estado === 'noqueado'
            ? 0
            : sim.sabotajeTimer > 0
              ? Math.sin(sim.transcurrido * 6.5) * 0.55
              : p.estado === 'alerta'
                ? Math.sin(sim.transcurrido * 3.2) * 0.42
                : Math.sin(sim.transcurrido * 1.3 + i) * 0.22
      }
      if (policiaLinternaRefs.current[i]) {
        policiaLinternaRefs.current[i]!.visible = p.estado !== 'noqueado' && sim.sabotajeTimer <= 0
      }
      const balizaMat = policiaBalizaRefs.current[i]
      if (balizaMat) {
        if (p.estado === 'noqueado') {
          balizaMat.color.set('#1E293B')
          balizaMat.emissive.set('#0F172A')
          balizaMat.emissiveIntensity = 0.1
        } else if (sim.sabotajeTimer > 0) {
          balizaMat.color.set('#38BDF8')
          balizaMat.emissive.set('#38BDF8')
          balizaMat.emissiveIntensity = 0.8
        } else if (p.estado === 'persecucion' || p.estado === 'alerta') {
          const rojo = Math.sin(sim.transcurrido * 18) > 0
          balizaMat.color.set(rojo ? '#EF4444' : '#3B82F6')
          balizaMat.emissive.set(rojo ? '#EF4444' : '#2563EB')
          balizaMat.emissiveIntensity = 3.2
        } else {
          balizaMat.color.set('#3B82F6')
          balizaMat.emissive.set('#2563EB')
          balizaMat.emissiveIntensity = 1.1
        }
      }
    }

    if (avistadoEsteFrame) {
      sim.sospecha = Math.min(1, sim.sospecha + maxSubidaSospecha * dt)
      if (sim.sospecha >= 1) {
        sim.terminado = true
        alTerminarRonda('policia')
        return
      }
    } else {
      sim.sospecha = Math.max(0, sim.sospecha - 0.65 * dt)
    }

    const sospPct = Math.round(sim.sospecha * 100)
    if (
      Math.abs(sospPct - sim.ultimaSospechaReportada) >= 2 ||
      sim.agachado !== sim.ultimoAgachadoReportado ||
      estaFuera !== sim.ultimoExteriorReportado
    ) {
      sim.ultimaSospechaReportada = sospPct
      sim.ultimoAgachadoReportado = sim.agachado
      sim.ultimoExteriorReportado = estaFuera
      alActualizarSigilo(sospPct, sim.agachado, estaFuera)
    }

    // 6. Cámaras domo, barreras láser y rotor central
    const posCamaras: { x: number; z: number; r: number }[] = []
    const posLaseres: { z: number; minX: number; maxX: number }[] = []

    for (let i = 0; i < BARRIDOS_CAMARA.length; i++) {
      const sp = BARRIDOS_CAMARA[i]
      const ang = sim.transcurrido * sp.velocidad + sp.fase
      const sx = sp.baseX + Math.cos(ang) * sp.amplitudX
      const sz = sp.baseZ + Math.sin(ang * 0.82) * sp.amplitudZ
      posCamaras.push({ x: sx, z: sz, r: sp.radio })

      const grp = camConoRefs.current[i]
      if (grp) grp.position.set(sx, 0, sz)
      const cabezal = camCabezalRefs.current[i]
      if (cabezal) cabezal.lookAt(sx, 0.2, sz)

      if (sensoresActivos && Math.hypot(sim.x - sx, sim.z - sz) < sp.radio - 0.14) {
        sim.terminado = true
        alTerminarRonda('escaner')
        return
      }
    }

    for (let i = 0; i < BARRERAS_LASER.length; i++) {
      const lg = BARRERAS_LASER[i]
      const lz = lg.zBase + Math.sin(sim.transcurrido * lg.frec + lg.fase) * lg.zAmp
      posLaseres.push({ z: lz, minX: lg.minX, maxX: lg.maxX })

      const lgrp = laserRefs.current[i]
      if (lgrp) lgrp.position.set(0, 0, lz)

      if (sensoresActivos && Math.abs(sim.z - lz) < 0.34 && sim.x >= lg.minX && sim.x <= lg.maxX) {
        sim.terminado = true
        alTerminarRonda('escaner')
        return
      }
    }

    const angRotor = sim.transcurrido * ROTOR_CENTRAL.velocidad
    if (rotorRef.current) rotorRef.current.rotation.y = -angRotor
    if (sensoresActivos) {
      for (const offset of [0, Math.PI]) {
        const a = angRotor + offset
        const ex = ROTOR_CENTRAL.x + Math.cos(a) * ROTOR_CENTRAL.largo
        const ez = ROTOR_CENTRAL.z + Math.sin(a) * ROTOR_CENTRAL.largo
        if (segmentoIntersectaCirculo(ROTOR_CENTRAL.x, ROTOR_CENTRAL.z, ex, ez, sim.x, sim.z, 0.34)) {
          sim.terminado = true
          alTerminarRonda('escaner')
          return
        }
      }
    }

    radarRef.current = {
      px: sim.x,
      pz: sim.z,
      yaw: sim.yaw,
      segundosSabotaje: sim.sabotajeTimer,
      sospecha: sim.sospecha,
      agachado: sim.agachado,
      exterior: estaFuera,
      camaras: posCamaras,
      laseres: posLaseres,
      policias: estadosRadarPolicia,
      anguloRotor: angRotor,
    }

    // 7. Escape dual: por el portal SALIDA al fondo o regresando a la calle exterior
    if (
      botinSetRef.current.size > 0 &&
      ((sim.z <= -26.8 && Math.abs(sim.x) <= 2.3) || sim.z >= 14.5)
    ) {
      sim.terminado = true
      alTerminarRonda('escapado')
    }
  })

  return (
    <>
      <Environment resolution={128} frames={1} environmentIntensity={0.82}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#F8FAFC"
          position={[0, 8, -4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[18, 42, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.5}
          color="#D8C7B4"
          position={[0, 5, -16]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={10}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#9DB4D8"
          position={[-12, 3, -6]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[38, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#D8C7B4"
          position={[12, 3, -6]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[38, 4, 1]}
        />
      </Environment>

      <ambientLight intensity={0.36} color="#E6ECF5" />
      <directionalLight position={[6, 12, 14]} intensity={0.55} color="#DBEAFE" />
      <directionalLight position={[-6, 9, -12]} intensity={0.36} color="#FDE68A" />

      <Sparkles
        count={85}
        scale={[19, 4.6, 46]}
        position={[0, 2.4, -6]}
        size={1.2}
        speed={0.14}
        opacity={0.35}
        color="#E2E8F0"
      />

      {/* Piso reflectante continuo interior */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -3.5]}>
        <planeGeometry args={[24, 54]} />
        <MeshReflectorMaterial
          blur={[280, 90]}
          resolution={512}
          mixBlur={1}
          mixStrength={14}
          roughness={0.35}
          depthScale={0.4}
          color="#0C0D12"
          metalness={0.58}
          mirror={0.36}
        />
      </mesh>
      {[-3.45, 3.45].map((rx) => (
        <mesh key={`guia-${rx}`} rotation={[-Math.PI / 2, 0, 0]} position={[rx, 0.008, -8.5]}>
          <planeGeometry args={[0.045, 38]} />
          <meshBasicMaterial color="#D8C7B4" transparent opacity={0.28} />
        </mesh>
      ))}

      {/* Acera urbana exterior y calzada nocturna */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 14.2]}>
        <planeGeometry args={[24, 6.2]} />
        <meshStandardMaterial color="#161820" roughness={0.62} metalness={0.22} />
      </mesh>
      <mesh position={[0, 0.03, 17.3]}>
        <boxGeometry args={[24, 0.06, 0.25]} />
        <meshStandardMaterial color="#272A36" roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 20.5]}>
        <planeGeometry args={[28, 7.0]} />
        <meshStandardMaterial color="#07080C" roughness={0.48} metalness={0.35} />
      </mesh>
      {[-5.6, -2.5, 2.5, 5.6].map((bx) => (
        <group key={`bolardo-${bx}`} position={[bx, 0, 16.5]}>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.09, 0.11, 0.84, 16]} />
            <meshStandardMaterial color="#1E2028" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.8, 0]}>
            <cylinderGeometry args={[0.092, 0.092, 0.05, 16]} />
            <meshStandardMaterial color="#D8C7B4" emissive="#D8C7B4" emissiveIntensity={1.2} />
          </mesh>
        </group>
      ))}
      <pointLight position={[-4.5, 4.4, 15.8]} color="#93C5FD" intensity={4.0} distance={12} />
      <pointLight position={[4.5, 4.4, 15.8]} color="#FDE68A" intensity={4.0} distance={12} />

      {/* Fachada arquitectónica NORTH + ventanales de vidrio y puertas automáticas */}
      <group position={[0, 0, FACHADA_Z]}>
        <mesh position={[-7.85, 2.7, 0]}>
          <boxGeometry args={[5.5, 5.4, 0.65]} />
          <meshStandardMaterial color="#111219" roughness={0.48} metalness={0.42} />
        </mesh>
        <mesh position={[7.85, 2.7, 0]}>
          <boxGeometry args={[5.5, 5.4, 0.65]} />
          <meshStandardMaterial color="#111219" roughness={0.48} metalness={0.42} />
        </mesh>
        <mesh position={[0, 4.4, 0]}>
          <boxGeometry args={[10.5, 2.0, 0.65]} />
          <meshStandardMaterial color="#111219" roughness={0.45} metalness={0.45} />
        </mesh>
        {texturaLetreroNorth && (
          <mesh position={[0, 4.35, 0.36]}>
            <planeGeometry args={[4.4, 1.05]} />
            <meshBasicMaterial map={texturaLetreroNorth} transparent depthWrite={false} />
          </mesh>
        )}
        {[-3.55, 3.55].map((wx) => (
          <group key={`vitrina-ext-${wx}`} position={[wx, 1.7, 0]}>
            <mesh>
              <boxGeometry args={[3.2, 3.3, 0.06]} />
              <meshPhysicalMaterial
                color="#BFD7ED"
                transparent
                opacity={0.14}
                roughness={0.05}
                metalness={0.1}
                clearcoat={1.0}
                depthWrite={false}
              />
            </mesh>
            <mesh position={[0, -1.5, 0]}>
              <boxGeometry args={[3.25, 0.32, 0.42]} />
              <meshStandardMaterial color="#181A22" metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        ))}
        {[-1.92, 1.92].map((dx) => (
          <mesh key={`marco-${dx}`} position={[dx, 1.7, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 3.4, 16]} />
            <meshStandardMaterial color="#D8C7B4" metalness={0.88} roughness={0.22} />
          </mesh>
        ))}
        <group ref={puertaIzqRef} position={[-0.96, 1.7, 0.02]}>
          <mesh>
            <boxGeometry args={[1.82, 3.32, 0.05]} />
            <meshPhysicalMaterial color="#DBEAFE" transparent opacity={0.24} roughness={0.05} clearcoat={1.0} depthWrite={false} />
          </mesh>
          <mesh position={[0.78, 0, 0.04]}>
            <cylinderGeometry args={[0.018, 0.018, 1.1, 10]} />
            <meshStandardMaterial color="#D8C7B4" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
        <group ref={puertaDerRef} position={[0.96, 1.7, -0.02]}>
          <mesh>
            <boxGeometry args={[1.82, 3.32, 0.05]} />
            <meshPhysicalMaterial color="#DBEAFE" transparent opacity={0.24} roughness={0.05} clearcoat={1.0} depthWrite={false} />
          </mesh>
          <mesh position={[-0.78, 0, 0.04]}>
            <cylinderGeometry args={[0.018, 0.018, 1.1, 10]} />
            <meshStandardMaterial color="#D8C7B4" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      </group>

      {/* Techo arquitectónico amplio y aros luminosos */}
      <mesh position={[0, 5.45, -8.5]}>
        <boxGeometry args={[21.4, 0.25, 40]} />
        <meshStandardMaterial color="#090A0F" roughness={0.62} />
      </mesh>
      {[-18.4, -7.0, 4.4].map((rz) => (
        <mesh key={`aro-${rz}`} rotation={[Math.PI / 2, 0, 0]} position={[0, 5.22, rz]}>
          <torusGeometry args={[2.35, 0.026, 10, 48]} />
          <meshStandardMaterial color="#FFFFFF" emissive="#E2E8F0" emissiveIntensity={1.25} />
        </mesh>
      ))}
      {[-22, -14, -6, 2, 9].map((bz) => (
        <mesh key={`viga-${bz}`} position={[0, 5.15, bz]}>
          <boxGeometry args={[21.0, 0.16, 0.28]} />
          <meshStandardMaterial color="#12141C" roughness={0.45} metalness={0.5} />
        </mesh>
      ))}

      {/* Columnas de cobertura */}
      {PILARES_COBERTURA.map((col, idx) => (
        <group key={`pilar-${idx}`} position={[col.x, 0, col.z]}>
          <mesh position={[0, 2.7, 0]}>
            <cylinderGeometry args={[0.37, 0.41, 5.4, 28]} />
            <meshStandardMaterial color="#13141B" roughness={0.34} metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.48, 0.52, 0.28, 28]} />
            <meshStandardMaterial color="#20222D" metalness={0.75} roughness={0.26} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 1.55, 0]}>
            <torusGeometry args={[0.4, 0.015, 10, 32]} />
            <meshStandardMaterial color="#D8C7B4" emissive="#D8C7B4" emissiveIntensity={0.45} metalness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Mostradores y monolitos sólidos para ocultarse de la policía */}
      {CUBIERTAS_SIGILO.map((blk, idx) => (
        <group key={`cubierta-${idx}`} position={[blk.x, 0, blk.z]}>
          <mesh position={[0, blk.alto * 0.5, 0]}>
            <boxGeometry args={[blk.ancho, blk.alto, blk.fondo]} />
            <meshStandardMaterial
              color={blk.cubreDePie ? '#151720' : '#1B1E28'}
              roughness={0.32}
              metalness={0.55}
            />
          </mesh>
          <mesh position={[0, blk.alto + 0.02, 0]}>
            <boxGeometry args={[blk.ancho + 0.08, 0.04, blk.fondo + 0.08]} />
            <meshStandardMaterial color="#D8C7B4" metalness={0.85} roughness={0.24} />
          </mesh>
        </group>
      ))}

      {/* Muros laterales y traseros de la boutique */}
      <mesh position={[-10.6, 2.7, -8.5]}>
        <boxGeometry args={[0.6, 5.5, 40]} />
        <meshStandardMaterial color="#101118" roughness={0.55} metalness={0.4} />
      </mesh>
      <mesh position={[10.6, 2.7, -8.5]}>
        <boxGeometry args={[0.6, 5.5, 40]} />
        <meshStandardMaterial color="#101118" roughness={0.55} metalness={0.4} />
      </mesh>
      <mesh position={[-6.4, 2.7, -29.0]}>
        <boxGeometry args={[8.4, 5.5, 0.6]} />
        <meshStandardMaterial color="#0F1016" roughness={0.6} metalness={0.35} />
      </mesh>
      <mesh position={[6.4, 2.7, -29.0]}>
        <boxGeometry args={[8.4, 5.5, 0.6]} />
        <meshStandardMaterial color="#0F1016" roughness={0.6} metalness={0.35} />
      </mesh>

      {/* Terminal Jammer de sabotaje */}
      <group position={[POSICION_SABOTAJE.x, 0, POSICION_SABOTAJE.z]}>
        <mesh position={[0, 0.56, 0]}>
          <cylinderGeometry args={[0.26, 0.36, 1.12, 24]} />
          <meshStandardMaterial color="#151720" metalness={0.72} roughness={0.28} />
        </mesh>
        <mesh position={[0.14, 1.16, 0]} rotation={[0, 0, -0.45]}>
          <cylinderGeometry args={[0.28, 0.28, 0.04, 24]} />
          <meshStandardMaterial
            color={sabotajeActivo ? '#38BDF8' : enfriamientoSabotaje > 0 ? '#52525B' : '#22D3EE'}
            emissive={sabotajeActivo ? '#38BDF8' : enfriamientoSabotaje > 0 ? '#27272A' : '#06B6D4'}
            emissiveIntensity={sabotajeActivo ? 2.6 : enfriamientoSabotaje > 0 ? 0.25 : 1.8}
          />
        </mesh>
        <pointLight
          position={[0.5, 1.4, 0]}
          color="#22D3EE"
          intensity={enfriamientoSabotaje <= 0 ? 2.8 : 0.4}
          distance={4.8}
        />
      </group>

      {/* Portal trasero SALIDA */}
      <group position={[0, 0, -28.6]}>
        <mesh position={[-2.2, 2.0, 0]}>
          <cylinderGeometry args={[0.24, 0.26, 4.0, 20]} />
          <meshStandardMaterial color="#16171F" roughness={0.38} metalness={0.62} />
        </mesh>
        <mesh position={[2.2, 2.0, 0]}>
          <cylinderGeometry args={[0.24, 0.26, 4.0, 20]} />
          <meshStandardMaterial color="#16171F" roughness={0.38} metalness={0.62} />
        </mesh>
        <mesh position={[0, 4.12, 0]}>
          <boxGeometry args={[4.8, 0.44, 0.52]} />
          <meshStandardMaterial color="#16171F" roughness={0.38} metalness={0.62} />
        </mesh>
        <mesh position={[0, 0.025, 0.4]}>
          <boxGeometry args={[3.95, 0.03, 0.16]} />
          <meshStandardMaterial
            color="#FFFFFF"
            emissive={listoParaEscapar ? '#34D399' : '#D8C7B4'}
            emissiveIntensity={listoParaEscapar ? 2.6 : 1.1}
          />
        </mesh>
        {texturaSalida && (
          <mesh position={[0, 3.35, 0.38]}>
            <planeGeometry args={[2.75, 0.68]} />
            <meshBasicMaterial map={texturaSalida} transparent depthWrite={false} />
          </mesh>
        )}
        <pointLight
          position={[0, 2.6, 1.4]}
          color={listoParaEscapar ? '#34D399' : '#D8C7B4'}
          intensity={listoParaEscapar ? 7.5 : 2.8}
          distance={10}
        />
      </group>

      {/* 16 exhibidores de prendas NORTH */}
      <Suspense fallback={null}>
        {PUESTOS_BOTIN.map((puesto) => (
          <ExhibidorPrendaBotin
            key={puesto.id}
            puesto={puesto}
            recolectada={idsRecolectados.includes(puesto.id)}
            esObjetivo={idObjetivo === puesto.id}
          />
        ))}
      </Suspense>

      {/* 3 policías con IA reactiva y ataque por la espalda */}
      {RUTAS_POLICIA.map((_, i) => (
        <OficialPoliciaActor
          key={`policia-${i}`}
          sabotajeActivo={sabotajeActivo}
          texturaPolicia={texturaPolicia}
          grupoRef={(el) => {
            policiaGrupoRefs.current[i] = el
          }}
          piernaIzqRef={(el) => {
            policiaPiernaIzqRefs.current[i] = el
          }}
          piernaDerRef={(el) => {
            policiaPiernaDerRefs.current[i] = el
          }}
          brazoIzqRef={(el) => {
            policiaBrazoIzqRefs.current[i] = el
          }}
          brazoDerRef={(el) => {
            policiaBrazoDerRefs.current[i] = el
          }}
          cabezaRef={(el) => {
            policiaCabezaRefs.current[i] = el
          }}
          balizaHombroRef={(el) => {
            policiaBalizaRefs.current[i] = el
          }}
          hazLinternaRef={(el) => {
            policiaLinternaRefs.current[i] = el
          }}
        />
      ))}

      {/* 3 cámaras domo de seguridad */}
      {BARRIDOS_CAMARA.map((sp, i) => (
        <CamaraSeguridadDomo
          key={`cam-${i}`}
          barrido={sp}
          sabotajeActivo={sabotajeActivo}
          conoRef={(el) => {
            camConoRefs.current[i] = el
          }}
          cabezalRef={(el) => {
            camCabezalRefs.current[i] = el
          }}
        />
      ))}

      {/* 3 barreras láser */}
      {BARRERAS_LASER.map((lg, i) => {
        const ancho = lg.maxX - lg.minX
        const centroX = (lg.minX + lg.maxX) * 0.5
        return (
          <group
            key={`laser-${i}`}
            ref={(el) => {
              laserRefs.current[i] = el
            }}
            position={[0, 0, lg.zBase]}
          >
            {[lg.minX, lg.maxX].map((px, pIdx) => (
              <group key={pIdx} position={[px, 0, 0]}>
                <mesh position={[0, 0.9, 0]}>
                  <cylinderGeometry args={[0.065, 0.09, 1.8, 18]} />
                  <meshStandardMaterial color="#1F2028" metalness={0.82} roughness={0.22} />
                </mesh>
                <mesh position={[0, 1.84, 0]}>
                  <sphereGeometry args={[0.075, 16, 16]} />
                  <meshStandardMaterial
                    color={sabotajeActivo ? '#38BDF8' : '#EF4444'}
                    emissive={sabotajeActivo ? '#38BDF8' : '#EF4444'}
                    emissiveIntensity={sabotajeActivo ? 0.6 : 3.0}
                  />
                </mesh>
              </group>
            ))}
            {[0.34, 0.76, 1.18, 1.6].map((ly) => (
              <mesh key={ly} position={[centroX, ly, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.014, 0.014, ancho, 8]} />
                <meshBasicMaterial
                  color={sabotajeActivo ? '#38BDF8' : '#FCA5A5'}
                  transparent
                  opacity={sabotajeActivo ? 0.14 : 0.94}
                />
              </mesh>
            ))}
            <mesh position={[centroX, 0.96, 0]}>
              <planeGeometry args={[ancho, 1.44]} />
              <meshBasicMaterial
                color={sabotajeActivo ? '#38BDF8' : '#EF4444'}
                transparent
                opacity={sabotajeActivo ? 0.03 : 0.11}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        )
      })}

      {/* Rotor central de doble hoja láser */}
      <group position={[ROTOR_CENTRAL.x, 0, ROTOR_CENTRAL.z]}>
        <mesh position={[0, 4.95, 0]}>
          <cylinderGeometry args={[0.4, 0.26, 0.5, 24]} />
          <meshStandardMaterial color="#1E2028" metalness={0.85} roughness={0.22} />
        </mesh>
        <group ref={rotorRef}>
          {[0, Math.PI].map((ang, idx) => (
            <group key={idx} rotation={[0, ang, 0]}>
              <mesh position={[ROTOR_CENTRAL.largo * 0.5, 0.88, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.016, 0.016, ROTOR_CENTRAL.largo, 8]} />
                <meshBasicMaterial
                  color={sabotajeActivo ? '#38BDF8' : '#F87171'}
                  transparent
                  opacity={sabotajeActivo ? 0.14 : 0.92}
                />
              </mesh>
              <mesh position={[ROTOR_CENTRAL.largo * 0.5, 0.78, 0]}>
                <planeGeometry args={[ROTOR_CENTRAL.largo, 1.48]} />
                <meshBasicMaterial
                  color={sabotajeActivo ? '#38BDF8' : '#EF4444'}
                  transparent
                  opacity={sabotajeActivo ? 0.035 : 0.11}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* Manos articuladas en primera persona con puño de camisa y reloj inteligente */}
      <group ref={manosRef}>
        <ManoPrimeraPersona
          lado="izquierda"
          sabotajeActivo={sabotajeActivo}
          manoRef={manoIzqRef}
          dedosRef={dedosIzqRef}
        />
        <ManoPrimeraPersona
          lado="derecha"
          sabotajeActivo={sabotajeActivo}
          manoRef={manoDerRef}
          dedosRef={dedosDerRef}
        />
      </group>
    </>
  )
}

/**
 * Componente raíz del lienzo 3D en primera persona para el modo juego de sigilo.
 */
export default function EscenaAtraco(props: PropiedadesEscenaAtraco) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [APARICION_EXTERIOR.x, 1.64, APARICION_EXTERIOR.z], fov: 64, near: 0.06, far: 85 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.1,
      }}
      onPointerDown={(e) => {
        if (!props.jugando) return
        const lienzo = e.target as HTMLCanvasElement | null
        if (lienzo && lienzo.requestPointerLock && document.pointerLockElement !== lienzo) {
          void Promise.resolve(lienzo.requestPointerLock()).catch(() => {})
        }
      }}
    >
      <MundoAtraco {...props} />
    </Canvas>
  )
}
