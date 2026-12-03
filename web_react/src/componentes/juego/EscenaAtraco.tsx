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
  esVip?: boolean
}

/** Modos de dificultad seleccionables para la ronda. */
export type DificultadAtraco = 'normal' | 'tryhard'

export const CONFIG_DIFICULTADES: Record<
  DificultadAtraco,
  {
    etiqueta: string
    tiempoSeg: number
    factorPatrulla: number
    multiplicadorBotin: number
    descripcion: string
  }
> = {
  normal: {
    etiqueta: 'Normal',
    tiempoSeg: 95,
    factorPatrulla: 0.85,
    multiplicadorBotin: 1.0,
    descripcion: '95s · Fácil · Descuento menor (5%–10%)',
  },
  tryhard: {
    etiqueta: 'Tryhard',
    tiempoSeg: 50,
    factorPatrulla: 1.92,
    multiplicadorBotin: 2.5,
    descripcion: '50s · 5 guardias (refuerzos atrás) · Botín ×2.5',
  },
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
  corriendo?: boolean
  contactoPct?: number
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
  saltar: boolean
  interactuar: boolean
  ratonIzqAbajo?: boolean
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
  | { tipo: 'prenda'; prenda: PrendaCatalogo; esVip?: boolean }
  | { tipo: 'cuadro'; id: string; nombre: string; precio: number }
  | { tipo: 'dinero'; precio: number }
  | { tipo: 'sabotaje'; enfriamiento: number; activo: boolean }
  | { tipo: 'policia'; indice: number }
  | { tipo: 'probador'; escondido: boolean }
  | { tipo: 'salida'; etiqueta: string }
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
  sensibilidad?: number
  dificultad?: DificultadAtraco
  alCambiarCercano: (cercano: InteraccionCercana) => void
  alCompletarRobo: (prenda: PrendaCatalogo) => void
  alRobarExtra?: (item: { id: string; nombre: string; precio: number }) => void
  alActivarSabotaje: () => void
  alGolpearPolicia: () => void
  alPaso?: (corriendo: boolean) => void
  alAbrirPuerta?: () => void
  alRadioPolicia?: () => void
  alEmergencia?: () => void
  alActualizarPeligro?: (policiaCerca: boolean) => void
  alClickCerradura?: () => void
  alCambiarEscondido?: (escondido: boolean) => void
  alSaltar?: () => void
  alAterrizar?: () => void
  alPasoPolicia?: (distancia: number) => void
  alActualizarSabotaje: (restante: number, enfriamiento: number) => void
  alActualizarTiempo: (segundosRestantes: number) => void
  alActualizarSigilo: (sospecha: number, agachado: boolean, exterior: boolean, contactoPct?: number) => void
  alTerminarRonda: (motivo: MotivoFinRonda) => void
}

// 24 prendas exclusivas distribuidas a lo largo del pasillo extendido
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
  { idx: 25, x: -6.8, z: -22.8, rotY: 0.36, estilo: 'pedestal' },
  { idx: 19, x: 6.8, z: -22.8, rotY: -0.36, estilo: 'pedestal' },
  { idx: 11, x: -7.2, z: -28.0, rotY: 0.38, estilo: 'vitrina' },
  { idx: 27, x: 7.2, z: -28.0, rotY: -0.38, estilo: 'vitrina' },
  { idx: 2, x: -7.0, z: -33.0, rotY: 0.42, estilo: 'arco' },
  { idx: 4, x: 7.0, z: -33.0, rotY: -0.42, estilo: 'arco' },
  { idx: 6, x: 0.0, z: -29.8, rotY: 0.0, estilo: 'pedestal' },
  { idx: 8, x: -3.5, z: -36.5, rotY: 0.28, estilo: 'pedestal' },
  { idx: 10, x: 3.5, z: -36.5, rotY: -0.28, estilo: 'pedestal' },
  { idx: 12, x: -7.4, z: -37.8, rotY: 0.44, estilo: 'vitrina' },
  { idx: 14, x: 7.4, z: -37.8, rotY: -0.44, estilo: 'vitrina' },
  { idx: 3, x: -7.2, z: -43.0, rotY: 0.38, estilo: 'arco' },
  { idx: 7, x: 7.2, z: -43.0, rotY: -0.38, estilo: 'arco' },
  { idx: 9, x: -7.4, z: -48.5, rotY: 0.42, estilo: 'vitrina' },
  { idx: 13, x: 7.4, z: -48.5, rotY: -0.42, estilo: 'vitrina' },
  { idx: 15, x: 0.0, z: -49.5, rotY: 0.0, estilo: 'pedestal' },
]

/** Cuadros de arte de alto valor colgados en las paredes laterales. */
export const CUADROS_ARTE = [
  { id: 'cuadro-1', nombre: 'Obra Nocturna I', precio: 380_000, x: -9.95, z: -6.0, rotY: Math.PI / 2, color: '#D8C7B4' },
  { id: 'cuadro-2', nombre: 'Obra Dorada II', precio: 440_000, x: 9.95, z: -19.5, rotY: -Math.PI / 2, color: '#FCD34D' },
  { id: 'cuadro-3', nombre: 'Lienzo Carmesí III', precio: 480_000, x: -9.95, z: -33.0, rotY: Math.PI / 2, color: '#F87171' },
  { id: 'cuadro-4', nombre: 'Retrato Imperial VIP', precio: 520_000, x: 9.95, z: -45.5, rotY: -Math.PI / 2, color: '#FDE68A' },
]

/** Robots aspiradora de seguridad redondos que patrullan en 2D por todo el piso. */
export const OBSTACULOS_PISO = [
  { id: 'obs-1', x0: -3.2, z0: -4.2, vx: 2.35, vz: 1.65 },
  { id: 'obs-2', x0: 3.6, z0: -16.2, vx: -2.55, vz: 1.85 },
  { id: 'obs-3', x0: -2.4, z0: -29.4, vx: 2.65, vz: -1.95 },
  { id: 'obs-4', x0: 2.8, z0: -42.4, vx: -2.85, vz: 2.05 },
]

export const POSICION_DINERO = { x: 0, z: -53.0, precio: 750_000 }

export const PUESTOS_BOTIN: PuestoBotin[] = ESPECIFICACION_BOTIN.map((s) => ({
  id: PRENDAS[s.idx].id,
  prenda: PRENDAS[s.idx],
  x: s.x,
  z: s.z,
  rotY: s.rotY,
  estilo: s.estilo,
  esVip: s.idx === 15,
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
  { x: -3.85, z: -30.6 },
  { x: 3.85, z: -30.6 },
]

/** Mostradores bajos (cubren al agacharse) y monolitos altos de mármol para esconderse. */
export const CUBIERTAS_SIGILO: BloqueCobertura[] = [
  { x: -2.0, z: 7.4, ancho: 2.1, fondo: 0.68, alto: 1.28, cubreDePie: false, etiqueta: 'Mostrador Acceso' },
  { x: 2.1, z: 1.2, ancho: 2.1, fondo: 0.68, alto: 1.95, cubreDePie: true, etiqueta: 'Monolito Mármol' },
  { x: -2.1, z: -9.6, ancho: 2.1, fondo: 0.68, alto: 1.28, cubreDePie: false, etiqueta: 'Isla Central' },
  { x: 2.1, z: -15.6, ancho: 2.1, fondo: 0.68, alto: 1.95, cubreDePie: true, etiqueta: 'Muro VIP' },
  { x: -2.1, z: -24.8, ancho: 2.1, fondo: 0.68, alto: 1.95, cubreDePie: true, etiqueta: 'Galería Norte' },
  { x: 2.1, z: -32.2, ancho: 2.1, fondo: 0.68, alto: 1.28, cubreDePie: false, etiqueta: 'Isla Bóveda' },
]

export const POSICION_SABOTAJE = { x: -8.9, z: -18.2 }
/** Vestidores oscuros para ocultarse de las patrullas. */
export const PROBADORES_SIGILO = [
  { id: 'probador-izq', x: -8.9, z: -8.0, rotY: Math.PI / 2 },
  { id: 'probador-der', x: 8.9, z: -26.0, rotY: -Math.PI / 2 },
]
export const APARICION_EXTERIOR = { x: 0, z: 17.6 }
export const FACHADA_Z = 11.0
export const SEMIANCHO_PUERTA = 1.85

export const LIMITE_X_ARENA = 9.75
const LIMITE_Z_FONDO = -55.8
export const LIMITE_Z_CALLE = 20.6
const RADIO_JUGADOR = 0.4
const RADIO_ROBO = 2.6
const TIEMPO_ROBO_SEG = 1.0
const TIEMPO_SABOTAJE_SEG = 0.85
const DURACION_SABOTAJE_SEG = 7.0
const DURACION_NOQUEO_SEG = 18.0
const DURACION_RONDA_SEG = 80

interface BarreraLaser {
  zBase: number
  zAmp: number
  frec: number
  zAmp2: number
  frec2: number
  fase: number
  minX: number
  maxX: number
}

const BARRERAS_LASER: BarreraLaser[] = [
  { zBase: -1.4, zAmp: 1.35, frec: 0.92, zAmp2: 0.55, frec2: 1.7, fase: 0.2, minX: -3.5, maxX: 3.5 },
  { zBase: -7.8, zAmp: 1.35, frec: 1.02, zAmp2: 0.5, frec2: 1.85, fase: 0.9, minX: -3.5, maxX: 3.5 },
  { zBase: -14.5, zAmp: 1.45, frec: 1.12, zAmp2: 0.52, frec2: 1.98, fase: 1.7, minX: -3.5, maxX: 3.5 },
  { zBase: -21.2, zAmp: 1.4, frec: 1.22, zAmp2: 0.54, frec2: 2.08, fase: 2.5, minX: -3.5, maxX: 3.5 },
  { zBase: -28.0, zAmp: 1.35, frec: 1.32, zAmp2: 0.55, frec2: 2.2, fase: 3.4, minX: -3.5, maxX: 3.5 },
  { zBase: -35.0, zAmp: 1.3, frec: 1.4, zAmp2: 0.52, frec2: 2.3, fase: 4.2, minX: -3.6, maxX: 3.6 },
  { zBase: -42.2, zAmp: 1.25, frec: 1.48, zAmp2: 0.5, frec2: 2.38, fase: 5.0, minX: -3.6, maxX: 3.6 },
  { zBase: -49.5, zAmp: 1.2, frec: 1.56, zAmp2: 0.48, frec2: 2.48, fase: 5.8, minX: -3.6, maxX: 3.6 },
]

interface BarridoCamara {
  anclajeX: number
  anclajeZ: number
  baseX: number
  baseZ: number
  amplitudX: number
  amplitudZ: number
  frecX: number
  frecZ: number
  fase: number
  radio: number
}

const BARRIDOS_CAMARA: BarridoCamara[] = [
  { anclajeX: -9.8, anclajeZ: -2.4, baseX: -4.8, baseZ: -2.4, amplitudX: 2.5, amplitudZ: 2.3, frecX: 0.76, frecZ: 1.1, fase: 0.4, radio: 1.5 },
  { anclajeX: 9.8, anclajeZ: -14.6, baseX: 4.8, baseZ: -14.6, amplitudX: 2.4, amplitudZ: 2.5, frecX: 0.94, frecZ: 0.72, fase: 2.1, radio: 1.55 },
  { anclajeX: -9.8, anclajeZ: -28.8, baseX: -4.4, baseZ: -28.8, amplitudX: 2.6, amplitudZ: 2.2, frecX: 1.06, frecZ: 1.38, fase: 3.8, radio: 1.62 },
]

interface RutaPatrullaPolicia {
  puntos: [number, number][]
  velocidadPatrulla: number
  rangoVision: number
  cosMedioAngulo: number
}

// Dificultad progresiva: entrada accesible, centro tenso y tramo final desafiante pero justo
const RUTAS_POLICIA: RutaPatrullaPolicia[] = [
  {
    puntos: [
      [-5.1, 8.2],
      [1.8, 5.2],
      [5.2, 8.6],
      [-2.2, 2.0],
      [-5.2, 5.6],
    ],
    velocidadPatrulla: 1.95,
    rangoVision: 5.3,
    cosMedioAngulo: 0.83,
  },
  {
    puntos: [
      [5.3, -2.6],
      [-4.2, -7.8],
      [4.6, -14.2],
      [-5.2, -16.8],
      [0.4, -9.2],
    ],
    velocidadPatrulla: 2.25,
    rangoVision: 5.6,
    cosMedioAngulo: 0.82,
  },
  {
    puntos: [
      [-5.2, -22.2],
      [4.8, -32.6],
      [4.8, -51.5],
      [-4.8, -51.0],
      [-1.0, -39.0],
    ],
    velocidadPatrulla: 2.75,
    rangoVision: 6.4,
    cosMedioAngulo: 0.8,
  },
]

/** Dos guardias de élite extra en la zona trasera exclusivos del modo Tryhard. */
const RUTAS_TRYHARD_EXTRA: RutaPatrullaPolicia[] = [
  {
    puntos: [
      [-4.8, -34.5],
      [0.8, -42.5],
      [-4.6, -51.5],
      [1.2, -48.0],
      [-5.0, -41.0],
    ],
    velocidadPatrulla: 2.85,
    rangoVision: 6.8,
    cosMedioAngulo: 0.78,
  },
  {
    puntos: [
      [5.0, -36.0],
      [-1.2, -45.5],
      [4.8, -53.2],
      [-3.8, -52.8],
      [4.8, -44.0],
    ],
    velocidadPatrulla: 2.95,
    rangoVision: 7.0,
    cosMedioAngulo: 0.78,
  },
]

const ROTOR_CENTRAL = { x: 0, z: -18.4, largo: 4.5, velocidad: 0.56 }
const ROTOR_TRASERO = { x: 0, z: -41.5, largo: 4.5, velocidad: -0.68 }

interface PoliciaEnVivo {
  x: number
  z: number
  yaw: number
  indicePunto: number
  sentidoPatrulla: 1 | -1
  estado: EstadoPolicia
  objetivoX: number
  objetivoZ: number
  pausaRestante: number
  alertaTimer: number
  noqueoRestante: number
  fasePaso: number
  ultimoPasoIdx?: number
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

/** Genera la textura circular con signo ? o ! para el estado de alerta policial. */
function crearTexturaIndicador(simbolo: '?' | '!', color: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  if (!ctx) return null
  ctx.clearRect(0, 0, 128, 128)
  ctx.beginPath()
  ctx.arc(64, 64, 52, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(10, 11, 16, 0.85)'
  ctx.fill()
  ctx.lineWidth = 6
  ctx.strokeStyle = color
  ctx.stroke()
  ctx.font = 'bold 72px ui-monospace, monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(simbolo, 64, 68)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/** Normaliza un ángulo al rango [-PI, PI] para rotaciones suaves de IA. */
function crearTexturaMarmolPiso(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#0D0E14'
  ctx.fillRect(0, 0, 512, 512)
  // Vetas sutiles de mármol oscuro y junturas de losas
  ctx.strokeStyle = 'rgba(216, 199, 180, 0.08)'
  ctx.lineWidth = 2
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i, 512)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, i)
    ctx.lineTo(512, i)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)'
  ctx.lineWidth = 1.4
  for (let v = 0; v < 14; v++) {
    ctx.beginPath()
    let x = (v * 73) % 512
    let y = (v * 41) % 512
    ctx.moveTo(x, y)
    for (let s = 0; s < 5; s++) {
      x += ((v + s) % 2 === 0 ? 45 : -30)
      y += 52
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(8, 22)
  tex.needsUpdate = true
  return tex
}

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
  esMovil = false,
}: {
  puesto: PuestoBotin
  recolectada: boolean
  esObjetivo: boolean
  esMovil?: boolean
}) {
  const gltf = useGLTF(puesto.prenda.modelo, false, false, (l) => l.setMeshoptDecoder(MeshoptDecoder))
  const modeloRef = useRef<THREE.Group>(null)
  const barraMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const haloPisoRef = useRef<THREE.MeshBasicMaterial>(null)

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
    if (haloPisoRef.current) {
      haloPisoRef.current.color.set(esObjetivo ? '#D8C7B4' : '#CBD5E1')
      haloPisoRef.current.opacity = THREE.MathUtils.damp(
        haloPisoRef.current.opacity,
        recolectada ? 0.02 : esObjetivo ? 0.24 : 0.12,
        8,
        dt,
      )
    }
  })

  return (
    <group position={[puesto.x, 0, puesto.z]}>
      {/* Halo proyectado de bajo costo en piso (reemplaza pointLight por prenda para 60 FPS) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <circleGeometry args={[1.35, 20]} />
        <meshBasicMaterial
          ref={haloPisoRef}
          color="#CBD5E1"
          transparent
          opacity={0.12}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.62, 0.68, 0.18, 20]} />
        <meshStandardMaterial color="#121319" roughness={0.36} metalness={0.58} />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.52, 0.56, 0.14, 20]} />
        <meshStandardMaterial color="#181922" roughness={0.3} metalness={0.62} />
      </mesh>
      {/* Haz focal cálido sobre exhibidores clave y vitrina VIP */}
      {!recolectada && (puesto.esVip || esObjetivo) && (
        <mesh position={[0, 2.55, 0]}>
          <coneGeometry args={[1.05, 3.8, 18, 1, true]} />
          <meshBasicMaterial
            color={puesto.esVip ? '#FDE68A' : '#D8C7B4'}
            transparent
            opacity={puesto.esVip ? 0.085 : 0.055}
            side={THREE.DoubleSide}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}
      {puesto.esVip && !recolectada && (
        <>
          {!esMovil && (
            <pointLight position={[0, 2.75, 0]} color="#FDE68A" intensity={2.2} distance={5.6} decay={2} />
          )}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.32, 0]}>
            <torusGeometry args={[0.56, 0.024, 12, 28]} />
            <meshStandardMaterial
              color="#FCD34D"
              emissive="#F59E0B"
              emissiveIntensity={1.25}
              metalness={0.92}
              roughness={0.18}
            />
          </mesh>
        </>
      )}

      {puesto.estilo === 'pedestal' && (
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.315, 0]}>
          <torusGeometry args={[0.52, 0.016, 10, 24]} />
          <meshStandardMaterial color="#D8C7B4" metalness={0.88} roughness={0.22} />
        </mesh>
      )}

      {puesto.estilo === 'arco' && (
        <group rotation={[0, puesto.rotY, 0]}>
          <mesh position={[-0.48, 1.38, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 2.22, 10]} />
            <meshStandardMaterial color="#B4BAC6" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0.48, 1.38, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 2.22, 10]} />
            <meshStandardMaterial color="#B4BAC6" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 2.48, 0]}>
            <torusGeometry args={[0.48, 0.02, 10, 20, Math.PI]} />
            <meshStandardMaterial color="#B4BAC6" metalness={0.92} roughness={0.18} />
          </mesh>
        </group>
      )}

      {puesto.estilo === 'vitrina' && !recolectada && (
        <group position={[0, 1.32, 0]}>
          <mesh>
            <cylinderGeometry args={[0.53, 0.53, 2.02, 22, 1, true]} />
            <meshStandardMaterial
              color={esObjetivo ? '#D8C7B4' : '#DCE5F2'}
              transparent
              opacity={esObjetivo ? 0.18 : 0.11}
              roughness={0.12}
              metalness={0.28}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 1.02, 0]}>
            <cylinderGeometry args={[0.56, 0.56, 0.06, 22]} />
            <meshStandardMaterial color="#181A22" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.99, 0]}>
            <torusGeometry args={[0.54, 0.012, 8, 22]} />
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
  indicadorRef,
  texturaPolicia,
  sabotajeActivo,
  esJefe = false,
}: {
  grupoRef: (el: THREE.Group | null) => void
  piernaIzqRef: (el: THREE.Group | null) => void
  piernaDerRef: (el: THREE.Group | null) => void
  brazoIzqRef: (el: THREE.Group | null) => void
  brazoDerRef: (el: THREE.Group | null) => void
  cabezaRef: (el: THREE.Group | null) => void
  balizaHombroRef: (el: THREE.MeshStandardMaterial | null) => void
  hazLinternaRef: (el: THREE.Group | null) => void
  indicadorRef: (el: THREE.Sprite | null) => void
  texturaPolicia: THREE.CanvasTexture | null
  sabotajeActivo: boolean
  esJefe?: boolean
}) {
  return (
    <group ref={grupoRef} position={[0, 0, -5]}>
      {/* Indicador flotante ? / ! de estado de alerta o persecución */}
      <sprite ref={indicadorRef} position={[0, 2.34, 0]} scale={[0.42, 0.42, 1]} visible={false}>
        <spriteMaterial transparent depthWrite={false} />
      </sprite>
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
          <meshStandardMaterial
            color={esJefe ? '#FCD34D' : '#93C5FD'}
            emissive={esJefe ? '#F59E0B' : '#3B82F6'}
            emissiveIntensity={esJefe ? 0.85 : 0.45}
            metalness={0.7}
          />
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
                  {/* Cono de linterna: nace estrecho en el lente (0.05) y se abre hacia el frente (1.75) */}
                  <mesh position={[0, 2.75, 0]}>
                    <cylinderGeometry args={[1.75, 0.05, 5.2, 22, 1, true]} />
                    <meshBasicMaterial
                      color="#E0F2FE"
                      transparent
                      opacity={0.14}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                      blending={THREE.AdditiveBlending}
                    />
                  </mesh>
                  {/* Proyección luminosa en el suelo delante del oficial */}
                  <mesh position={[0, 4.35, 0.48]} rotation={[Math.PI / 2, 0, 0]} scale={[1.35, 1.65, 1]}>
                    <circleGeometry args={[1.2, 18]} />
                    <meshBasicMaterial
                      color="#E0F2FE"
                      transparent
                      opacity={0.16}
                      depthWrite={false}
                      blending={THREE.AdditiveBlending}
                    />
                  </mesh>
                  {/* Luz real proyectada al frente sobre el piso/muebles, nunca hacia el oficial */}
                  <pointLight
                    position={[0, 3.6, 0.3]}
                    color="#BAE6FD"
                    intensity={3.0}
                    distance={5.5}
                    decay={1.8}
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
  const esIzq = lado === 'izquierda'
  const s = esIzq ? -1 : 1
  // Dedos anatómicos de mano normal humana con 2 falanges y uñas sutiles
  const dedos = [
    { x: s * 0.018, zOff: -0.002, l1: 0.023, l2: 0.016, grosor: 0.007, sep: s * 0.05 },
    { x: s * 0.006, zOff: 0.0, l1: 0.026, l2: 0.018, grosor: 0.0072, sep: s * 0.01 },
    { x: -s * 0.0065, zOff: -0.002, l1: 0.024, l2: 0.016, grosor: 0.0067, sep: -s * 0.02 },
    { x: -s * 0.0185, zOff: -0.005, l1: 0.019, l2: 0.013, grosor: 0.0058, sep: -s * 0.06 },
  ]

  return (
    <group
      ref={manoRef}
      position={[esIzq ? -0.19 : 0.18, esIzq ? -0.19 : -0.18, esIzq ? -0.275 : -0.265]}
      rotation={[esIzq ? 0.28 : 0.34, esIzq ? 0.34 : -0.28, esIzq ? -0.26 : 0.16]}
    >
      {/* Manga sastre oscura extendida hasta el hombro para que nunca se corte al golpear */}
      <mesh position={[0, 0, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.026, 0.044, 0.52, 18]} />
        <meshStandardMaterial color="#14161E" roughness={0.74} metalness={0.08} />
      </mesh>
      {/* Puño blanco sutil sobresaliendo de la chaqueta */}
      <mesh position={[0, 0, -0.078]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0245, 0.0258, 0.02, 18]} />
        <meshStandardMaterial color="#E5E7EB" roughness={0.56} metalness={0.04} />
      </mesh>
      {/* Muñeca cubierta con guante táctico oscuro */}
      <mesh position={[0, 0, -0.104]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.0215, 0.0235, 0.046, 16]} />
        <meshStandardMaterial color="#1D1A18" roughness={0.78} metalness={0.06} />
      </mesh>

      {/* Reloj inteligente de lujo en muñeca izquierda */}
      {esIzq && (
        <group position={[0.004, 0, -0.095]} rotation={[0, 0, -0.22]}>
          <mesh>
            <torusGeometry args={[0.0245, 0.0038, 10, 24]} />
            <meshStandardMaterial color="#18181B" roughness={0.5} metalness={0.45} />
          </mesh>
          <mesh position={[0, 0.0275, 0]}>
            <cylinderGeometry args={[0.0175, 0.0175, 0.0075, 24]} />
            <meshStandardMaterial color="#0A0B0E" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]}>
            <circleGeometry args={[0.0145, 24]} />
            <meshBasicMaterial color="#05070B" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0326, 0]}>
            <ringGeometry args={[0.009, 0.0135, 24]} />
            <meshBasicMaterial color={sabotajeActivo ? '#38BDF8' : '#D8C7B4'} />
          </mesh>
        </group>
      )}

      {/* Palma orgánica en guante táctico oscuro */}
      <mesh position={[0, -0.003, -0.145]} scale={[1.12, 0.54, 1.25]}>
        <sphereGeometry args={[0.0265, 16, 14]} />
        <meshStandardMaterial color="#1B1817" roughness={0.76} metalness={0.05} />
      </mesh>
      {/* Puente dorsal de nudillos */}
      <mesh position={[0, 0.004, -0.168]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.0108, 0.038, 6, 12]} />
        <meshStandardMaterial color="#1F1B1A" roughness={0.74} metalness={0.06} />
      </mesh>

      {/* Pulgar articulado en 2 segmentos */}
      <group position={[s * 0.024, -0.003, -0.138]} rotation={[0.25, s * 0.42, -s * 0.35]}>
        <mesh position={[0, 0, -0.012]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.0074, 0.016, 6, 10]} />
          <meshStandardMaterial color="#1D1A18" roughness={0.76} metalness={0.05} />
        </mesh>
        <group position={[0, 0, -0.022]} rotation={[-0.28, s * 0.12, 0]}>
          <mesh position={[0, 0, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
            <capsuleGeometry args={[0.0066, 0.013, 6, 10]} />
            <meshStandardMaterial color="#211D1B" roughness={0.75} metalness={0.05} />
          </mesh>
        </group>
      </group>

      {/* Cuatro dedos articulados con primera y segunda falange en guante oscuro */}
      <group ref={dedosRef} position={[0, 0.002, -0.168]} rotation={[-0.24, 0, 0]}>
        {dedos.map((d, idx) => (
          <group key={idx} position={[d.x, 0, d.zOff]} rotation={[0, d.sep, 0]}>
            <mesh position={[0, 0, -d.l1 * 0.5]} rotation={[Math.PI / 2, 0, 0]}>
              <capsuleGeometry args={[d.grosor, d.l1, 6, 10]} />
              <meshStandardMaterial color="#1C1918" roughness={0.76} metalness={0.05} />
            </mesh>
            <group position={[0, 0, -d.l1]} rotation={[-0.34, 0, 0]}>
              <mesh position={[0, 0, -d.l2 * 0.5]} rotation={[Math.PI / 2, 0, 0]}>
                <capsuleGeometry args={[d.grosor * 0.88, d.l2, 6, 10]} />
                <meshStandardMaterial color="#201D1B" roughness={0.75} metalness={0.05} />
              </mesh>
            </group>
          </group>
        ))}
      </group>

      {/* Cuchillo táctico 3D en mano derecha (hoja de acero cepillado y empuñadura ergonómica) */}
      {!esIzq && (
        <group position={[0.002, -0.004, -0.158]} rotation={[-0.92, 0.16, -0.14]}>
          {/* Pomo inferior metálico */}
          <mesh position={[0, -0.068, 0]}>
            <cylinderGeometry args={[0.011, 0.013, 0.014, 14]} />
            <meshStandardMaterial color="#9CA3AF" metalness={0.88} roughness={0.22} />
          </mesh>
          {/* Empuñadura ergonómica oscura */}
          <mesh position={[0, -0.012, 0]}>
            <cylinderGeometry args={[0.0105, 0.0115, 0.1, 14]} />
            <meshStandardMaterial color="#141417" roughness={0.85} metalness={0.08} />
          </mesh>
          {/* Anillo dorado sutil */}
          <mesh position={[0, 0.036, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.011, 0.0018, 8, 18]} />
            <meshStandardMaterial color="#D8C7B4" metalness={0.9} roughness={0.2} />
          </mesh>
          {/* Guarda protectora metálica */}
          <mesh position={[0, 0.044, 0]}>
            <boxGeometry args={[0.014, 0.008, 0.042]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.92} roughness={0.18} />
          </mesh>
          {/* Hoja de acero cepillado */}
          <mesh position={[0, 0.12, 0.002]} scale={[0.38, 1, 1]}>
            <boxGeometry args={[0.012, 0.145, 0.026]} />
            <meshStandardMaterial color="#E2E8F0" metalness={0.95} roughness={0.16} />
          </mesh>
          {/* Punta afilada de la hoja */}
          <mesh position={[0, 0.214, 0.002]} scale={[0.38, 1, 0.9]}>
            <coneGeometry args={[0.014, 0.046, 4]} />
            <meshStandardMaterial color="#F1F5F9" metalness={0.96} roughness={0.14} />
          </mesh>
        </group>
      )}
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
  sensibilidad = 1.0,
  dificultad = 'normal',
  alCambiarCercano,
  alCompletarRobo,
  alRobarExtra,
  alActivarSabotaje,
  alGolpearPolicia,
  alPaso,
  alAbrirPuerta,
  alRadioPolicia,
  alEmergencia,
  alActualizarPeligro,
  alClickCerradura,
  alCambiarEscondido,
  alSaltar,
  alAterrizar,
  alPasoPolicia,
  alActualizarSabotaje,
  alActualizarTiempo,
  alActualizarSigilo,
  alTerminarRonda,
  esMovil = false,
}: PropiedadesEscenaAtraco & { esMovil?: boolean }) {
  const { camera, scene } = useThree()
  const niebla = useMemo(() => new THREE.FogExp2('#050608', 0.022), [])

  const manosRef = useRef<THREE.Group | null>(null)
  const manoIzqRef = useRef<THREE.Group | null>(null)
  const manoDerRef = useRef<THREE.Group | null>(null)
  const dedosIzqRef = useRef<THREE.Group | null>(null)
  const dedosDerRef = useRef<THREE.Group | null>(null)

  const puertaIzqRef = useRef<THREE.Group | null>(null)
  const puertaDerRef = useRef<THREE.Group | null>(null)
  const rejaEntradaRef = useRef<THREE.Group | null>(null)
  const luzEmergenciaRef = useRef<THREE.PointLight | null>(null)
  const luzPatrullaExtRef = useRef<THREE.PointLight | null>(null)
  const aroTechoMatRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([])

  const laserRefs = useRef<(THREE.Group | null)[]>([])
  const camConoRefs = useRef<(THREE.Group | null)[]>([])
  const camCabezalRefs = useRef<(THREE.Group | null)[]>([])
  const rotorRef = useRef<THREE.Group | null>(null)
  const rotorTraseroRef = useRef<THREE.Group | null>(null)

  const policiaGrupoRefs = useRef<(THREE.Group | null)[]>([])
  const policiaPiernaIzqRefs = useRef<(THREE.Group | null)[]>([])
  const policiaPiernaDerRefs = useRef<(THREE.Group | null)[]>([])
  const policiaBrazoIzqRefs = useRef<(THREE.Group | null)[]>([])
  const policiaBrazoDerRefs = useRef<(THREE.Group | null)[]>([])
  const policiaCabezaRefs = useRef<(THREE.Group | null)[]>([])
  const policiaBalizaRefs = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const policiaLinternaRefs = useRef<(THREE.Group | null)[]>([])
  const policiaIndicadorRefs = useRef<(THREE.Sprite | null)[]>([])
  const obstaculoRefs = useRef<(THREE.Group | null)[]>([])
  const dificultadCfg = CONFIG_DIFICULTADES[dificultad] ?? CONFIG_DIFICULTADES.normal

  const rutasActivas = useMemo(
    () => (dificultad === 'tryhard' ? [...RUTAS_POLICIA, ...RUTAS_TRYHARD_EXTRA] : RUTAS_POLICIA),
    [dificultad],
  )

  const crearEstadoInicialPolicias = (rutas: RutaPatrullaPolicia[]): PoliciaEnVivo[] =>
    rutas.map((r) => {
      const idxInicio = Math.floor(Math.random() * r.puntos.length)
      const sentido: 1 | -1 = Math.random() < 0.5 ? 1 : -1
      const idxSig = (idxInicio + sentido + r.puntos.length) % r.puntos.length
      const [x0, z0] = r.puntos[idxInicio]
      const [x1, z1] = r.puntos[idxSig]
      return {
        x: x0,
        z: z0,
        yaw: Math.atan2(x1 - x0, z1 - z0),
        indicePunto: idxSig,
        sentidoPatrulla: sentido,
        estado: 'patrulla',
        objetivoX: x1,
        objetivoZ: z1,
        pausaRestante: Math.random() * 0.6,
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
    rejaBajando: 0,
    emergenciaTimer: 0,
    sacudidaTimer: 0,
    inclinacionCam: 0,
    escondido: false,
    clicVipDado: false,
    ultimoInteractuarProbador: false,
    ultimoClicAccion: false,
    ultimaRadioMs: 0,
    ultimoPeligroReportado: false,
    sospecha: 0,
    ultimaSospechaReportada: 0,
    ultimoDisparo180: 0,
    giroResidual: 0,
    ultimoDisparoGolpe: 0,
    posY: 0,
    velY: 0,
    enSuelo: true,
    obstaculosDanados: [false, false, false, false],
    obstaculosPos: OBSTACULOS_PISO.map((o) => ({ x: o.x0, z: o.z0, vx: o.vx, vz: o.vz })),
    posAntesProbador: null as { x: number; z: number; yaw: number } | null,
    capturando: null as { x: number; z: number; timer: number } | null,
    golpeAnimTimer: 0,
    contactoPoliciaTimer: 0,
    transcurrido: 0,
    iniciado: false,
    tiempoRestante: dificultadCfg.tiempoSeg,
    ultimoSegundoReportado: dificultadCfg.tiempoSeg,
    sabotajeTimer: 0,
    sabotajeEnfriamiento: 0,
    ultimoSabotajeReportado: 0,
    ultimoEnfriamientoReportado: 0,
    claveAccion: null as string | null,
    tiempoAccion: 0,
    ultimaClaveCercana: null as string | null,
    fasePaso: 0,
    ultimoPasoIdx: 0,
    puertaAbiertaSonada: false,
    policias: crearEstadoInicialPolicias(rutasActivas),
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
      rejaBajando: 0,
      emergenciaTimer: 0,
      sacudidaTimer: 0,
      inclinacionCam: 0,
      escondido: false,
      clicVipDado: false,
      ultimoInteractuarProbador: false,
      ultimoClicAccion: false,
      ultimaRadioMs: 0,
      ultimoPeligroReportado: false,
      sospecha: 0,
      ultimaSospechaReportada: 0,
      ultimoDisparo180: entradaRef.current.disparoGiro180,
      giroResidual: 0,
      ultimoDisparoGolpe: entradaRef.current.disparoGolpe,
      posY: 0,
      velY: 0,
      enSuelo: true,
      obstaculosDanados: [false, false, false, false],
      obstaculosPos: OBSTACULOS_PISO.map((o) => ({ x: o.x0, z: o.z0, vx: o.vx, vz: o.vz })),
      posAntesProbador: null,
      capturando: null,
      golpeAnimTimer: 0,
      contactoPoliciaTimer: 0,
      transcurrido: 0,
      iniciado: false,
      tiempoRestante: dificultadCfg.tiempoSeg,
      ultimoSegundoReportado: dificultadCfg.tiempoSeg,
      sabotajeTimer: 0,
      sabotajeEnfriamiento: 0,
      ultimoSabotajeReportado: 0,
      ultimoEnfriamientoReportado: 0,
      claveAccion: null,
      tiempoAccion: 0,
      ultimaClaveCercana: null,
      fasePaso: 0,
      ultimoPasoIdx: 0,
      puertaAbiertaSonada: false,
      policias: crearEstadoInicialPolicias(rutasActivas),
      terminado: false,
    }
    camera.rotation.order = 'YXZ'
    camera.position.set(APARICION_EXTERIOR.x, 1.64, APARICION_EXTERIOR.z)
    camera.rotation.set(-0.03, 0, 0)
    if (anilloProgresoRef.current) {
      anilloProgresoRef.current.style.strokeDashoffset = '113.1'
    }
  }, [idRonda, camera, anilloProgresoRef, entradaRef, dificultadCfg.tiempoSeg, rutasActivas])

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
  const texturaMarmol = useMemo(() => crearTexturaMarmolPiso(), [])
  const texturaAlerta = useMemo(() => crearTexturaIndicador('?', '#F59E0B'), [])
  const texturaPersecucion = useMemo(() => crearTexturaIndicador('!', '#EF4444'), [])

  useEffect(() => {
    return () => {
      texturaSalida?.dispose()
      texturaLetreroNorth?.dispose()
      texturaPolicia?.dispose()
      texturaMarmol?.dispose()
      texturaAlerta?.dispose()
      texturaPersecucion?.dispose()
    }
  }, [texturaSalida, texturaLetreroNorth, texturaPolicia, texturaMarmol, texturaAlerta, texturaPersecucion])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.033)
    const sim = simRef.current
    if (!jugando || sim.terminado) return

    // Transición cinemática breve al ser capturado por un oficial (0.65s)
    if (sim.capturando) {
      sim.capturando.timer += dt
      const yawHaciaPolicia = Math.atan2(sim.x - sim.capturando.x, sim.z - sim.capturando.z)
      sim.yaw = girarHaciaYaw(sim.yaw, yawHaciaPolicia, 9.5, dt)
      sim.pitch = THREE.MathUtils.damp(sim.pitch, -0.05, 8, dt)
      camera.rotation.set(sim.pitch, sim.yaw, 0.045 * Math.sin(sim.capturando.timer * 14))
      if (sim.capturando.timer >= 0.65) {
        sim.terminado = true
        alTerminarRonda('policia')
      }
      return
    }

    sim.transcurrido += dt
    if (!sim.iniciado && sim.z <= FACHADA_Z) {
      sim.iniciado = true
    }
    if (sim.iniciado) {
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
      sim.yaw -= ent.deltaVistaX * 0.0032 * sensibilidad
      sim.pitch = THREE.MathUtils.clamp(sim.pitch - ent.deltaVistaY * 0.0028 * sensibilidad, -0.88, 0.78)
      ent.deltaVistaX = 0
      ent.deltaVistaY = 0
    }
    const dirGiro = (ent.girarIzquierda ? 1 : 0) - (ent.girarDerecha ? 1 : 0)
    if (dirGiro !== 0) {
      sim.yaw += dirGiro * 2.3 * dt
    }

    if (ent.saltar && sim.enSuelo && !sim.escondido) {
      sim.velY = 6.8
      sim.enSuelo = false
      ent.agacharse = false
      alSaltar?.()
    }
    sim.agachado = ent.agacharse && sim.enSuelo
    if (!sim.enSuelo) {
      sim.velY -= 18.0 * dt
      sim.posY += sim.velY * dt
      if (sim.posY <= 0) {
        sim.posY = 0
        sim.velY = 0
        sim.enSuelo = true
        alAterrizar?.()
      }
    }
    sim.camY = sim.posY + THREE.MathUtils.damp(sim.camY - sim.posY, sim.agachado ? 1.04 : 1.64, 12, dt)

    // 2. Desplazamiento en primera persona y colisiones con puertas/mobiliario
    const impulsoRueda = ent.impulsoRueda
    ent.impulsoRueda = 0

    const fEntrada = (ent.adelante ? 1 : 0) - (ent.atras ? 1 : 0) - ent.joyY + impulsoRueda
    const sEntrada = (ent.derecha ? 1 : 0) - (ent.izquierda ? 1 : 0) + ent.joyX
    const fwdX = -Math.sin(sim.yaw)
    const fwdZ = -Math.cos(sim.yaw)
    const rgtX = Math.cos(sim.yaw)
    const rgtZ = -Math.sin(sim.yaw)

    let mx = sim.escondido ? 0 : fwdX * fEntrada + rgtX * sEntrada
    let mz = sim.escondido ? 0 : fwdZ * fEntrada + rgtZ * sEntrada
    const mag = Math.hypot(mx, mz)
    if (mag > 1) {
      mx /= mag
      mz /= mag
    }

    if (ent.correr && mag > 0.1) {
      sim.agachado = false
      ent.agacharse = false
    }
    const corriendo = !sim.agachado && ent.correr && mag > 0.1
    const velocidad = sim.agachado ? 3.25 : corriendo ? 8.8 : 5.15
    if (camera instanceof THREE.PerspectiveCamera) {
      const fovObjetivo = corriendo ? 80 : sim.agachado ? 71 : 74
      if (Math.abs(camera.fov - fovObjetivo) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, fovObjetivo, 8, dt)
        camera.updateProjectionMatrix()
      }
    }
    let sigX = THREE.MathUtils.clamp(sim.x + mx * velocidad * dt, -LIMITE_X_ARENA, LIMITE_X_ARENA)
    let sigZ = THREE.MathUtils.clamp(sim.z + mz * velocidad * dt, LIMITE_Z_FONDO, LIMITE_Z_CALLE)

    const cierrePuertas = botinSetRef.current.size > 0 && sim.sabotajeTimer <= 0

    if (cierrePuertas) {
      // Cierre de emergencia al robar la primera prenda: sella la fachada frontal
      const barrera = resolverColisionCirculoAABB(sigX, sigZ, RADIO_JUGADOR, 0, FACHADA_Z, 10.5, 0.34)
      sigX = barrera.x
      sigZ = barrera.z
    } else if (Math.abs(sigX) > SEMIANCHO_PUERTA - RADIO_JUGADOR) {
      const izq = resolverColisionCirculoAABB(sigX, sigZ, RADIO_JUGADOR, -6.15, FACHADA_Z, 4.3, 0.34)
      sigX = izq.x
      sigZ = izq.z
      const der = resolverColisionCirculoAABB(sigX, sigZ, RADIO_JUGADOR, 6.15, FACHADA_Z, 4.3, 0.34)
      sigX = der.x
      sigZ = der.z
    }

    const deseaAbrirPuerta = !cierrePuertas && Math.abs(sigZ - FACHADA_Z) < 4.2 && Math.abs(sigX) < 3.4 ? 1 : 0
    if (deseaAbrirPuerta === 1 && !sim.puertaAbiertaSonada) {
      sim.puertaAbiertaSonada = true
      alAbrirPuerta?.()
    } else if (deseaAbrirPuerta === 0 && sim.aperturaPuerta < 0.05) {
      sim.puertaAbiertaSonada = false
    }
    sim.aperturaPuerta = THREE.MathUtils.damp(sim.aperturaPuerta, deseaAbrirPuerta, 7, dt)
    if (puertaIzqRef.current) puertaIzqRef.current.position.x = -0.96 - sim.aperturaPuerta * 1.45
    if (puertaDerRef.current) puertaDerRef.current.position.x = 0.96 + sim.aperturaPuerta * 1.45
    sim.rejaBajando = THREE.MathUtils.damp(sim.rejaBajando, cierrePuertas ? 1 : 0, 5.5, dt)
    if (rejaEntradaRef.current) {
      rejaEntradaRef.current.position.y = 3.55 - sim.rejaBajando * 1.85
    }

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

    // Robots aspiradora redondos: patrullan en todas direcciones (X y Z)
    for (let oi = 0; oi < OBSTACULOS_PISO.length; oi++) {
      const danado = sim.obstaculosDanados[oi]
      const st = sim.obstaculosPos[oi]
      if (!danado && st) {
        st.x += st.vx * dt
        st.z += st.vz * dt
        if (st.x > 6.8 || st.x < -6.8) {
          st.x = THREE.MathUtils.clamp(st.x, -6.8, 6.8)
          st.vx = -st.vx
        }
        if (st.z > 7.8 || st.z < -51.2) {
          st.z = THREE.MathUtils.clamp(st.z, -51.2, 7.8)
          st.vz = -st.vz
        }
      }
      const grp = obstaculoRefs.current[oi]
      if (grp && st) {
        if (danado) {
          grp.scale.y = THREE.MathUtils.damp(grp.scale.y, 0.22, 10, dt)
        } else {
          grp.position.set(st.x, 0, st.z)
          grp.rotation.y += dt * 3.6
          grp.scale.y = 1
        }
      }
      if (!danado && st && !sim.escondido) {
        const dxo = sim.x - st.x
        const dzo = sim.z - st.z
        const distObs = Math.hypot(dxo, dzo)
        // Radar de proximidad en piso: si pasas cerca sin saltar, avisa a los policías
        if (sim.sabotajeTimer <= 0 && sim.transcurrido > 0.8 && distObs < 1.5 && sim.posY < 0.34) {
          const ahoraMs = performance.now()
          if (ahoraMs - sim.ultimaRadioMs > 1600) {
            sim.ultimaRadioMs = ahoraMs
            alRadioPolicia?.()
            sim.emergenciaTimer = Math.max(sim.emergenciaTimer, 4.2)
          }
          for (const pol of sim.policias) {
            if (pol.estado === 'noqueado') continue
            pol.estado = 'alerta'
            pol.objetivoX = sim.x
            pol.objetivoZ = sim.z
            pol.alertaTimer = 5.5
          }
        }
        if (distObs < 0.92) {
          if (sim.posY >= 0.34 && sim.velY <= 0.6) {
            sim.obstaculosDanados[oi] = true
            sim.velY = 4.6
            sim.enSuelo = false
            sim.sacudidaTimer = 0.24
            alGolpearPolicia()
            for (const pol of sim.policias) {
              if (pol.estado === 'noqueado') continue
              pol.estado = 'alerta'
              pol.objetivoX = st.x
              pol.objetivoZ = st.z
              pol.alertaTimer = 5.0
            }
          } else if (sim.posY < 0.4) {
            const nx = distObs > 0.01 ? dxo / distObs : 0
            const nz = distObs > 0.01 ? dzo / distObs : 1
            sim.x = THREE.MathUtils.clamp(st.x + nx * 0.98, -LIMITE_X_ARENA, LIMITE_X_ARENA)
            sim.z = THREE.MathUtils.clamp(st.z + nz * 0.98, LIMITE_Z_FONDO, LIMITE_Z_CALLE)
            st.vx = -st.vx
            st.vz = -st.vz
            sim.sospecha = Math.min(0.95, sim.sospecha + 0.14)
            sim.sacudidaTimer = 0.16
          }
        }
      }
    }
    if (mag > 0.08) {
      sim.fasePaso += dt * (sim.agachado ? 7.0 : ent.correr ? 14 : 9.5)
      const pasoIdx = Math.floor(sim.fasePaso / Math.PI)
      if (pasoIdx !== sim.ultimoPasoIdx) {
        sim.ultimoPasoIdx = pasoIdx
        if (!sim.agachado && mag > 0.25) alPaso?.(ent.correr)
      }
    }

    // 3. Animación de golpe por la espalda [F] y manos de primera persona
    if (sim.golpeAnimTimer > 0) {
      sim.golpeAnimTimer = Math.max(0, sim.golpeAnimTimer - dt)
    }
    if (sim.sacudidaTimer > 0) {
      sim.sacudidaTimer = Math.max(0, sim.sacudidaTimer - dt)
    }

    const objetivoRoll = -sEntrada * (ent.correr ? 0.036 : 0.02) - dirGiro * 0.022
    sim.inclinacionCam = THREE.MathUtils.damp(sim.inclinacionCam, objetivoRoll, 9, dt)
    const sacudida =
      sim.sacudidaTimer > 0
        ? Math.sin(sim.transcurrido * 58) * 0.024 * (sim.sacudidaTimer / 0.28)
        : 0

    const ampBob = sim.agachado ? 0.018 : 0.032
    const bobY = mag > 0.08 ? Math.sin(sim.fasePaso * 2) * ampBob : Math.sin(sim.transcurrido * 2.0) * 0.006
    const bobX = mag > 0.08 ? Math.cos(sim.fasePaso) * 0.018 : 0
    const impactoSeno = sim.golpeAnimTimer > 0 ? Math.sin((sim.golpeAnimTimer / 0.28) * Math.PI) : 0
    camera.position.set(sim.x + rgtX * bobX, sim.camY + bobY + sacudida * 0.5, sim.z + rgtZ * bobX)
    camera.rotation.set(
      sim.pitch - impactoSeno * 0.04 + sacudida,
      sim.yaw + sacudida * 0.4,
      sim.inclinacionCam + impactoSeno * 0.035,
    )

    // 4. Detección de interacción cercana (Prenda, Sabotaje o Golpe por la Espalda / Mira directa)
    let policiaEspaldaIdx: number | null = null
    let minEspaldaDist = 3.6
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
        const dotMiraHaciaPolicia = (-dx * fwdX + -dz * fwdZ) / dist
        // Detrás/costado del oficial O apuntándole directo con la mira cercana
        if (dotPosicion < 0.15 || dotMiraHaciaPolicia > 0.72) {
          minEspaldaDist = dist
          policiaEspaldaIdx = i
        }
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

    if (ent.disparoGolpe !== sim.ultimoDisparoGolpe) {
      sim.ultimoDisparoGolpe = ent.disparoGolpe
      sim.golpeAnimTimer = 0.28
      if (policiaEspaldaIdx !== null) {
        const objetivo = sim.policias[policiaEspaldaIdx]
        objetivo.estado = 'noqueado'
        objetivo.noqueoRestante = DURACION_NOQUEO_SEG
        objetivo.alertaTimer = 0
        sim.sospecha = sim.sospecha * 0.25
        sim.sacudidaTimer = 0.28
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

    const distSabotaje = Math.hypot(POSICION_SABOTAJE.x - sim.x, POSICION_SABOTAJE.z - sim.z)
    const cercaSabotaje =
      policiaEspaldaIdx === null &&
      !mejorPrenda &&
      distSabotaje < 2.4 &&
      sim.sabotajeEnfriamiento <= 0 &&
      sim.sabotajeTimer <= 0

    let mejorCuadro: (typeof CUADROS_ARTE)[number] | null = null
    for (const cuadro of CUADROS_ARTE) {
      if (botinSetRef.current.has(cuadro.id)) continue
      if (Math.hypot(cuadro.x - sim.x, cuadro.z - sim.z) < 2.65) {
        mejorCuadro = cuadro
        break
      }
    }

    const cercaDinero =
      !botinSetRef.current.has('caja-dinero') &&
      Math.hypot(POSICION_DINERO.x - sim.x, POSICION_DINERO.z - sim.z) < 2.5

    const probadorCercano = PROBADORES_SIGILO.find(
      (pr) => Math.hypot(pr.x - sim.x, pr.z - sim.z) < 2.6,
    )
    const cercaProbador =
      policiaEspaldaIdx === null &&
      !mejorPrenda &&
      !mejorCuadro &&
      !cercaDinero &&
      !cercaSabotaje &&
      (sim.escondido || Boolean(probadorCercano))

    const cercaSalida =
      policiaEspaldaIdx === null &&
      !mejorPrenda &&
      !mejorCuadro &&
      !cercaDinero &&
      !cercaSabotaje &&
      !cercaProbador &&
      (botinSetRef.current.size > 0 || sim.tiempoRestante <= 20) &&
      sim.z <= -53.2 &&
      Math.abs(sim.x) <= 2.4

    const sigClave =
      policiaEspaldaIdx !== null
        ? `policia-${policiaEspaldaIdx}`
        : mejorPrenda
          ? mejorPrenda.id
          : mejorCuadro
            ? mejorCuadro.id
            : cercaDinero
              ? 'caja-dinero'
              : cercaSabotaje
                ? 'sabotaje'
                : cercaProbador
                  ? sim.escondido
                    ? 'probador-salir'
                    : 'probador-entrar'
                  : cercaSalida
                    ? 'salida'
                    : null

    if (sigClave !== sim.ultimaClaveCercana) {
      sim.ultimaClaveCercana = sigClave
      if (policiaEspaldaIdx !== null) {
        alCambiarCercano({ tipo: 'policia', indice: policiaEspaldaIdx })
      } else if (mejorPrenda) {
        alCambiarCercano({ tipo: 'prenda', prenda: mejorPrenda.prenda, esVip: mejorPrenda.esVip })
      } else if (mejorCuadro) {
        alCambiarCercano({
          tipo: 'cuadro',
          id: mejorCuadro.id,
          nombre: mejorCuadro.nombre,
          precio: mejorCuadro.precio,
        })
      } else if (cercaDinero) {
        alCambiarCercano({ tipo: 'dinero', precio: POSICION_DINERO.precio })
      } else if (cercaSabotaje) {
        alCambiarCercano({
          tipo: 'sabotaje',
          enfriamiento: enfTecho,
          activo: sim.sabotajeTimer > 0,
        })
      } else if (cercaProbador) {
        alCambiarCercano({ tipo: 'probador', escondido: sim.escondido })
      } else if (cercaSalida) {
        alCambiarCercano({ tipo: 'salida', etiqueta: 'Puerta SALIDA · Escape' })
      } else {
        alCambiarCercano(null)
      }
    }

    const accionClic = Boolean(ent.ratonIzqAbajo) && policiaEspaldaIdx === null
    const clicNuevo = (ent.interactuar || accionClic) && !sim.ultimoClicAccion
    sim.ultimoClicAccion = ent.interactuar || accionClic

    // Vestidor y panel de sensores requieren mantener [E]; robar y salida son de un solo clic
    if ((cercaProbador || cercaSabotaje) && policiaEspaldaIdx === null && ent.interactuar) {
      if (sim.claveAccion !== sigClave) {
        sim.claveAccion = sigClave
        sim.tiempoAccion = 0
      }
      const requerido = cercaSabotaje ? TIEMPO_SABOTAJE_SEG : 0.45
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
        if (cercaProbador) {
          if (!sim.escondido && probadorCercano) {
            sim.posAntesProbador = { x: sim.x, z: sim.z, yaw: sim.yaw }
            sim.x = probadorCercano.x
            sim.z = probadorCercano.z
            sim.yaw = probadorCercano.x < 0 ? -Math.PI / 2 : Math.PI / 2
            sim.escondido = true
          } else {
            if (sim.posAntesProbador) {
              sim.x = sim.posAntesProbador.x
              sim.z = sim.posAntesProbador.z
              sim.yaw = sim.posAntesProbador.yaw
            }
            sim.escondido = false
          }
          sim.sospecha = Math.max(0, sim.sospecha - 0.35)
          alCambiarEscondido?.(sim.escondido)
          alCambiarCercano({ tipo: 'probador', escondido: sim.escondido })
          sim.ultimaClaveCercana = sim.escondido ? 'probador-salir' : 'probador-entrar'
        } else {
          alCambiarCercano(null)
          sim.sabotajeTimer = DURACION_SABOTAJE_SEG
          sim.sabotajeEnfriamiento = DURACION_SABOTAJE_SEG + 9.0
          sim.sospecha = 0
          alActivarSabotaje()
        }
      }
    } else if (
      (mejorPrenda || mejorCuadro || cercaDinero || cercaSalida) &&
      policiaEspaldaIdx === null &&
      clicNuevo
    ) {
      if (mejorPrenda?.esVip) alClickCerradura?.()
      sim.claveAccion = null
      sim.tiempoAccion = 0
      sim.ultimaClaveCercana = null
      if (anilloProgresoRef.current) anilloProgresoRef.current.style.strokeDashoffset = '113.1'
      alCambiarCercano(null)
        if (cercaSalida) {
          sim.terminado = true
          alTerminarRonda('escapado')
          return
        } else if (cercaDinero) {
          botinSetRef.current.add('caja-dinero')
          alRobarExtra?.({ id: 'caja-dinero', nombre: 'Efectivo Bóveda NORTH', precio: POSICION_DINERO.precio })
          if (sim.sabotajeTimer <= 0) {
            if (sim.emergenciaTimer <= 0.2) {
              sim.sacudidaTimer = 0.26
              alEmergencia?.()
            }
            sim.emergenciaTimer = 6.5
            for (const pol of sim.policias) {
              if (pol.estado === 'noqueado') continue
              pol.estado = 'alerta'
              pol.objetivoX = sim.x
              pol.objetivoZ = sim.z
              pol.alertaTimer = 6.0
            }
          }
        } else if (mejorCuadro) {
          botinSetRef.current.add(mejorCuadro.id)
          alRobarExtra?.({ id: mejorCuadro.id, nombre: mejorCuadro.nombre, precio: mejorCuadro.precio })
        } else if (cercaSabotaje) {
          sim.sabotajeTimer = DURACION_SABOTAJE_SEG
          sim.sabotajeEnfriamiento = DURACION_SABOTAJE_SEG + 9.0
          sim.sospecha = 0
          alActivarSabotaje()
        } else if (mejorPrenda) {
          botinSetRef.current.add(mejorPrenda.id)
          alCompletarRobo(mejorPrenda.prenda)
          // Robar un pedestal VIP sin sabotear alerta a policías cercanos y activa luces rojas de emergencia
          if (sim.sabotajeTimer <= 0) {
            if (mejorPrenda.esVip || mejorPrenda.estilo === 'pedestal') {
              if (sim.emergenciaTimer <= 0.2) {
                sim.sacudidaTimer = 0.26
                alEmergencia?.()
              }
              sim.emergenciaTimer = 6.5
              for (const pol of sim.policias) {
                if (pol.estado === 'noqueado') continue
                pol.estado = 'alerta'
                pol.objetivoX = mejorPrenda.x
                pol.objetivoZ = mejorPrenda.z
                pol.alertaTimer = 6.0
              }
            }
          }
          if (mejorPrenda.estilo === 'pedestal' && sim.sabotajeTimer <= 0) {
            for (const p of sim.policias) {
              if (p.estado === 'noqueado') continue
              if (Math.hypot(p.x - mejorPrenda.x, p.z - mejorPrenda.z) < 11.0) {
                p.estado = 'alerta'
                p.objetivoX = mejorPrenda.x
                p.objetivoZ = mejorPrenda.z
                p.alertaTimer = 4.6
              }
            }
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
      const esHackSabotaje = sim.tiempoAccion > 0 && sim.claveAccion === 'sabotaje'
      const pulsoAccion = sim.tiempoAccion > 0 ? Math.sin(sim.transcurrido * 14) * 0.032 : 0
      const vaivenMano = Math.sin(sim.fasePaso * 2) * 0.008
      const inclAgachado = sim.agachado ? 0.016 : 0
      if (manoIzqRef.current) {
        manoIzqRef.current.position.z = -0.275 - alcance * (esHackSabotaje ? 0.19 : 0.14)
        manoIzqRef.current.position.y =
          -0.19 + vaivenMano + alcance * (esHackSabotaje ? 0.09 : 0.055) + inclAgachado + pulsoAccion
        manoIzqRef.current.rotation.x = 0.28 + (esHackSabotaje ? -0.35 + pulsoAccion * 3.5 : alcance * -0.18)
      }
      if (manoDerRef.current) {
        manoDerRef.current.position.z =
          -0.265 - alcance * (esHackSabotaje ? 0.04 : 0.16) - impactoSeno * 0.28
        manoDerRef.current.position.y =
          -0.18 - vaivenMano + alcance * (esHackSabotaje ? 0.02 : 0.065) + inclAgachado + impactoSeno * 0.06
        manoDerRef.current.rotation.x = 0.34 - impactoSeno * 1.25 - (esHackSabotaje ? 0 : alcance * 0.22)
        manoDerRef.current.rotation.y = -0.28 + impactoSeno * 0.6
      }
      const agarre = sim.tiempoAccion > 0 && !esHackSabotaje ? Math.sin(sim.transcurrido * 10) * 0.22 : 0
      const flexDedos = -0.38 - alcance * 0.65 - impactoSeno * 0.85 + agarre
      if (dedosIzqRef.current) dedosIzqRef.current.rotation.x = flexDedos
      if (dedosDerRef.current) dedosDerRef.current.rotation.x = flexDedos
    }

    // 5. IA Policial Inteligente + escalación de dificultad al avanzar hacia la salida
    const estaFuera = sim.z > FACHADA_Z + 0.35
    const sensoresActivos = sim.sabotajeTimer <= 0 && !estaFuera && sim.transcurrido > 0.8
    const ruidoCorriendo = !sim.agachado && ent.correr && mag > 0.45
    const ruidoRapidoCerca = !sim.agachado && mag > 0.55
    const factorIntensidad =
      (1 +
        Math.min(0.28, botinSetRef.current.size * 0.07 + (sim.z < -12 ? 0.14 : 0)) +
        (sim.emergenciaTimer > 0 ? 0.16 : 0)) *
      dificultadCfg.factorPatrulla
    const ocultoPorHumoOProbador = sim.escondido
    const semillaRonda = idRonda * 1.37

    const estadosRadarPolicia: { x: number; z: number; yaw: number; estado: EstadoPolicia }[] = []
    let avistadoEsteFrame = false
    let maxSubidaSospecha = 0

    for (let i = 0; i < sim.policias.length; i++) {
      const p = sim.policias[i]
      const ruta = rutasActivas[i]
      if (!ruta) continue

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

        const rangoVisionDif = ruta.rangoVision * (dificultad === 'tryhard' ? 1.32 : 1.0)
        const loVe =
          sensoresActivos &&
          !ocultoPorHumoOProbador &&
          dist < rangoVisionDif &&
          dot > ruta.cosMedioAngulo &&
          !hayCoberturaEntre(p.x, p.z, sim.x, sim.z, sim.agachado)

        // Detección auditiva realista: correr fuerte cerca o caminar sin agacharse pegado a su espalda
        const oyeRuido =
          sensoresActivos &&
          !sim.escondido &&
          ((ruidoCorriendo && dist < 5.8) || (ruidoRapidoCerca && dist < 2.15))

        if (sensoresActivos && !ocultoPorHumoOProbador && dist < 0.82) {
          // Gracia breve (~1.65s) al rozar o pegarse a un policía para poder escapar o esconderse
          sim.contactoPoliciaTimer += dt
          avistadoEsteFrame = true
          p.estado = 'alerta'
          p.objetivoX = sim.x
          p.objetivoZ = sim.z
          p.alertaTimer = 4.2
          maxSubidaSospecha = Math.max(maxSubidaSospecha, 1.45)
          if (sim.contactoPoliciaTimer >= 1.65) {
            sim.capturando = { x: p.x, z: p.z, timer: 0 }
            return
          }
        }

        if (loVe) {
          avistadoEsteFrame = true
          // Predice levemente el desplazamiento del jugador al perseguirlo
          const factorPred = p.estado === 'persecucion' ? 1.05 : 0.35
          p.objetivoX = THREE.MathUtils.clamp(sim.x + mx * factorPred, -LIMITE_X_ARENA, LIMITE_X_ARENA)
          p.objetivoZ = THREE.MathUtils.clamp(sim.z + mz * factorPred, LIMITE_Z_FONDO, FACHADA_Z - 0.5)
          p.alertaTimer = 4.6
          const prevEstado = p.estado
          p.estado = sim.sospecha >= 0.4 ? 'persecucion' : 'alerta'
          if (p.estado === 'persecucion' && prevEstado !== 'persecucion') {
            if (sim.emergenciaTimer <= 0.2) alEmergencia?.()
            sim.emergenciaTimer = 6.5
            for (let pi = 0; pi < sim.policias.length; pi++) {
              const pol = sim.policias[pi]
              if (pol.estado === 'noqueado' || pol.estado === 'persecucion') continue
              pol.estado = 'alerta'
              // Flanqueo lateral en oficiales impares para rodear al jugador
              const desvioX = pi % 2 === 1 ? 1.8 : -1.8
              pol.objetivoX = THREE.MathUtils.clamp(sim.x + desvioX, -LIMITE_X_ARENA, LIMITE_X_ARENA)
              pol.objetivoZ = sim.z
              pol.alertaTimer = 6.5
            }
          }
          const cercania = 1 - dist / rangoVisionDif
          const factorAgachado = sim.agachado ? 0.72 : 1.0
          const multTryhard = dificultad === 'tryhard' ? 1.48 : 1.0
          maxSubidaSospecha = Math.max(maxSubidaSospecha, (0.95 + cercania * 0.95) * factorAgachado * multTryhard)
        } else if (oyeRuido && p.estado === 'patrulla') {
          p.estado = 'alerta'
          p.objetivoX = sim.x
          p.objetivoZ = sim.z
          p.alertaTimer = 4.2
          const ahoraMs = performance.now()
          if (ahoraMs - sim.ultimaRadioMs > 1400) {
            sim.ultimaRadioMs = ahoraMs
            alRadioPolicia?.()
          }
        } else if (
          sensoresActivos &&
          p.estado === 'patrulla' &&
          botinSetRef.current.has('caja-dinero') &&
          Math.hypot(p.x - POSICION_DINERO.x, p.z - POSICION_DINERO.z) < 5.2
        ) {
          // Si descubre la bóveda vacía, da la voz de alarma por radio
          p.estado = 'alerta'
          p.objetivoX = sim.x
          p.objetivoZ = sim.z
          p.alertaTimer = 5.5
          const ahoraMs = performance.now()
          if (ahoraMs - sim.ultimaRadioMs > 1400) {
            sim.ultimaRadioMs = ahoraMs
            alRadioPolicia?.()
          }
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
              if (tdist > 0.65) {
                const yawObj = Math.atan2(tdx, tdz)
                p.yaw = girarHaciaYaw(p.yaw, yawObj, 6.8, dt)
                const vel = (p.estado === 'persecucion' ? 3.2 : 2.6) * factorIntensidad
                p.x += (tdx / tdist) * vel * dt
                p.z += (tdz / tdist) * vel * dt
                p.fasePaso += dt * vel * 3.1
              } else if (!loVe) {
                // Al llegar al último punto visto, barre la zona mirando a ambos lados
                p.yaw += Math.sin(sim.transcurrido * 3.6 + i) * dt * 2.4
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
                const azar = Math.random()
                if (azar < 0.32) {
                  // Cambio imprevisto de sentido para evitar patrones fijos
                  p.sentidoPatrulla = p.sentidoPatrulla === 1 ? -1 : 1
                  p.indicePunto = (p.indicePunto + p.sentidoPatrulla + ruta.puntos.length) % ruta.puntos.length
                } else if (azar < 0.56) {
                  // Salto a otro punto aleatorio de su ruta
                  p.indicePunto = (p.indicePunto + 2) % ruta.puntos.length
                } else {
                  p.indicePunto = (p.indicePunto + p.sentidoPatrulla + ruta.puntos.length) % ruta.puntos.length
                }
                p.pausaRestante = 0.2 + Math.random() * 1.15
              } else {
                const yawObj = Math.atan2(wdx, wdz)
                p.yaw = girarHaciaYaw(p.yaw, yawObj, 5.2, dt)
                const velPatrulla = ruta.velocidadPatrulla * factorIntensidad * (0.92 + Math.sin(sim.transcurrido * 0.7 + i) * 0.14)
                p.x += (wdx / wdist) * velPatrulla * dt
                p.z += (wdz / wdist) * velPatrulla * dt
                p.fasePaso += dt * velPatrulla * 3.1
                // Mirada rápida hacia atrás ocasional para que no sea predecible
                if (Math.random() < dt * 0.12) {
                  p.pausaRestante = 0.45 + Math.random() * 0.55
                  p.yaw += (Math.random() < 0.5 ? 1 : -1) * (Math.PI * 0.55)
                }
              }
            }
          }
        }
      }

      estadosRadarPolicia.push({ x: p.x, z: p.z, yaw: p.yaw, estado: p.estado })
      if (p.estado !== 'noqueado') {
        const pasoPol = Math.floor(p.fasePaso / Math.PI)
        if (pasoPol !== p.ultimoPasoIdx) {
          p.ultimoPasoIdx = pasoPol
          const distPol = Math.hypot(sim.x - p.x, sim.z - p.z)
          if (distPol < 14) alPasoPolicia?.(distPol)
        }
      }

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

      const indicador = policiaIndicadorRefs.current[i]
      if (indicador) {
        if (p.estado === 'alerta' && texturaAlerta) {
          indicador.visible = true
          indicador.material.map = texturaAlerta
          indicador.position.y = 2.34 + Math.sin(sim.transcurrido * 6 + i) * 0.05
        } else if (p.estado === 'persecucion' && texturaPersecucion) {
          indicador.visible = true
          indicador.material.map = texturaPersecucion
          indicador.position.y = 2.38 + Math.sin(sim.transcurrido * 10 + i) * 0.06
        } else {
          indicador.visible = false
        }
      }
    }

    if (avistadoEsteFrame) {
      sim.sospecha = Math.min(1, sim.sospecha + maxSubidaSospecha * dt)
      if (sim.sospecha >= 1) {
        let captor = sim.policias[0]
        let minD = Infinity
        for (const p of sim.policias) {
          if (p.estado === 'noqueado') continue
          const d = Math.hypot(p.x - sim.x, p.z - sim.z)
          if (d < minD) {
            minD = d
            captor = p
          }
        }
        sim.capturando = { x: captor.x, z: captor.z, timer: 0 }
        return
      }
    } else {
      sim.sospecha = Math.max(0, sim.sospecha - 0.65 * dt)
    }

    const sospPct = Math.round(sim.sospecha * 100)
    const contactoPct = Math.min(100, Math.round((sim.contactoPoliciaTimer / 1.65) * 100))
    if (
      Math.abs(sospPct - sim.ultimaSospechaReportada) >= 2 ||
      sim.agachado !== sim.ultimoAgachadoReportado ||
      estaFuera !== sim.ultimoExteriorReportado ||
      contactoPct > 0
    ) {
      sim.ultimaSospechaReportada = sospPct
      sim.ultimoAgachadoReportado = sim.agachado
      sim.ultimoExteriorReportado = estaFuera
      alActualizarSigilo(sospPct, sim.agachado, estaFuera, contactoPct)
    }

    // 6. Cámaras con trayectorias Lissajous asimétricas, láseres multiarmónicos y rotor acelerado
    const posCamaras: { x: number; z: number; r: number }[] = []
    const posLaseres: { z: number; minX: number; maxX: number }[] = []

    for (let i = 0; i < BARRIDOS_CAMARA.length; i++) {
      const sp = BARRIDOS_CAMARA[i]
      const tx = sim.transcurrido * sp.frecX * factorIntensidad + sp.fase + semillaRonda
      const tz = sim.transcurrido * sp.frecZ * factorIntensidad + sp.fase * 1.4 + semillaRonda
      const sx = sp.baseX + Math.cos(tx) * sp.amplitudX * 0.72 + Math.sin(tz * 0.55) * sp.amplitudX * 0.28
      const sz = sp.baseZ + Math.sin(tz) * sp.amplitudZ * 0.76 + Math.cos(tx * 0.65) * sp.amplitudZ * 0.24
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
      const t = sim.transcurrido * factorIntensidad
      const lz =
        lg.zBase +
        Math.sin(t * lg.frec + lg.fase + semillaRonda) * lg.zAmp +
        Math.cos(t * lg.frec2 + lg.fase * 1.7) * lg.zAmp2
      posLaseres.push({ z: lz, minX: lg.minX, maxX: lg.maxX })

      const lgrp = laserRefs.current[i]
      if (lgrp) lgrp.position.set(0, 0, lz)

      if (sensoresActivos && Math.abs(sim.z - lz) < 0.34 && sim.x >= lg.minX && sim.x <= lg.maxX) {
        sim.terminado = true
        alTerminarRonda('escaner')
        return
      }
    }

    const angRotor = sim.transcurrido * ROTOR_CENTRAL.velocidad * factorIntensidad
    if (rotorRef.current) rotorRef.current.rotation.y = -angRotor
    const angRotorTrasero = sim.transcurrido * ROTOR_TRASERO.velocidad * factorIntensidad
    if (rotorTraseroRef.current) rotorTraseroRef.current.rotation.y = -angRotorTrasero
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
        const a2 = angRotorTrasero + offset
        const ex2 = ROTOR_TRASERO.x + Math.cos(a2) * ROTOR_TRASERO.largo
        const ez2 = ROTOR_TRASERO.z + Math.sin(a2) * ROTOR_TRASERO.largo
        if (segmentoIntersectaCirculo(ROTOR_TRASERO.x, ROTOR_TRASERO.z, ex2, ez2, sim.x, sim.z, 0.34)) {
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
      corriendo: ruidoCorriendo,
      contactoPct: Math.min(100, Math.round((sim.contactoPoliciaTimer / 1.65) * 100)),
      camaras: posCamaras,
      laseres: posLaseres,
      policias: estadosRadarPolicia,
      anguloRotor: angRotor,
    }

    let algunContactoCercano = false
    let policiaCerca = false
    for (let i = 0; i < sim.policias.length; i++) {
      if (sim.policias[i].estado === 'noqueado') continue
      const dp = Math.hypot(sim.x - sim.policias[i].x, sim.z - sim.policias[i].z)
      if (dp < 9.0) policiaCerca = true
      if (dp < 0.95) {
        algunContactoCercano = true
      }
    }
    if (policiaCerca !== sim.ultimoPeligroReportado) {
      sim.ultimoPeligroReportado = policiaCerca
      alActualizarPeligro?.(policiaCerca)
    }
    if (!algunContactoCercano && sim.contactoPoliciaTimer > 0) {
      sim.contactoPoliciaTimer = Math.max(0, sim.contactoPoliciaTimer - dt * 1.4)
    }

    if (sim.emergenciaTimer > 0) {
      sim.emergenciaTimer = Math.max(0, sim.emergenciaTimer - dt)
    }
    const parpadeoRojo = sim.emergenciaTimer > 0 && Math.sin(sim.transcurrido * 10) > 0
    if (luzEmergenciaRef.current) {
      luzEmergenciaRef.current.intensity = parpadeoRojo ? 11.0 : 0
    }
    if (luzPatrullaExtRef.current) {
      const patrullaActiva = botinSetRef.current.size > 0 || sim.emergenciaTimer > 0
      if (patrullaActiva) {
        const esAzul = Math.sin(sim.transcurrido * 12) > 0
        luzPatrullaExtRef.current.color.set(esAzul ? '#3B82F6' : '#EF4444')
        luzPatrullaExtRef.current.intensity = 9.0
      } else {
        luzPatrullaExtRef.current.intensity = 0
      }
    }
    aroTechoMatRefs.current.forEach((mat) => {
      if (!mat) return
      if (sim.emergenciaTimer > 0) {
        mat.color.set(parpadeoRojo ? '#FCA5A5' : '#450A0A')
        mat.emissive.set('#EF4444')
        mat.emissiveIntensity = parpadeoRojo ? 2.6 : 0.3
      } else {
        mat.color.set('#FFFFFF')
        mat.emissive.set('#E2E8F0')
        mat.emissiveIntensity = 1.25
      }
    })

    // 7. Escape: solo al cruzar hasta la calle exterior (z >= 18.2) o confirmar [E] en SALIDA
    if (botinSetRef.current.size > 0 && sim.z >= 18.2) {
      sim.terminado = true
      alTerminarRonda('escapado')
    }
  })

  return (
    <>
      <Environment resolution={64} frames={1} environmentIntensity={0.26}>
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#F8FAFC"
          position={[0, 8, -4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[18, 42, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.1}
          color="#D8C7B4"
          position={[0, 5, -16]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={10}
        />
        <Lightformer
          form="rect"
          intensity={0.75}
          color="#9DB4D8"
          position={[-12, 3, -6]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[38, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.75}
          color="#D8C7B4"
          position={[12, 3, -6]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[38, 4, 1]}
        />
      </Environment>

      <ambientLight intensity={0.15} color="#CBD5E1" />
      <hemisphereLight args={['#94A3B8', '#090A0F', 0.16]} />
      <directionalLight position={[6, 12, 14]} intensity={0.28} color="#DBEAFE" />
      <directionalLight position={[-6, 9, -12]} intensity={0.18} color="#FDE68A" />

      <Sparkles
        count={esMovil ? 10 : 32}
        scale={[19, 4.6, 46]}
        position={[0, 2.4, -6]}
        size={1.2}
        speed={0.14}
        opacity={0.32}
        color="#E2E8F0"
      />

      {/* Luces de patrulla exterior al activarse la huida */}
      <pointLight ref={luzPatrullaExtRef} position={[0, 2.4, 14.5]} color="#3B82F6" intensity={0} distance={18} />

      {/* Piso arquitectónico de mármol oscuro vetado + pasillo central extendido NORTH */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -18.5]}>
        <planeGeometry args={[24, 84]} />
        <meshStandardMaterial
          map={texturaMarmol ?? undefined}
          color={texturaMarmol ? '#FFFFFF' : '#0F1016'}
          roughness={0.22}
          metalness={0.72}
          envMapIntensity={1.2}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -22.5]}>
        <planeGeometry args={[3.4, 67]} />
        <meshStandardMaterial color="#141318" roughness={0.84} metalness={0.08} />
      </mesh>
      {[-3.45, 3.45].map((rx) => (
        <mesh key={`guia-${rx}`} rotation={[-Math.PI / 2, 0, 0]} position={[rx, 0.008, -16.5]}>
          <planeGeometry args={[0.045, 54]} />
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
      {/* Auto oscuro de huida: solo aparece afuera al tener botín (nunca al inicio) */}
      {listoParaEscapar &&
        [
          { pos: [0, 0, 19.7] as [number, number, number], rot: Math.PI / 2 },
          { pos: [0, 0, -59.6] as [number, number, number], rot: Math.PI / 2 },
        ].map((veh, vIdx) => (
          <group key={`auto-huida-${vIdx}`} position={veh.pos} rotation={[0, veh.rot, 0]}>
            <mesh position={[0, 0.48, 0]}>
              <boxGeometry args={[1.9, 0.56, 4.35]} />
              <meshStandardMaterial color="#0B0D12" metalness={0.86} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.92, -0.22]}>
              <boxGeometry args={[1.64, 0.46, 2.25]} />
              <meshStandardMaterial color="#0E1118" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.92, -0.22]}>
              <boxGeometry args={[1.68, 0.34, 2.02]} />
              <meshStandardMaterial color="#05070B" metalness={0.95} roughness={0.12} />
            </mesh>
            {[-0.64, 0.64].map((lx) => (
              <group key={`faro-${lx}`}>
                <mesh position={[lx, 0.52, 2.18]}>
                  <boxGeometry args={[0.34, 0.12, 0.04]} />
                  <meshStandardMaterial color="#FFFBEB" emissive="#FDE68A" emissiveIntensity={2.8} />
                </mesh>
                <mesh position={[lx, 0.54, -2.18]}>
                  <boxGeometry args={[0.36, 0.11, 0.04]} />
                  <meshStandardMaterial color="#FCA5A5" emissive="#EF4444" emissiveIntensity={2.6} />
                </mesh>
              </group>
            ))}
            {[
              [-0.92, 1.32],
              [0.92, 1.32],
              [-0.92, -1.32],
              [0.92, -1.32],
            ].map(([wx, wz], idx) => (
              <mesh key={`rueda-${idx}`} position={[wx, 0.3, wz]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.3, 0.3, 0.22, 18]} />
                <meshStandardMaterial color="#18181B" roughness={0.65} metalness={0.45} />
              </mesh>
            ))}
          </group>
        ))}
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
      {/* Farolas urbanas escultóricas y jardineras esféricas en la acera */}
      {[-7.8, 7.8].map((fx) => (
        <group key={`farola-${fx}`} position={[fx, 0, 16.4]}>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.16, 0.22, 0.32, 16]} />
            <meshStandardMaterial color="#181A22" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh position={[0, 2.15, 0]}>
            <cylinderGeometry args={[0.055, 0.085, 3.9, 16]} />
            <meshStandardMaterial color="#1C1E26" metalness={0.85} roughness={0.24} />
          </mesh>
          <mesh position={[0, 4.18, 0]}>
            <sphereGeometry args={[0.24, 20, 20]} />
            <meshStandardMaterial color="#FFF7E6" emissive="#FDE68A" emissiveIntensity={1.7} roughness={0.18} />
          </mesh>
        </group>
      ))}
      {[-4.2, 4.2].map((jx) => (
        <group key={`jardinera-${jx}`} position={[jx, 0, 11.4]}>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.42, 0.32, 0.56, 20]} />
            <meshStandardMaterial color="#181A22" roughness={0.4} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.41, 0.022, 10, 24]} />
            <meshStandardMaterial color="#D8C7B4" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.86, 0]}>
            <sphereGeometry args={[0.38, 18, 16]} />
            <meshStandardMaterial color="#1C2E24" roughness={0.72} metalness={0.05} />
          </mesh>
        </group>
      ))}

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
              <meshStandardMaterial
                color="#BFD7ED"
                transparent
                opacity={0.14}
                roughness={0.12}
                metalness={0.25}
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
            <meshStandardMaterial
              color={listoParaEscapar && !sabotajeActivo ? '#FCA5A5' : '#DBEAFE'}
              transparent
              opacity={listoParaEscapar && !sabotajeActivo ? 0.34 : 0.22}
              roughness={0.14}
              metalness={0.25}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0.78, 0, 0.04]}>
            <cylinderGeometry args={[0.018, 0.018, 1.1, 10]} />
            <meshStandardMaterial
              color={listoParaEscapar && !sabotajeActivo ? '#EF4444' : '#D8C7B4'}
              emissive={listoParaEscapar && !sabotajeActivo ? '#EF4444' : '#000000'}
              emissiveIntensity={1.6}
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>
        </group>
        <group ref={puertaDerRef} position={[0.96, 1.7, -0.02]}>
          <mesh>
            <boxGeometry args={[1.82, 3.32, 0.05]} />
            <meshStandardMaterial
              color={listoParaEscapar && !sabotajeActivo ? '#FCA5A5' : '#DBEAFE'}
              transparent
              opacity={listoParaEscapar && !sabotajeActivo ? 0.34 : 0.22}
              roughness={0.14}
              metalness={0.25}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[-0.78, 0, 0.04]}>
            <cylinderGeometry args={[0.018, 0.018, 1.1, 10]} />
            <meshStandardMaterial
              color={listoParaEscapar && !sabotajeActivo ? '#EF4444' : '#D8C7B4'}
              emissive={listoParaEscapar && !sabotajeActivo ? '#EF4444' : '#000000'}
              emissiveIntensity={1.6}
              metalness={0.9}
              roughness={0.2}
            />
          </mesh>
        </group>
        {/* Reja metálica de cierre frontal que baja al robar sin sabotear */}
        <group ref={rejaEntradaRef} position={[0, 3.55, -0.18]}>
          <mesh position={[0, 1.62, 0]}>
            <boxGeometry args={[3.72, 0.12, 0.08]} />
            <meshStandardMaterial color="#181A22" metalness={0.85} roughness={0.25} />
          </mesh>
          {[-1.5, -1.0, -0.5, 0, 0.5, 1.0, 1.5].map((rx) => (
            <mesh key={`barrote-${rx}`} position={[rx, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 3.3, 8]} />
              <meshStandardMaterial color="#272A36" metalness={0.88} roughness={0.22} />
            </mesh>
          ))}
          {[-1.1, -0.35, 0.4, 1.15].map((ry) => (
            <mesh key={`travesano-${ry}`} position={[0, ry, 0]}>
              <boxGeometry args={[3.68, 0.045, 0.045]} />
              <meshStandardMaterial color="#1F222D" metalness={0.85} roughness={0.28} />
            </mesh>
          ))}
          <mesh position={[0, 1.58, -0.06]}>
            <sphereGeometry args={[0.065, 12, 12]} />
            <meshStandardMaterial
              color={listoParaEscapar && !sabotajeActivo ? '#EF4444' : '#34D399'}
              emissive={listoParaEscapar && !sabotajeActivo ? '#EF4444' : '#10B981'}
              emissiveIntensity={2.0}
            />
          </mesh>
        </group>
      </group>

      {/* Luz de emergencia roja para toda la tienda */}
      <pointLight ref={luzEmergenciaRef} position={[0, 4.6, -15]} color="#EF4444" intensity={0} distance={48} decay={1.2} />

      {/* Techo arquitectónico amplio y aros luminosos */}
      <mesh position={[0, 5.45, -22.5]}>
        <boxGeometry args={[21.4, 0.25, 70]} />
        <meshStandardMaterial color="#090A0F" roughness={0.62} />
      </mesh>
      {[-47.0, -31.0, -18.4, -7.0, 4.4].map((rz, idx) => (
        <mesh key={`aro-${rz}`} rotation={[Math.PI / 2, 0, 0]} position={[0, 5.22, rz]}>
          <torusGeometry args={[2.35, 0.026, 10, 48]} />
          <meshStandardMaterial
            ref={(el) => {
              aroTechoMatRefs.current[idx] = el
            }}
            color="#FFFFFF"
            emissive="#E2E8F0"
            emissiveIntensity={1.25}
          />
        </mesh>
      ))}
      {[-34, -26, -18, -10, -2, 6].map((bz) => (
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

      {/* Islas de exhibición redondeadas, vitrinas y percheros boutique para sigilo */}
      {CUBIERTAS_SIGILO.map((blk, idx) => {
        const esHorizontal = blk.ancho >= blk.fondo
        const largo = Math.max(blk.ancho, blk.fondo)
        const grosor = Math.min(blk.ancho, blk.fondo)
        const radioExtremo = grosor * 0.5
        const cuerpoRecto = Math.max(0.2, largo - grosor)
        const rotY = esHorizontal ? 0 : Math.PI / 2

        return (
          <group key={`cubierta-${idx}`} position={[blk.x, 0, blk.z]} rotation={[0, rotY, 0]}>
            {/* Cuerpo ovalado (estadio): núcleo + extremos cilíndricos suaves */}
            <mesh position={[0, blk.alto * 0.5, 0]}>
              <boxGeometry args={[cuerpoRecto, blk.alto, grosor]} />
              <meshStandardMaterial
                color={blk.cubreDePie ? '#151720' : '#1B1E28'}
                roughness={0.34}
                metalness={0.52}
              />
            </mesh>
            {[-cuerpoRecto * 0.5, cuerpoRecto * 0.5].map((cx, ci) => (
              <mesh key={`ext-${ci}`} position={[cx, blk.alto * 0.5, 0]}>
                <cylinderGeometry args={[radioExtremo, radioExtremo, blk.alto, 20]} />
                <meshStandardMaterial
                  color={blk.cubreDePie ? '#151720' : '#1B1E28'}
                  roughness={0.34}
                  metalness={0.52}
                />
              </mesh>
            ))}
            {/* Zócalo metálico inferior y moldura superior cálida */}
            <mesh position={[0, blk.alto + 0.02, 0]}>
              <boxGeometry args={[cuerpoRecto, 0.04, grosor + 0.06]} />
              <meshStandardMaterial color="#D8C7B4" metalness={0.85} roughness={0.24} />
            </mesh>
            {[-cuerpoRecto * 0.5, cuerpoRecto * 0.5].map((cx, ci) => (
              <mesh key={`tapa-${ci}`} position={[cx, blk.alto + 0.02, 0]}>
                <cylinderGeometry args={[radioExtremo + 0.03, radioExtremo + 0.03, 0.04, 20]} />
                <meshStandardMaterial color="#D8C7B4" metalness={0.85} roughness={0.24} />
              </mesh>
            ))}
            {blk.cubreDePie ? (
              /* Tótem boutique alto: barra vertical iluminada + aro escultórico superior */
              <>
                <mesh position={[0, blk.alto + 0.34, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.022, 0.022, cuerpoRecto * 0.86, 12]} />
                  <meshStandardMaterial color="#E5E7EB" metalness={0.92} roughness={0.16} />
                </mesh>
                {[-cuerpoRecto * 0.38, cuerpoRecto * 0.38].map((px, pi) => (
                  <mesh key={`poste-${pi}`} position={[px, blk.alto + 0.18, 0]}>
                    <cylinderGeometry args={[0.02, 0.024, 0.34, 12]} />
                    <meshStandardMaterial color="#D8C7B4" metalness={0.88} roughness={0.2} />
                  </mesh>
                ))}
              </>
            ) : (
              /* Mostrador bajo: cúpula de vidrio + busto exhibidor cilíndrico */
              <mesh position={[0, blk.alto + 0.22, 0]}>
                <cylinderGeometry args={[radioExtremo * 0.72, radioExtremo * 0.72, 0.38, 20]} />
                <meshStandardMaterial
                  color="#DBEAFE"
                  transparent
                  opacity={0.22}
                  roughness={0.1}
                  metalness={0.25}
                  depthWrite={false}
                />
              </mesh>
            )}
          </group>
        )
      })}

      {/* Muros laterales extendidos con pilastras cilíndricas y apliques cálidos */}
      <mesh position={[-10.6, 2.7, -22.5]}>
        <boxGeometry args={[0.6, 5.5, 70]} />
        <meshStandardMaterial color="#101118" roughness={0.55} metalness={0.4} />
      </mesh>
      <mesh position={[10.6, 2.7, -22.5]}>
        <boxGeometry args={[0.6, 5.5, 70]} />
        <meshStandardMaterial color="#101118" roughness={0.55} metalness={0.4} />
      </mesh>
      {[-51, -43, -36, -29, -23, -16, -9, -2, 5].map((wz) => (
        <group key={`apliques-${wz}`}>
          {[-10.22, 10.22].map((wx, wi) => (
            <group key={`ap-${wi}`} position={[wx, 0, wz]}>
              <mesh position={[0, 2.7, 0]}>
                <cylinderGeometry args={[0.14, 0.16, 5.4, 16]} />
                <meshStandardMaterial color="#171923" metalness={0.62} roughness={0.34} />
              </mesh>
              <mesh position={[wx < 0 ? 0.12 : -0.12, 2.45, 0]}>
                <sphereGeometry args={[0.085, 14, 14]} />
                <meshStandardMaterial color="#FFF7E6" emissive="#D8C7B4" emissiveIntensity={1.5} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      <mesh position={[-6.4, 2.7, -57.2]}>
        <boxGeometry args={[8.4, 5.5, 0.6]} />
        <meshStandardMaterial color="#0F1016" roughness={0.6} metalness={0.35} />
      </mesh>
      <mesh position={[6.4, 2.7, -57.2]}>
        <boxGeometry args={[8.4, 5.5, 0.6]} />
        <meshStandardMaterial color="#0F1016" roughness={0.6} metalness={0.35} />
      </mesh>

      {/* Cuadros de arte de galería con marco biselado, paspartú y foco propio */}
      {CUADROS_ARTE.map((c, cIdx) => {
        const robado = idsRecolectados.includes(c.id)
        return (
          <group key={c.id} position={[c.x, 2.15, c.z]} rotation={[0, c.rotY, 0]}>
            {/* Lámpara superior de galería */}
            <mesh position={[0, 1.15, 0.22]}>
              <boxGeometry args={[0.72, 0.06, 0.14]} />
              <meshStandardMaterial color="#D8C7B4" metalness={0.88} roughness={0.22} />
            </mesh>
            <mesh position={[0, 1.12, 0.26]}>
              <boxGeometry args={[0.56, 0.025, 0.06]} />
              <meshStandardMaterial color="#FFFBEB" emissive="#FDE68A" emissiveIntensity={1.9} />
            </mesh>
            {/* Marco dorado esculpido (4 listones) + fondo oscuro */}
            <mesh position={[0, 0, -0.02]}>
              <boxGeometry args={[1.56, 1.98, 0.04]} />
              <meshStandardMaterial color="#14151C" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.95, 0.03]}>
              <boxGeometry args={[1.6, 0.09, 0.09]} />
              <meshStandardMaterial color="#D8C7B4" metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[0, -0.95, 0.03]}>
              <boxGeometry args={[1.6, 0.09, 0.09]} />
              <meshStandardMaterial color="#D8C7B4" metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[-0.755, 0, 0.03]}>
              <boxGeometry args={[0.09, 1.98, 0.09]} />
              <meshStandardMaterial color="#D8C7B4" metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[0.755, 0, 0.03]}>
              <boxGeometry args={[0.09, 1.98, 0.09]} />
              <meshStandardMaterial color="#D8C7B4" metalness={0.88} roughness={0.2} />
            </mesh>
            {!robado && (
              <group position={[0, 0, 0.02]}>
                {/* Paspartú crema */}
                <mesh>
                  <planeGeometry args={[1.38, 1.78]} />
                  <meshStandardMaterial color="#E7DFD3" roughness={0.75} />
                </mesh>
                {/* Composición artística en relieve */}
                <mesh position={[0, 0, 0.012]}>
                  <planeGeometry args={[1.12, 1.52]} />
                  <meshStandardMaterial color="#11131A" roughness={0.48} />
                </mesh>
                <mesh position={[cIdx % 2 === 0 ? -0.14 : 0.14, 0.18, 0.02]}>
                  <circleGeometry args={[0.32, 24]} />
                  <meshStandardMaterial color={c.color} emissive={c.color} emissiveIntensity={0.45} metalness={0.45} roughness={0.3} />
                </mesh>
                <mesh position={[cIdx % 2 === 0 ? 0.18 : -0.18, -0.24, 0.024]} rotation={[0, 0, 0.35]}>
                  <planeGeometry args={[0.52, 0.62]} />
                  <meshStandardMaterial color="#D8C7B4" metalness={0.6} roughness={0.28} />
                </mesh>
              </group>
            )}
          </group>
        )
      })}

      {/* Bóveda blindada de efectivo con dial giratorio y fajos de billetes */}
      <group position={[POSICION_DINERO.x, 0, POSICION_DINERO.z]}>
        {/* Cuerpo blindado y zócalo */}
        <mesh position={[0, 0.08, 0]}>
          <boxGeometry args={[2.16, 0.16, 1.3]} />
          <meshStandardMaterial color="#0D0E14" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[1.98, 1.15, 1.12]} />
          <meshStandardMaterial color="#181B26" metalness={0.84} roughness={0.26} />
        </mesh>
        {/* Puerta frontal abierta / marco con dial de combinación */}
        <mesh position={[-1.08, 0.72, 0.72]} rotation={[0, -0.65, 0]}>
          <boxGeometry args={[0.92, 1.04, 0.08]} />
          <meshStandardMaterial color="#272C3A" metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[-1.02, 0.76, 0.78]} rotation={[Math.PI / 2, 0, -0.65]}>
          <cylinderGeometry args={[0.16, 0.16, 0.05, 20]} />
          <meshStandardMaterial color="#D8C7B4" metalness={0.92} roughness={0.18} />
        </mesh>
        {/* LED indicador */}
        <mesh position={[0.78, 1.2, 0.57]}>
          <sphereGeometry args={[0.04, 12, 12]} />
          <meshStandardMaterial
            color={idsRecolectados.includes('caja-dinero') ? '#EF4444' : '#22C55E'}
            emissive={idsRecolectados.includes('caja-dinero') ? '#EF4444' : '#22C55E'}
            emissiveIntensity={2.2}
          />
        </mesh>
        {/* Fajos de billetes con cinta blanca sobre la cubierta */}
        {!idsRecolectados.includes('caja-dinero') &&
          [-0.52, 0, 0.52].map((bx, i) => (
            <group key={`fajo-${i}`} position={[bx, 1.36, 0]}>
              <mesh>
                <boxGeometry args={[0.36, 0.16, 0.54]} />
                <meshStandardMaterial color="#15803D" emissive="#16A34A" emissiveIntensity={0.42} roughness={0.42} />
              </mesh>
              <mesh>
                <boxGeometry args={[0.12, 0.166, 0.548]} />
                <meshStandardMaterial color="#F8FAFC" roughness={0.5} />
              </mesh>
            </group>
          ))}
      </group>

      {/* Robots aspiradora redondos de seguridad patrullando el piso */}
      {OBSTACULOS_PISO.map((ob, idx) => (
        <group
          key={ob.id}
          ref={(el) => {
            obstaculoRefs.current[idx] = el
          }}
          position={[ob.x0, 0, ob.z0]}
        >
          {/* Chasis circular principal */}
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.52, 0.55, 0.2, 28]} />
            <meshStandardMaterial color="#11131B" metalness={0.82} roughness={0.25} />
          </mesh>
          {/* Aro luminoso perimetral */}
          <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.48, 0.025, 10, 28]} />
            <meshStandardMaterial color="#F59E0B" emissive="#F59E0B" emissiveIntensity={1.7} />
          </mesh>
          {/* Cúpula LiDAR superior */}
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.16, 0.18, 0.1, 20]} />
            <meshStandardMaterial color="#1F2430" metalness={0.86} roughness={0.22} />
          </mesh>
          {/* Sensor frontal rojo */}
          <mesh position={[0, 0.28, 0.16]}>
            <sphereGeometry args={[0.042, 12, 12]} />
            <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={2.2} />
          </mesh>
          {/* Aspas laterales de cepillo */}
          <mesh position={[0.42, 0.04, 0.22]}>
            <boxGeometry args={[0.26, 0.02, 0.04]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[-0.42, 0.04, -0.22]}>
            <boxGeometry args={[0.26, 0.02, 0.04]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}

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
      <group position={[0, 0, -56.8]}>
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
            esMovil={esMovil}
          />
        ))}
      </Suspense>

      {/* Vestidores oscuros para ocultarse de los policías */}
      {PROBADORES_SIGILO.map((pr) => (
        <group key={pr.id} position={[pr.x, 0, pr.z]} rotation={[0, pr.rotY, 0]}>
          <mesh position={[-0.75, 1.35, 0]}>
            <boxGeometry args={[0.12, 2.7, 1.4]} />
            <meshStandardMaterial color="#12141C" roughness={0.5} />
          </mesh>
          <mesh position={[0.75, 1.35, 0]}>
            <boxGeometry args={[0.12, 2.7, 1.4]} />
            <meshStandardMaterial color="#12141C" roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.35, -0.68]}>
            <boxGeometry args={[1.6, 2.7, 0.12]} />
            <meshStandardMaterial color="#0E1016" roughness={0.55} />
          </mesh>
          <mesh position={[0, 2.68, 0]}>
            <boxGeometry args={[1.6, 0.12, 1.45]} />
            <meshStandardMaterial color="#161822" roughness={0.45} />
          </mesh>
          {/* Barra dorada y cortina entreabierta */}
          <mesh position={[0, 2.48, 0.65]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 1.46, 10]} />
            <meshStandardMaterial color="#D8C7B4" metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh position={[-0.42, 1.25, 0.65]}>
            <boxGeometry args={[0.62, 2.4, 0.04]} />
            <meshStandardMaterial color="#1D1A18" roughness={0.85} />
          </mesh>
          {/* Espejo interior y percha metálica */}
          <mesh position={[0, 1.45, -0.6]}>
            <planeGeometry args={[0.72, 1.75]} />
            <meshStandardMaterial color="#CBD5E1" metalness={0.95} roughness={0.08} />
          </mesh>
          <mesh position={[0.45, 1.9, -0.58]}>
            <sphereGeometry args={[0.04, 10, 10]} />
            <meshStandardMaterial color="#D8C7B4" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Policías con IA reactiva (3 en Normal, 5 con refuerzos traseros en Tryhard) */}
      {rutasActivas.map((_, i) => (
        <OficialPoliciaActor
          key={`policia-${i}`}
          sabotajeActivo={sabotajeActivo}
          esJefe={i >= 2}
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
          indicadorRef={(el) => {
            policiaIndicadorRefs.current[i] = el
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

      {/* Rotores central y trasero de doble hoja láser */}
      {[
        { cfg: ROTOR_CENTRAL, refObj: rotorRef },
        { cfg: ROTOR_TRASERO, refObj: rotorTraseroRef },
      ].map((rot, rIdx) => (
        <group key={`rotor-${rIdx}`} position={[rot.cfg.x, 0, rot.cfg.z]}>
          <mesh position={[0, 4.95, 0]}>
            <cylinderGeometry args={[0.4, 0.26, 0.5, 24]} />
            <meshStandardMaterial color="#1E2028" metalness={0.85} roughness={0.22} />
          </mesh>
          <group ref={rot.refObj}>
            {[0, Math.PI].map((ang, idx) => (
              <group key={idx} rotation={[0, ang, 0]}>
                <mesh position={[rot.cfg.largo * 0.5, 0.88, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.016, 0.016, rot.cfg.largo, 8]} />
                  <meshBasicMaterial
                    color={sabotajeActivo ? '#38BDF8' : '#F87171'}
                    transparent
                    opacity={sabotajeActivo ? 0.14 : 0.92}
                  />
                </mesh>
                <mesh position={[rot.cfg.largo * 0.5, 0.78, 0]}>
                  <planeGeometry args={[rot.cfg.largo, 1.48]} />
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
      ))}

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
  const esMovilWebView =
    typeof window !== 'undefined' &&
    (window.innerWidth < 860 || window.location.search.includes('app=flutter'))

  return (
    <Canvas
      dpr={esMovilWebView ? 1 : [1, 1.35]}
      camera={{ position: [APARICION_EXTERIOR.x, 1.64, APARICION_EXTERIOR.z], fov: 64, near: 0.06, far: 85 }}
      gl={{
        antialias: !esMovilWebView,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
      onPointerDown={(e) => {
        if (!props.jugando) return
        const lienzo = e.target as HTMLCanvasElement | null
        if (lienzo && lienzo.requestPointerLock && document.pointerLockElement !== lienzo) {
          void Promise.resolve(lienzo.requestPointerLock()).catch(() => {})
        }
      }}
    >
      <MundoAtraco {...props} esMovil={esMovilWebView} />
    </Canvas>
  )
}
