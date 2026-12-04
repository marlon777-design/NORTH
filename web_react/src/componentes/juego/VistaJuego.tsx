/**
 * @file VistaJuego.tsx
 * @description Interfaz completa del modo de sigilo en primera persona ("Atraco Nocturno en NORTH").
 * Gestiona el HUD en vivo, el mini-radar táctico SVG actualizado vía rAF sin re-renders,
 * los controles de teclado/ratón/rueda/táctiles, agacharse [C], girar 180° [V],
 * golpear por la espalda [F] y robar/sabotear [E].
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatearCOP, type PrendaCatalogo } from '../../datos/catalogoNorth'
import EscenaAtraco, {
  APARICION_EXTERIOR,
  CONFIG_DIFICULTADES,
  CUADROS_ARTE,
  CUBIERTAS_SIGILO,
  FACHADA_Z,
  LIMITE_X_ARENA,
  PILARES_COBERTURA,
  POSICION_DINERO,
  POSICION_SABOTAJE,
  PROBADORES_SIGILO,
  PUESTOS_BOTIN,
  type DificultadAtraco,
  type EstadoEntradaAtraco,
  type InstantaneaRadar,
  type InteraccionCercana,
  type MotivoFinRonda,
} from './EscenaAtraco'
import {
  reproducirAcordeEscape,
  reproducirAlarmaEmergencia,
  reproducirAterrizaje,
  reproducirCierreMochila,
  reproducirClickCerradura,
  reproducirEstaticaRadio,
  reproducirGolpeSigilo,
  reproducirLatidoCorazon,
  reproducirPasoMarmol,
  reproducirPasoPolicia,
  reproducirPuertaVidrio,
  reproducirPulsoSabotaje,
  reproducirPulsoTension,
  reproducirSalto,
  reproducirSirenaAlarma,
  reproducirSonidoRobo,
  precargarAudiosJuego,
} from './audioAtraco'

const ID_PRENDA_VIP = PUESTOS_BOTIN.find((p) => p.esVip)?.id ?? null

function calcularBotinTotalCOP(
  lista: PrendaCatalogo[],
  extras: { id: string; nombre: string; precio: number }[],
  dificultad: DificultadAtraco,
): number {
  const multDif = CONFIG_DIFICULTADES[dificultad].multiplicadorBotin
  const basePrendas = lista.reduce(
    (suma, item) => suma + (item.id === ID_PRENDA_VIP ? item.precio * 2 : item.precio),
    0,
  )
  const baseExtras = extras.reduce((suma, ex) => suma + ex.precio, 0)
  return Math.round((basePrendas + baseExtras) * multDif)
}

export const CLAVE_RECORD_ATRACO = 'north_heist_record_cop'
const CLAVE_SENSIBILIDAD = 'north-sensibilidad-juego'
const MIN_PRENDAS_BONO = 5

function leerSensibilidad(): number {
  try {
    const raw = localStorage.getItem(CLAVE_SENSIBILIDAD)
    const v = raw ? Number(raw) : 1.0
    return Number.isFinite(v) && v >= 0.3 && v <= 2.5 ? v : 1.0
  } catch {
    return 1.0
  }
}

interface PropiedadesVistaJuego {
  alIrInicio: () => void
  alIrCatalogo: () => void
}

type EstadoRonda = 'jugando' | MotivoFinRonda

function leerRecordCOP(): number {
  try {
    const bruto = localStorage.getItem(CLAVE_RECORD_ATRACO)
    const valor = bruto ? Number(bruto) : 0
    return Number.isFinite(valor) && valor > 0 ? valor : 0
  } catch {
    return 0
  }
}

function liberarBloqueoPuntero() {
  try {
    if (document.pointerLockElement) {
      document.exitPointerLock()
    }
  } catch {
    // Ignorar errores de liberación
  }
}

const RADAR_Z_MIN = -56.8
const RADAR_Z_SPAN = 77.8
const mapearRadarX = (wx: number) => 45 + (wx / (LIMITE_X_ARENA + 0.7)) * 39
const mapearRadarZ = (wz: number) => 7 + ((wz - RADAR_Z_MIN) / RADAR_Z_SPAN) * 118

export default function VistaJuego({ alIrInicio, alIrCatalogo }: PropiedadesVistaJuego) {
  const [idRonda, setIdRonda] = useState(1)
  const [estadoRonda, setEstadoRonda] = useState<EstadoRonda>('jugando')
  const [briefingAbierto, setBriefingAbierto] = useState(true)
  const [pausado, setPausado] = useState(false)
  const [escondidoProbador, setEscondidoProbador] = useState(false)
  const [sensibilidad, setSensibilidad] = useState<number>(leerSensibilidad)
  const [dificultad, setDificultad] = useState<DificultadAtraco>('normal')
  const [segundosRestantes, setSegundosRestantes] = useState(95)
  const [policiaCerca, setPoliciaCerca] = useState(false)
  const [joyCorriendo, setJoyCorriendo] = useState(false)
  const [listaRobada, setListaRobada] = useState<PrendaCatalogo[]>([])
  const [extrasRobados, setExtrasRobados] = useState<{ id: string; nombre: string; precio: number }[]>([])
  const [cercano, setCercano] = useState<InteraccionCercana>(null)
  const [sabotajeRestante, setSabotajeRestante] = useState(0)
  const [enfriamientoSabotaje, setEnfriamientoSabotaje] = useState(0)
  const [sospechaPct, setSospechaPct] = useState(0)
  const [contactoPct, setContactoPct] = useState(0)
  const [destelloGolpe, setDestelloGolpe] = useState(false)
  const [agachado, setAgachado] = useState(false)
  const [exterior, setExterior] = useState(true)
  const [recordCOP, setRecordCOP] = useState<number>(leerRecordCOP)
  const [nuevoRecord, setNuevoRecord] = useState(false)
  const [destelloAlarma, setDestelloAlarma] = useState(false)
  const [punteroBloqueado, setPunteroBloqueado] = useState(false)
  const [silenciado, setSilenciado] = useState(false)
  const silenciadoRef = useRef(false)
  useEffect(() => {
    silenciadoRef.current = silenciado
  }, [silenciado])
  const [bonoDesbloqueado, setBonoDesbloqueado] = useState<{
    codigo: string
    porcentaje: number
  } | null>(null)
  const [bonoCopiado, setBonoCopiado] = useState(false)

  const botinSetRef = useRef<Set<string>>(new Set())
  const golpesPoliciaRef = useRef(0)
  const listaRobadaRef = useRef<PrendaCatalogo[]>([])
  const extrasRobadosRef = useRef<{ id: string; nombre: string; precio: number }[]>([])
  const anilloProgresoRef = useRef<SVGCircleElement | null>(null)
  const perillaJoyRef = useRef<HTMLDivElement | null>(null)
  const alarmaTimerRef = useRef<number | null>(null)
  const golpeTimerRef = useRef<number | null>(null)
  const maxSospechaRef = useRef(0)
  const dificultadRef = useRef<DificultadAtraco>('normal')
  useEffect(() => {
    dificultadRef.current = dificultad
  }, [dificultad])
  useEffect(() => {
    if (estadoRonda !== 'jugando' || pausado || silenciado) return
    const nivel: 'sigilo' | 'alerta' | 'urgente' =
      contactoPct > 0 ? 'urgente' : sospechaPct > 25 || segundosRestantes <= 15 ? 'alerta' : 'sigilo'
    const intervaloMs = nivel === 'urgente' ? 420 : nivel === 'alerta' ? 620 : 1400
    const timer = window.setInterval(() => {
      reproducirPulsoTension(nivel, silenciadoRef.current)
    }, intervaloMs)
    return () => window.clearInterval(timer)
  }, [estadoRonda, pausado, silenciado, contactoPct, sospechaPct, segundosRestantes])
  useEffect(() => {
    if (estadoRonda !== 'jugando' || pausado || silenciado) return
    const urgenciaTiempo =
      segundosRestantes <= 15 && segundosRestantes < CONFIG_DIFICULTADES[dificultad].tiempoSeg
    if (!policiaCerca && !urgenciaTiempo) return
    const timer = window.setInterval(() => {
      reproducirLatidoCorazon(silenciadoRef.current)
    }, 680)
    return () => window.clearInterval(timer)
  }, [estadoRonda, pausado, silenciado, policiaCerca, segundosRestantes, dificultad])

  const radarJugadorRef = useRef<SVGGElement | null>(null)
  const radarRuidoRef = useRef<SVGCircleElement | null>(null)
  const radarCamarasRef = useRef<(SVGCircleElement | null)[]>([])
  const radarLaseresRef = useRef<(SVGLineElement | null)[]>([])
  const radarPoliciasRef = useRef<(SVGGElement | null)[]>([])
  const radarRotorRef = useRef<SVGLineElement | null>(null)

  const radarRef = useRef<InstantaneaRadar>({
    px: APARICION_EXTERIOR.x,
    pz: APARICION_EXTERIOR.z,
    yaw: 0,
    segundosSabotaje: 0,
    sospecha: 0,
    agachado: false,
    exterior: true,
    camaras: [],
    laseres: [],
    policias: [],
    anguloRotor: 0,
  })

  const origenJoyRef = useRef<{ activo: boolean; x: number; y: number }>({
    activo: false,
    x: 0,
    y: 0,
  })
  const arrastreVistaRef = useRef<{
    activo: boolean
    ultX: number
    ultY: number
    touchId: number | null
  }>({
    activo: false,
    ultX: 0,
    ultY: 0,
    touchId: null,
  })

  const entradaRef = useRef<EstadoEntradaAtraco>({
    adelante: false,
    atras: false,
    izquierda: false,
    derecha: false,
    girarIzquierda: false,
    girarDerecha: false,
    correr: false,
    agacharse: false,
    saltar: false,
    interactuar: false,
    ratonIzqAbajo: false,
    disparoGiro180: 0,
    disparoGolpe: 0,
    impulsoRueda: 0,
    joyX: 0,
    joyY: 0,
    deltaVistaX: 0,
    deltaVistaY: 0,
  })

  const idsRecolectados = useMemo(
    () => [...listaRobada.map((g) => g.id), ...extrasRobados.map((e) => e.id)],
    [listaRobada, extrasRobados],
  )
  const botinActualCOP = useMemo(
    () => calcularBotinTotalCOP(listaRobada, extrasRobados, dificultad),
    [listaRobada, extrasRobados, dificultad],
  )
  const idObjetivo = cercano?.tipo === 'prenda' ? cercano.prenda.id : null

  const reiniciarEntradas = useCallback(() => {
    const giroActual = entradaRef.current.disparoGiro180
    const golpeActual = entradaRef.current.disparoGolpe
    entradaRef.current = {
      adelante: false,
      atras: false,
      izquierda: false,
      derecha: false,
      girarIzquierda: false,
      girarDerecha: false,
      correr: false,
      agacharse: false,
      saltar: false,
      interactuar: false,
      ratonIzqAbajo: false,
      disparoGiro180: giroActual,
      disparoGolpe: golpeActual,
      impulsoRueda: 0,
      joyX: 0,
      joyY: 0,
      deltaVistaX: 0,
      deltaVistaY: 0,
    }
    origenJoyRef.current.activo = false
    arrastreVistaRef.current.activo = false
    if (perillaJoyRef.current) {
      perillaJoyRef.current.style.transform = 'translate3d(0px, 0px, 0px)'
    }
  }, [])

  // Manejadores globales de teclado, ratón y Pointer Lock
  useEffect(() => {
    document.body.style.cursor = 'auto'

    const fijarTecla = (codigo: string, tecla: string, abajo: boolean) => {
      const k = tecla.toLowerCase()
      if (k === 'w' || codigo === 'ArrowUp') entradaRef.current.adelante = abajo
      else if (k === 's' || codigo === 'ArrowDown') entradaRef.current.atras = abajo
      else if (k === 'a') entradaRef.current.izquierda = abajo
      else if (k === 'd') entradaRef.current.derecha = abajo
      else if (codigo === 'ArrowLeft' || k === 'q') entradaRef.current.girarIzquierda = abajo
      else if (codigo === 'ArrowRight') entradaRef.current.girarDerecha = abajo
      else if (codigo === 'Space') entradaRef.current.saltar = abajo
      else if (
        codigo === 'ShiftLeft' ||
        codigo === 'ShiftRight' ||
        codigo === 'ControlLeft' ||
        codigo === 'ControlRight'
      ) {
        entradaRef.current.correr = abajo
      } else if (k === 'e') entradaRef.current.interactuar = abajo
    }

    const alPresionar = (e: KeyboardEvent) => {
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault()
      }
      const k = e.key.toLowerCase()
      if (k === 'p' && !e.repeat) {
        reiniciarEntradas()
        liberarBloqueoPuntero()
        setPausado((prev) => !prev)
        return
      }
      if (k === 'c' && !e.repeat) {
        entradaRef.current.agacharse = !entradaRef.current.agacharse
      } else if ((k === 'v' || k === 'b') && !e.repeat) {
        entradaRef.current.disparoGiro180 += 1
      } else if (k === 'f' && !e.repeat) {
        entradaRef.current.disparoGolpe += 1
      }
      fijarTecla(e.code, e.key, true)
      entradaRef.current.correr =
        e.shiftKey ||
        e.ctrlKey ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'ControlLeft' ||
        e.code === 'ControlRight'
    }

    const alSoltar = (e: KeyboardEvent) => {
      fijarTecla(e.code, e.key, false)
      entradaRef.current.correr = e.shiftKey || e.ctrlKey
    }

    const alMoverRaton = (e: MouseEvent) => {
      if (document.pointerLockElement) {
        entradaRef.current.deltaVistaX += e.movementX
        entradaRef.current.deltaVistaY += e.movementY
      } else if (arrastreVistaRef.current.activo) {
        entradaRef.current.deltaVistaX += (e.clientX - arrastreVistaRef.current.ultX) * 1.85
        entradaRef.current.deltaVistaY += (e.clientY - arrastreVistaRef.current.ultY) * 1.65
        arrastreVistaRef.current.ultX = e.clientX
        arrastreVistaRef.current.ultY = e.clientY
      }
    }

    const alSoltarRaton = () => {
      arrastreVistaRef.current.activo = false
      entradaRef.current.ratonIzqAbajo = false
    }

    const alPresionarRatonGlobal = (e: MouseEvent) => {
      if (e.button !== 0) return
      const destino = e.target as HTMLElement | null
      if (
        !document.pointerLockElement &&
        destino?.closest('button, a, input, [role="button"], [aria-label="Joystick de movimiento"]')
      ) {
        return
      }
      entradaRef.current.ratonIzqAbajo = true
      if (document.pointerLockElement) {
        entradaRef.current.disparoGolpe += 1
      }
    }

    const alCambiarBloqueo = () => {
      setPunteroBloqueado(Boolean(document.pointerLockElement))
    }

    const alPerderFoco = () => {
      reiniciarEntradas()
      liberarBloqueoPuntero()
    }

    window.addEventListener('keydown', alPresionar)
    window.addEventListener('keyup', alSoltar)
    window.addEventListener('mousemove', alMoverRaton)
    window.addEventListener('mousedown', alPresionarRatonGlobal)
    window.addEventListener('mouseup', alSoltarRaton)
    window.addEventListener('blur', alPerderFoco)
    document.addEventListener('pointerlockchange', alCambiarBloqueo)

    return () => {
      if (alarmaTimerRef.current) window.clearTimeout(alarmaTimerRef.current)
      if (golpeTimerRef.current) window.clearTimeout(golpeTimerRef.current)
      reiniciarEntradas()
      liberarBloqueoPuntero()
      document.body.style.cursor = 'auto'
      window.removeEventListener('keydown', alPresionar)
      window.removeEventListener('keyup', alSoltar)
      window.removeEventListener('mousemove', alMoverRaton)
      window.removeEventListener('mousedown', alPresionarRatonGlobal)
      window.removeEventListener('mouseup', alSoltarRaton)
      window.removeEventListener('blur', alPerderFoco)
      document.removeEventListener('pointerlockchange', alCambiarBloqueo)
    }
  }, [reiniciarEntradas])

  // Sincronización del mini-radar SVG vía requestAnimationFrame
  useEffect(() => {
    if (estadoRonda !== 'jugando') return
    let rafId = 0

    const sincronizarRadar = () => {
      const snap = radarRef.current
      if (radarJugadorRef.current) {
        const px = mapearRadarX(snap.px).toFixed(1)
        const pz = mapearRadarZ(snap.pz).toFixed(1)
        const deg = ((-snap.yaw * 180) / Math.PI).toFixed(1)
        radarJugadorRef.current.setAttribute('transform', `translate(${px} ${pz}) rotate(${deg})`)
      }
      if (radarRuidoRef.current) {
        if (snap.corriendo) {
          const pulso = 6.2 + Math.sin(performance.now() * 0.018) * 1.8
          radarRuidoRef.current.setAttribute('r', pulso.toFixed(1))
          radarRuidoRef.current.setAttribute('opacity', '0.78')
        } else {
          radarRuidoRef.current.setAttribute('opacity', '0')
        }
      }
      snap.camaras.forEach((c, idx) => {
        const el = radarCamarasRef.current[idx]
        if (!el) return
        el.setAttribute('cx', mapearRadarX(c.x).toFixed(1))
        el.setAttribute('cy', mapearRadarZ(c.z).toFixed(1))
        el.setAttribute('r', ((c.r / (LIMITE_X_ARENA + 0.7)) * 39).toFixed(1))
      })
      snap.laseres.forEach((l, idx) => {
        const el = radarLaseresRef.current[idx]
        if (!el) return
        const y = mapearRadarZ(l.z).toFixed(1)
        el.setAttribute('x1', mapearRadarX(l.minX).toFixed(1))
        el.setAttribute('x2', mapearRadarX(l.maxX).toFixed(1))
        el.setAttribute('y1', y)
        el.setAttribute('y2', y)
      })
      if (radarRotorRef.current) {
        const cx = mapearRadarX(0)
        const cy = mapearRadarZ(-18.4)
        const largo = (4.5 / (LIMITE_X_ARENA + 0.7)) * 39
        const dx = Math.cos(snap.anguloRotor) * largo
        const dz = Math.sin(snap.anguloRotor) * largo
        radarRotorRef.current.setAttribute('x1', (cx - dx).toFixed(1))
        radarRotorRef.current.setAttribute('y1', (cy - dz).toFixed(1))
        radarRotorRef.current.setAttribute('x2', (cx + dx).toFixed(1))
        radarRotorRef.current.setAttribute('y2', (cy + dz).toFixed(1))
      }
      snap.policias.forEach((p, idx) => {
        const el = radarPoliciasRef.current[idx]
        if (!el) return
        const gx = mapearRadarX(p.x).toFixed(1)
        const gz = mapearRadarZ(p.z).toFixed(1)
        const deg = ((-p.yaw * 180) / Math.PI).toFixed(1)
        el.setAttribute('transform', `translate(${gx} ${gz}) rotate(${deg})`)
        const cono = el.firstElementChild as SVGPolygonElement | null
        const flecha = el.lastElementChild as SVGPolygonElement | null
        if (cono && flecha) {
          if (p.estado === 'noqueado') {
            cono.setAttribute('fill', 'transparent')
            flecha.setAttribute('fill', '#475569')
          } else if (snap.segundosSabotaje > 0) {
            cono.setAttribute('fill', 'rgba(56,189,248,0.16)')
            flecha.setAttribute('fill', '#38BDF8')
          } else if (p.estado === 'persecucion') {
            cono.setAttribute('fill', 'rgba(239,68,68,0.44)')
            flecha.setAttribute('fill', '#EF4444')
          } else if (p.estado === 'alerta') {
            cono.setAttribute('fill', 'rgba(245,158,11,0.38)')
            flecha.setAttribute('fill', '#F59E0B')
          } else {
            cono.setAttribute('fill', 'rgba(59,130,246,0.28)')
            flecha.setAttribute('fill', '#60A5FA')
          }
        }
      })
      rafId = window.requestAnimationFrame(sincronizarRadar)
    }

    rafId = window.requestAnimationFrame(sincronizarRadar)
    return () => window.cancelAnimationFrame(rafId)
  }, [estadoRonda])

  const alCompletarRobo = useCallback(
    (prenda: PrendaCatalogo) => {
      reproducirSonidoRobo(silenciado)
      reproducirCierreMochila(silenciado)
      setListaRobada((prev) => {
        if (prev.some((p) => p.id === prenda.id)) return prev
        const siguiente = [...prev, prenda]
        listaRobadaRef.current = siguiente
        return siguiente
      })
    },
    [silenciado],
  )

  const alRobarExtra = useCallback(
    (item: { id: string; nombre: string; precio: number }) => {
      reproducirSonidoRobo(silenciado)
      reproducirCierreMochila(silenciado)
      setExtrasRobados((prev) => {
        if (prev.some((e) => e.id === item.id)) return prev
        const siguiente = [...prev, item]
        extrasRobadosRef.current = siguiente
        return siguiente
      })
    },
    [silenciado],
  )

  const alActivarSabotaje = useCallback(() => {
    reproducirPulsoSabotaje(silenciado)
  }, [silenciado])

  const alGolpearPolicia = useCallback(() => {
    golpesPoliciaRef.current += 1
    reproducirGolpeSigilo(silenciado)
    setDestelloGolpe(true)
    if (golpeTimerRef.current) window.clearTimeout(golpeTimerRef.current)
    golpeTimerRef.current = window.setTimeout(() => setDestelloGolpe(false), 240)
  }, [silenciado])

  const alPaso = useCallback(
    (corriendo: boolean) => {
      reproducirPasoMarmol(corriendo, silenciado)
    },
    [silenciado],
  )

  const alAbrirPuerta = useCallback(() => {
    reproducirPuertaVidrio(silenciado)
  }, [silenciado])

  const alRadioPolicia = useCallback(() => {
    reproducirEstaticaRadio(silenciado)
  }, [silenciado])

  const alEmergencia = useCallback(() => {
    reproducirAlarmaEmergencia(silenciado)
  }, [silenciado])

  const alClickCerradura = useCallback(() => {
    reproducirClickCerradura(silenciado)
  }, [silenciado])

  const alSaltar = useCallback(() => {
    reproducirSalto(silenciado)
  }, [silenciado])

  const alAterrizar = useCallback(() => {
    reproducirAterrizaje(silenciado)
  }, [silenciado])

  const alPasoPolicia = useCallback(
    (distancia: number) => {
      reproducirPasoPolicia(distancia, silenciado)
    },
    [silenciado],
  )

  const alActualizarSabotaje = useCallback((rest: number, enf: number) => {
    setSabotajeRestante(rest)
    setEnfriamientoSabotaje(enf)
  }, [])

  const alActualizarSigilo = useCallback(
    (sosp: number, agach: boolean, ext: boolean, contacto = 0) => {
      if (sosp > maxSospechaRef.current) maxSospechaRef.current = sosp
      setSospechaPct(sosp)
      setAgachado(agach)
      setExterior(ext)
      setContactoPct(contacto)
    },
    [],
  )

  const alTerminarRonda = useCallback(
    (motivo: MotivoFinRonda) => {
      reiniciarEntradas()
      liberarBloqueoPuntero()
      setCercano(null)
      if (motivo === 'policia' || motivo === 'escaner' || motivo === 'tiempo') {
        reproducirSirenaAlarma(silenciado)
        setDestelloAlarma(true)
        if (alarmaTimerRef.current) window.clearTimeout(alarmaTimerRef.current)
        alarmaTimerRef.current = window.setTimeout(() => setDestelloAlarma(false), 680)
      }
      if (motivo === 'escapado') {
        reproducirAcordeEscape(silenciado)
        const finalCOP = calcularBotinTotalCOP(
          listaRobadaRef.current,
          extrasRobadosRef.current,
          dificultadRef.current,
        )
        const cantRobada = listaRobadaRef.current.length + extrasRobadosRef.current.length
        if (cantRobada >= MIN_PRENDAS_BONO) {
          const esTryhard = dificultadRef.current === 'tryhard'
          const pct = esTryhard ? (cantRobada >= 8 ? 20 : 15) : cantRobada >= 8 ? 10 : 5
          const bono = {
            codigo: `NORTH${pct}`,
            porcentaje: pct,
          }
          setBonoDesbloqueado(bono)
          try {
            localStorage.setItem('north-bono-descuento', JSON.stringify(bono))
            window.dispatchEvent(new Event('north:bono-actualizado'))
          } catch {
            // Ignorar errores de almacenamiento
          }
        } else {
          setBonoDesbloqueado(null)
        }
        if (finalCOP > recordCOP) {
          setRecordCOP(finalCOP)
          setNuevoRecord(true)
          try {
            localStorage.setItem(CLAVE_RECORD_ATRACO, String(finalCOP))
          } catch {
            // Ignorar errores de almacenamiento
          }
        }
      }
      setEstadoRonda(motivo)
    },
    [silenciado, recordCOP, reiniciarEntradas],
  )

  const reiniciarRonda = useCallback(
    (nuevaDif?: DificultadAtraco) => {
      const difObjetivo = nuevaDif ?? dificultadRef.current
      if (nuevaDif) {
        dificultadRef.current = nuevaDif
        setDificultad(nuevaDif)
      }
      botinSetRef.current = new Set()
      listaRobadaRef.current = []
      extrasRobadosRef.current = []
      golpesPoliciaRef.current = 0
      maxSospechaRef.current = 0
      setPoliciaCerca(false)
      setEscondidoProbador(false)
      setBriefingAbierto(false)
      setJoyCorriendo(false)
      reiniciarEntradas()
      setListaRobada([])
      setExtrasRobados([])
      setCercano(null)
      setBonoDesbloqueado(null)
      setBonoCopiado(false)
      setPausado(false)
      setSabotajeRestante(0)
      setEnfriamientoSabotaje(0)
      setSospechaPct(0)
      setContactoPct(0)
      setDestelloGolpe(false)
      setAgachado(false)
      setExterior(true)
      setSegundosRestantes(CONFIG_DIFICULTADES[difObjetivo].tiempoSeg)
      setNuevoRecord(false)
      setDestelloAlarma(false)
      setEstadoRonda('jugando')
      setIdRonda((id) => id + 1)
    },
    [reiniciarEntradas],
  )

  const alternarAgachado = useCallback(() => {
    entradaRef.current.agacharse = !entradaRef.current.agacharse
    setAgachado(entradaRef.current.agacharse)
  }, [])

  const activarGiro180 = useCallback(() => {
    entradaRef.current.disparoGiro180 += 1
  }, [])

  const activarGolpe = useCallback(() => {
    entradaRef.current.disparoGolpe += 1
  }, [])

  const actualizarJoystick = (clienteX: number, clienteY: number) => {
    const maxR = 34
    const dx = clienteX - origenJoyRef.current.x
    const dy = clienteY - origenJoyRef.current.y
    const dist = Math.hypot(dx, dy)
    const limitado = Math.min(dist, maxR)
    const nx = dist > 0.5 ? (dx / dist) * (limitado / maxR) : 0
    const ny = dist > 0.5 ? (dy / dist) * (limitado / maxR) : 0
    entradaRef.current.joyX = nx
    entradaRef.current.joyY = ny
    const autoCorrer = dist / maxR >= 0.85
    if (autoCorrer !== entradaRef.current.correr) {
      entradaRef.current.correr = autoCorrer
      setJoyCorriendo(autoCorrer)
    }
    if (perillaJoyRef.current) {
      perillaJoyRef.current.style.transform = `translate3d(${(nx * maxR).toFixed(1)}px, ${(ny * maxR).toFixed(1)}px, 0px)`
    }
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#07080B] text-white select-none touch-none">
      {/* Mundo 3D en primera persona */}
      <div
        className="fixed inset-0 z-0 touch-none"
        onMouseDown={(e) => {
          if (estadoRonda !== 'jugando') return
          if (e.button === 0 && !document.pointerLockElement) {
            entradaRef.current.disparoGolpe += 1
          }
          arrastreVistaRef.current = { activo: true, ultX: e.clientX, ultY: e.clientY, touchId: null }
        }}
        onWheel={(e) => {
          if (estadoRonda !== 'jugando') return
          const paso = e.deltaY > 0 ? -1.45 : 1.45
          entradaRef.current.impulsoRueda = Math.max(
            -2.4,
            Math.min(2.4, entradaRef.current.impulsoRueda + paso),
          )
        }}
        onTouchStart={(e) => {
          if (estadoRonda !== 'jugando') return
          if (arrastreVistaRef.current.activo && arrastreVistaRef.current.touchId !== null) return
          const toque = e.changedTouches[0]
          if (toque) {
            arrastreVistaRef.current = {
              activo: true,
              ultX: toque.clientX,
              ultY: toque.clientY,
              touchId: toque.identifier,
            }
          }
        }}
        onTouchMove={(e) => {
          if (!arrastreVistaRef.current.activo) return
          const idBuscado = arrastreVistaRef.current.touchId
          let toque: Touch | undefined
          for (let i = 0; i < e.touches.length; i++) {
            const t = e.touches[i]
            if (idBuscado === null || t.identifier === idBuscado) {
              toque = t as unknown as Touch
              break
            }
          }
          if (!toque) return
          entradaRef.current.deltaVistaX += (toque.clientX - arrastreVistaRef.current.ultX) * 1.95
          entradaRef.current.deltaVistaY += (toque.clientY - arrastreVistaRef.current.ultY) * 1.65
          arrastreVistaRef.current.ultX = toque.clientX
          arrastreVistaRef.current.ultY = toque.clientY
        }}
        onTouchEnd={(e) => {
          const idBuscado = arrastreVistaRef.current.touchId
          if (idBuscado === null) {
            arrastreVistaRef.current.activo = false
            return
          }
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === idBuscado) {
              arrastreVistaRef.current.activo = false
              arrastreVistaRef.current.touchId = null
              break
            }
          }
        }}
        onTouchCancel={() => {
          arrastreVistaRef.current.activo = false
          arrastreVistaRef.current.touchId = null
        }}
      >
        <EscenaAtraco
          idRonda={idRonda}
          jugando={estadoRonda === 'jugando' && !pausado && !briefingAbierto}
          entradaRef={entradaRef}
          anilloProgresoRef={anilloProgresoRef}
          radarRef={radarRef}
          botinSetRef={botinSetRef}
          idsRecolectados={idsRecolectados}
          idObjetivo={idObjetivo}
          sabotajeRestante={sabotajeRestante}
          enfriamientoSabotaje={enfriamientoSabotaje}
          sensibilidad={sensibilidad}
          dificultad={dificultad}
          alCambiarCercano={setCercano}
          alCompletarRobo={alCompletarRobo}
          alRobarExtra={alRobarExtra}
          alActivarSabotaje={alActivarSabotaje}
          alGolpearPolicia={alGolpearPolicia}
          alPaso={alPaso}
          alAbrirPuerta={alAbrirPuerta}
          alRadioPolicia={alRadioPolicia}
          alEmergencia={alEmergencia}
          alActualizarPeligro={setPoliciaCerca}
          alClickCerradura={alClickCerradura}
          alCambiarEscondido={setEscondidoProbador}
          alSaltar={alSaltar}
          alAterrizar={alAterrizar}
          alPasoPolicia={alPasoPolicia}
          alActualizarSabotaje={alActualizarSabotaje}
          alActualizarTiempo={setSegundosRestantes}
          alActualizarSigilo={alActualizarSigilo}
          alTerminarRonda={alTerminarRonda}
        />
      </div>

      {/* Mira central */}
      {estadoRonda === 'jugando' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center"
        >
          <div
            className={`rounded-full transition-all duration-150 ${
              destelloGolpe
                ? 'w-5 h-5 border-2 border-amber-300 bg-amber-300/35 shadow-[0_0_16px_rgba(251,191,36,0.95)] scale-110'
                : cercano?.tipo === 'policia'
                  ? 'w-4 h-4 border-2 border-amber-400 bg-amber-400/25 shadow-[0_0_12px_rgba(251,191,36,0.75)]'
                  : cercano
                    ? 'w-3.5 h-3.5 border-2 border-[#D8C7B4] bg-[#D8C7B4]/25 shadow-[0_0_12px_rgba(216,199,180,0.65)]'
                    : 'w-1.5 h-1.5 bg-white/75 shadow-[0_0_6px_rgba(0,0,0,0.9)]'
            }`}
          />
          {destelloGolpe && (
            <div
              aria-hidden="true"
              className="absolute w-7 h-7 pointer-events-none flex items-center justify-center"
            >
              <span className="absolute w-5 h-0.5 rotate-45 bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.95)]" />
              <span className="absolute w-5 h-0.5 -rotate-45 bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.95)]" />
            </div>
          )}
        </div>
      )}

      {/* Viñeta sutil de pasamontañas en los bordes */}
      {estadoRonda === 'jugando' && (
        <div
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(circle at center, transparent 58%, rgba(4, 5, 8, 0.72) 100%)',
          }}
          className="pointer-events-none fixed inset-0 z-10"
        />
      )}

      {/* Viñeta de alerta policial o captura */}
      {(destelloAlarma || sospechaPct > 25) && estadoRonda === 'jugando' && (
        <div
          aria-hidden="true"
          style={{ opacity: destelloAlarma ? 0.42 : Math.min(0.32, (sospechaPct / 100) * 0.34) }}
          className="pointer-events-none fixed inset-0 z-10 bg-gradient-to-t from-red-600/45 via-transparent to-red-600/35 transition-opacity"
        />
      )}

      {/* HUD superior bajo la barra de navegación */}
      <div className="pointer-events-none fixed top-[68px] sm:top-24 inset-x-0 z-20 px-2.5 sm:px-8">
        <div className="mx-auto max-w-6xl flex flex-wrap items-start justify-between gap-2 sm:gap-2.5">
          {/* Contador de botín */}
          <div className="glass-dark rounded-2xl px-3 sm:px-4 py-1.5 sm:py-2 flex items-center gap-2 sm:gap-3">
            <div>
              <p className="text-[9px] font-mono tracking-[0.2em] uppercase text-zinc-400">
                Botín Robado
              </p>
              <p className="text-sm sm:text-base font-mono font-semibold text-[#D8C7B4]">
                {formatearCOP(botinActualCOP)}
              </p>
            </div>
            <div className="h-6 w-px bg-white/15" />
            <span className="text-xs font-mono text-zinc-200">
              {listaRobada.length}/{PUESTOS_BOTIN.length}
            </span>
          </div>

          {/* Temporizador e indicador táctico */}
          <div className="flex flex-col items-center gap-1.5">
            <div
              className={`glass-dark rounded-full px-5 py-2 font-mono text-sm sm:text-base font-semibold tracking-wider transition-colors ${
                segundosRestantes <= 10
                  ? 'border-red-400/60 text-red-300'
                  : segundosRestantes <= 20
                    ? 'border-amber-300/50 text-amber-200'
                    : 'text-white'
              }`}
            >
              {segundosRestantes}s
            </div>

            {contactoPct > 0 ? (
              <div className="glass-dark rounded-full px-3.5 py-1 border border-red-500/80 flex items-center gap-2 shadow-[0_0_18px_rgba(239,68,68,0.45)]">
                <span className="text-[10px] font-mono tracking-[0.14em] uppercase text-red-300 font-semibold animate-pulse">
                  Escapa del oficial
                </span>
                <div className="w-16 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-red-600 transition-all duration-75"
                    style={{ width: `${contactoPct}%` }}
                  />
                </div>
              </div>
            ) : sospechaPct > 4 ? (
              <div className="glass-dark rounded-full px-3.5 py-1 border border-red-400/70 flex items-center gap-2">
                <span className="text-[10px] font-mono tracking-[0.14em] uppercase text-red-300 font-semibold animate-pulse">
                  Alerta
                </span>
                <div className="w-16 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-red-500 transition-all duration-75"
                    style={{ width: `${sospechaPct}%` }}
                  />
                </div>
              </div>
            ) : null}

            {sabotajeRestante > 0 && (
              <div className="rounded-full bg-cyan-500/20 border border-cyan-300/60 px-3 py-0.5 text-[10px] font-mono tracking-[0.16em] uppercase text-cyan-200">
                Sensores bloqueados · {sabotajeRestante}s
              </div>
            )}
            {escondidoProbador && (
              <div className="rounded-full bg-emerald-500/20 border border-emerald-400/55 px-3 py-0.5 text-[10px] font-mono tracking-[0.16em] uppercase text-emerald-200">
                Oculto en vestidor
              </div>
            )}
          </div>

          {/* Derecha: Récord, audio y mini-radar SVG */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  reiniciarEntradas()
                  liberarBloqueoPuntero()
                  setPausado((prev) => !prev)
                }}
                aria-label="Pausar juego y ajustar sensibilidad"
                className="pointer-events-auto glass-dark px-3 h-9 rounded-full flex items-center text-[10px] font-mono uppercase tracking-[0.14em] text-zinc-200 hover:text-white cursor-pointer"
              >
                Pausa
              </button>
              <button
                type="button"
                onClick={() => setSilenciado((s) => !s)}
                aria-label={silenciado ? 'Activar sonido' : 'Silenciar sonido'}
                className="pointer-events-auto glass-dark px-3 h-9 rounded-full flex items-center justify-center text-[10px] font-mono uppercase tracking-[0.12em] text-zinc-300 hover:text-white cursor-pointer"
              >
                {silenciado ? 'Mute' : 'Audio'}
              </button>
              <div className="glass-dark rounded-2xl px-4 py-2 text-right">
                <p className="text-[9px] font-mono tracking-[0.2em] uppercase text-zinc-400">
                  Récord Personal
                </p>
                <p className="text-xs sm:text-sm font-mono font-semibold text-white">
                  {formatearCOP(recordCOP)}
                </p>
              </div>
            </div>

            <div
              aria-hidden="true"
              className="hidden sm:block glass-dark rounded-2xl p-2 border border-white/10"
            >
              <svg width="90" height="132" viewBox="0 0 90 132">
                <rect
                  x="4"
                  y="6"
                  width="82"
                  height="120"
                  rx="4"
                  fill="rgba(8,8,12,0.78)"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="1"
                />
                {/* Fachada con abertura central */}
                <line
                  x1="6"
                  x2={mapearRadarX(-1.85).toFixed(1)}
                  y1={mapearRadarZ(FACHADA_Z).toFixed(1)}
                  y2={mapearRadarZ(FACHADA_Z).toFixed(1)}
                  stroke="rgba(255,255,255,0.35)"
                  strokeWidth="1.4"
                />
                <line
                  x1={mapearRadarX(1.85).toFixed(1)}
                  x2="84"
                  y1={mapearRadarZ(FACHADA_Z).toFixed(1)}
                  y2={mapearRadarZ(FACHADA_Z).toFixed(1)}
                  stroke="rgba(255,255,255,0.35)"
                  strokeWidth="1.4"
                />
                {/* Salida trasera y escape a la calle */}
                <rect
                  x="33"
                  y="5"
                  width="24"
                  height="4"
                  rx="1"
                  fill={listaRobada.length > 0 ? '#34D399' : '#D8C7B4'}
                />
                <rect
                  x="33"
                  y="124"
                  width="24"
                  height="3"
                  rx="1"
                  fill={listaRobada.length > 0 ? '#34D399' : 'rgba(216,199,180,0.4)'}
                />
                {/* Columnas y mostradores de cobertura */}
                {PILARES_COBERTURA.map((c, idx) => (
                  <circle
                    key={`cp-${idx}`}
                    cx={mapearRadarX(c.x).toFixed(1)}
                    cy={mapearRadarZ(c.z).toFixed(1)}
                    r="1.6"
                    fill="rgba(148,163,184,0.5)"
                  />
                ))}
                {CUBIERTAS_SIGILO.map((blk, idx) => (
                  <rect
                    key={`cs-${idx}`}
                    x={mapearRadarX(blk.x - blk.ancho * 0.5).toFixed(1)}
                    y={(mapearRadarZ(blk.z) - 1.3).toFixed(1)}
                    width={(mapearRadarX(blk.ancho * 0.5) - mapearRadarX(-blk.ancho * 0.5)).toFixed(1)}
                    height="2.6"
                    rx="0.8"
                    fill="#94A3B8"
                    opacity="0.7"
                  />
                ))}
                {listaRobada.length > 0 && (
                  <line
                    x1="45"
                    y1="10"
                    x2="45"
                    y2="82"
                    stroke="#34D399"
                    strokeWidth="1.2"
                    strokeDasharray="2.5 2"
                    opacity="0.72"
                  />
                )}
                {PUESTOS_BOTIN.map((puesto) =>
                  idsRecolectados.includes(puesto.id) ? null : (
                    <g key={`r-${puesto.id}`}>
                      {puesto.esVip && (
                        <circle
                          cx={mapearRadarX(puesto.x).toFixed(1)}
                          cy={mapearRadarZ(puesto.z).toFixed(1)}
                          r="4.4"
                          fill="none"
                          stroke="#FCD34D"
                          strokeWidth="0.9"
                          opacity="0.85"
                        />
                      )}
                      <circle
                        cx={mapearRadarX(puesto.x).toFixed(1)}
                        cy={mapearRadarZ(puesto.z).toFixed(1)}
                        r={puesto.esVip ? '2.8' : puesto.prenda.precio >= 250_000 ? '2.3' : '1.7'}
                        fill={
                          puesto.esVip
                            ? '#FCD34D'
                            : puesto.prenda.precio >= 250_000
                              ? '#F5E6D3'
                              : '#B8A898'
                        }
                        opacity={puesto.esVip ? '1' : '0.85'}
                      />
                    </g>
                  ),
                )}
                <circle
                  cx={mapearRadarX(POSICION_SABOTAJE.x).toFixed(1)}
                  cy={mapearRadarZ(POSICION_SABOTAJE.z).toFixed(1)}
                  r="2.4"
                  fill={enfriamientoSabotaje <= 0 ? '#22D3EE' : '#52525B'}
                />
                {PROBADORES_SIGILO.map((pr) => (
                  <rect
                    key={pr.id}
                    x={(mapearRadarX(pr.x) - 1.5).toFixed(1)}
                    y={(mapearRadarZ(pr.z) - 1.5).toFixed(1)}
                    width="3"
                    height="3"
                    rx="0.6"
                    fill="#34D399"
                    opacity="0.78"
                  />
                ))}
                {CUADROS_ARTE.map((c) =>
                  idsRecolectados.includes(c.id) ? null : (
                    <rect
                      key={`rcu-${c.id}`}
                      x={(mapearRadarX(c.x) - 1.3).toFixed(1)}
                      y={(mapearRadarZ(c.z) - 1.3).toFixed(1)}
                      width="2.6"
                      height="2.6"
                      fill="#FCD34D"
                    />
                  ),
                )}
                {!idsRecolectados.includes('caja-dinero') && (
                  <circle
                    cx={mapearRadarX(POSICION_DINERO.x).toFixed(1)}
                    cy={mapearRadarZ(POSICION_DINERO.z).toFixed(1)}
                    r="2.8"
                    fill="#22C55E"
                  />
                )}
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <line
                    key={`rl-${i}`}
                    ref={(el) => {
                      radarLaseresRef.current[i] = el
                    }}
                    x1="34"
                    x2="56"
                    y1="60"
                    y2="60"
                    stroke={sabotajeRestante > 0 ? '#38BDF8' : '#EF4444'}
                    strokeWidth="1.4"
                    opacity={sabotajeRestante > 0 ? 0.35 : 0.85}
                  />
                ))}
                <line
                  ref={radarRotorRef}
                  x1="35"
                  y1="40"
                  x2="55"
                  y2="40"
                  stroke={sabotajeRestante > 0 ? '#38BDF8' : '#F87171'}
                  strokeWidth="1.5"
                  opacity={sabotajeRestante > 0 ? 0.35 : 0.9}
                />
                {[0, 1, 2].map((i) => (
                  <circle
                    key={`rc-${i}`}
                    ref={(el) => {
                      radarCamarasRef.current[i] = el
                    }}
                    cx="45"
                    cy="60"
                    r="5"
                    fill={sabotajeRestante > 0 ? 'rgba(56,189,248,0.12)' : 'rgba(239,68,68,0.2)'}
                    stroke={sabotajeRestante > 0 ? '#38BDF8' : '#EF4444'}
                    strokeWidth="0.9"
                  />
                ))}
                {(dificultad === 'tryhard' ? [0, 1, 2, 3, 4] : [0, 1, 2]).map((i) => (
                  <g
                    key={`rp-${i}`}
                    ref={(el) => {
                      radarPoliciasRef.current[i] = el
                    }}
                    transform="translate(45 60)"
                  >
                    <polygon points="0,2 -7.5,17 7.5,17" fill="rgba(59,130,246,0.28)" />
                    <polygon points="0,3.8 -2.8,-2.6 0,-1.2 2.8,-2.6" fill="#60A5FA" />
                  </g>
                ))}
                <g ref={radarJugadorRef} transform="translate(45 117)">
                  <circle
                    ref={radarRuidoRef}
                    cx="0"
                    cy="0"
                    r="6"
                    fill="none"
                    stroke="rgba(216,199,180,0.85)"
                    strokeWidth="0.9"
                    strokeDasharray="2 1.5"
                    opacity="0"
                  />
                  <polygon points="0,-5 3.6,3.6 0,1.6 -3.6,3.6" fill="#FFFFFF" />
                </g>
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Indicador de interacción elevado sobre la barra inferior para evitar superposiciones */}
      {estadoRonda === 'jugando' && (
        <div className="pointer-events-none fixed bottom-28 sm:bottom-[84px] inset-x-0 z-20 flex justify-center px-4">
          {cercano?.tipo === 'policia' ? (
            <button
              type="button"
              onClick={activarGolpe}
              className="pointer-events-auto glass-dark rounded-full px-5 py-2.5 flex items-center gap-3 border border-amber-400/75 shadow-[0_12px_36px_rgba(0,0,0,0.75)] cursor-pointer"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
              <div className="text-left">
                <p className="text-[11px] font-mono tracking-[0.14em] uppercase font-semibold text-amber-300">
                  [F] Golpear por la espalda — Noquear policía
                </p>
                <p className="text-[11px] text-zinc-200">
                  Incapacita al oficial 18s para infiltrarte sin ser visto
                </p>
              </div>
            </button>
          ) : cercano ? (
            <button
              type="button"
              onPointerDown={() => {
                entradaRef.current.interactuar = true
              }}
              onPointerUp={() => {
                entradaRef.current.interactuar = false
              }}
              onPointerLeave={() => {
                entradaRef.current.interactuar = false
              }}
              className="pointer-events-auto glass-dark rounded-full pl-3 pr-5 py-2 flex items-center gap-3 border border-[#D8C7B4]/65 shadow-[0_12px_36px_rgba(0,0,0,0.72)] cursor-pointer"
            >
              <svg className="w-10 h-10 -rotate-90" viewBox="0 0 44 44">
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="3.5"
                />
                <circle
                  ref={anilloProgresoRef}
                  cx="22"
                  cy="22"
                  r="18"
                  fill="none"
                  stroke={
                    cercano.tipo === 'salida' || cercano.tipo === 'probador' || cercano.tipo === 'dinero'
                      ? '#34D399'
                      : cercano.tipo === 'sabotaje'
                        ? '#22D3EE'
                        : '#D8C7B4'
                  }
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray="113.1"
                  strokeDashoffset="113.1"
                />
              </svg>
              <div className="text-left">
                <p
                  className={`text-[11px] font-mono tracking-[0.14em] uppercase font-semibold ${
                    cercano.tipo === 'salida' || cercano.tipo === 'probador' || cercano.tipo === 'dinero'
                      ? 'text-emerald-300'
                      : cercano.tipo === 'sabotaje'
                        ? 'text-cyan-300'
                        : 'text-[#D8C7B4]'
                  }`}
                >
                  {cercano.tipo === 'salida'
                    ? 'Mantén [E] junto al auto para escapar'
                    : cercano.tipo === 'probador'
                      ? cercano.escondido
                        ? 'Mantén [E] para salir del vestidor'
                        : 'Mantén [E] para entrar al vestidor'
                      : cercano.tipo === 'dinero'
                        ? `Clic Izq para robar efectivo — ${formatearCOP(cercano.precio)}`
                        : cercano.tipo === 'cuadro'
                          ? `Clic Izq para robar cuadro — ${formatearCOP(cercano.precio)}`
                          : cercano.tipo === 'sabotaje'
                            ? 'Mantén [E] para apagar sensores (7s)'
                            : cercano.esVip
                              ? `Clic Izq para robar vitrina VIP — ${formatearCOP(cercano.prenda.precio * 2)}`
                              : `Clic Izq para robar — ${formatearCOP(cercano.prenda.precio)}`}
                </p>
                <p className="text-xs text-zinc-200">
                  {cercano.tipo === 'salida'
                    ? cercano.etiqueta
                    : cercano.tipo === 'probador'
                      ? 'Vestidor oscuro · Fuera de vista'
                      : cercano.tipo === 'dinero'
                        ? 'Bóveda de efectivo NORTH'
                        : cercano.tipo === 'cuadro'
                          ? cercano.nombre
                          : cercano.tipo === 'sabotaje'
                            ? 'Terminal de Seguridad NORTH'
                            : cercano.prenda.nombre}
                </p>
              </div>
            </button>
          ) : (
            <div className="hidden sm:block glass-dark rounded-full px-4 py-1.5 text-[10px] font-mono tracking-[0.12em] uppercase text-zinc-300 text-center">
              {listaRobada.length > 0 || extrasRobados.length > 0
                ? sabotajeRestante > 0
                  ? 'Apagón activo: escapa por SALIDA al fondo o puerta frontal'
                  : 'Puerta frontal sellada · Escapa por SALIDA al fondo'
                : punteroBloqueado
                  ? 'WASD mover · [Espacio] Saltar · [SHIFT/CTRL] Correr · [C] Agacharse · [Clic Izq] Robar'
                  : 'Arrastra 360° · WASD · [Espacio] Saltar · [SHIFT/CTRL] Correr · [C] Agacharse · [Clic Izq] Robar'}
            </div>
          )}
        </div>
      )}

      {/* Joystick izquierdo y barra de acciones táctiles inferior derecha sin choques */}
      {estadoRonda === 'jugando' && (
        <>
          <div
            aria-label="Joystick de movimiento"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              const rect = e.currentTarget.getBoundingClientRect()
              origenJoyRef.current = {
                activo: true,
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              }
              actualizarJoystick(e.clientX, e.clientY)
            }}
            onPointerMove={(e) => {
              if (!origenJoyRef.current.activo) return
              actualizarJoystick(e.clientX, e.clientY)
            }}
            onPointerUp={() => {
              origenJoyRef.current.activo = false
              entradaRef.current.joyX = 0
              entradaRef.current.joyY = 0
              entradaRef.current.correr = false
              setJoyCorriendo(false)
              if (perillaJoyRef.current) {
                perillaJoyRef.current.style.transform = 'translate3d(0px, 0px, 0px)'
              }
            }}
            onPointerCancel={() => {
              origenJoyRef.current.activo = false
              entradaRef.current.joyX = 0
              entradaRef.current.joyY = 0
              entradaRef.current.correr = false
              setJoyCorriendo(false)
              if (perillaJoyRef.current) {
                perillaJoyRef.current.style.transform = 'translate3d(0px, 0px, 0px)'
              }
            }}
            className="fixed bottom-3 left-3 sm:bottom-6 sm:left-8 z-20 w-20 h-20 sm:w-24 sm:h-24 rounded-full glass-dark border border-white/20 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
          >
            <div
              ref={perillaJoyRef}
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full pointer-events-none transition-colors ${
                joyCorriendo
                  ? 'bg-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.75)]'
                  : 'bg-[#D8C7B4]/85 shadow-[0_0_16px_rgba(216,199,180,0.45)]'
              }`}
            />
          </div>

          <div className="fixed bottom-4 right-3 sm:bottom-6 sm:right-8 z-20 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-end gap-2 w-[188px] sm:w-auto sm:max-w-[72vw]">
            <button
              type="button"
              onClick={activarGiro180}
              title="Girar vista 180° hacia atrás [V]"
              className="hidden sm:inline-flex items-center justify-center glass-dark min-h-[36px] px-3 py-2 rounded-full text-[10px] font-mono tracking-[0.1em] uppercase text-zinc-200 hover:border-white/40 cursor-pointer"
            >
              180°
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault()
                alternarAgachado()
              }}
              className={`min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3.5 py-2 rounded-xl sm:rounded-full text-[10px] font-mono tracking-[0.08em] sm:tracking-[0.1em] uppercase transition-all touch-none cursor-pointer ${
                agachado
                  ? 'bg-emerald-400/25 border border-emerald-300/65 text-emerald-100'
                  : 'glass-dark text-zinc-200 hover:border-white/40'
              }`}
            >
              {agachado ? 'Agachado' : 'Agachar'}
            </button>
            <button
              type="button"
              onPointerDown={() => {
                entradaRef.current.correr = true
              }}
              onPointerUp={() => {
                entradaRef.current.correr = false
              }}
              onPointerLeave={() => {
                entradaRef.current.correr = false
              }}
              onPointerCancel={() => {
                entradaRef.current.correr = false
              }}
              className="hidden sm:inline-flex items-center justify-center glass-dark min-h-[36px] px-3.5 py-2 rounded-full text-[10px] font-mono tracking-[0.1em] uppercase text-zinc-200 active:bg-white/25 touch-none cursor-pointer"
            >
              Correr
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault()
                entradaRef.current.saltar = true
              }}
              onPointerUp={() => {
                entradaRef.current.saltar = false
              }}
              onPointerLeave={() => {
                entradaRef.current.saltar = false
              }}
              onPointerCancel={() => {
                entradaRef.current.saltar = false
              }}
              className="min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3.5 py-2 rounded-xl sm:rounded-full text-[10px] font-mono tracking-[0.08em] sm:tracking-[0.1em] uppercase glass-dark text-zinc-200 active:bg-white/25 hover:border-white/40 touch-none cursor-pointer"
            >
              Saltar
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault()
                activarGolpe()
              }}
              className={`min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3.5 py-2 rounded-xl sm:rounded-full text-[10px] font-mono font-semibold tracking-[0.08em] sm:tracking-[0.1em] uppercase transition-all touch-none cursor-pointer ${
                cercano?.tipo === 'policia'
                  ? 'bg-amber-400 text-[#1A1714] shadow-[0_0_20px_rgba(251,191,36,0.55)]'
                  : 'glass-dark text-zinc-300 hover:border-white/40'
              }`}
            >
              Cuchillo
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault()
                entradaRef.current.interactuar = true
                entradaRef.current.disparoRobo += 1
              }}
              onPointerUp={() => {
                entradaRef.current.interactuar = false
              }}
              onPointerLeave={() => {
                entradaRef.current.interactuar = false
              }}
              onPointerCancel={() => {
                entradaRef.current.interactuar = false
              }}
              className={`min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-4 py-2 rounded-xl sm:rounded-full text-[10px] sm:text-[10.5px] font-mono font-semibold tracking-[0.08em] sm:tracking-[0.14em] uppercase transition-all touch-none cursor-pointer ${
                cercano && cercano.tipo !== 'policia'
                  ? 'bg-[#D8C7B4] text-[#1A1714] shadow-[0_0_20px_rgba(216,199,180,0.4)]'
                  : 'glass-dark text-zinc-300'
              }`}
            >
              <span className="sm:hidden">Robar</span>
              <span className="hidden sm:inline">Robar / Sabotear [Clic]</span>
            </button>
          </div>
        </>
      )}

      {/* Briefing limpio previo al atraco */}
      {briefingAbierto && estadoRonda === 'jugando' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/72 backdrop-blur-md">
          <div className="glass-dark max-w-md w-full rounded-3xl p-6 sm:p-7 border border-white/15 shadow-[0_32px_90px_rgba(0,0,0,0.8)]">
            <p className="text-[10px] font-mono tracking-[0.26em] uppercase text-[#D8C7B4]">
              NORTH · OPERACIÓN NOCTURNA
            </p>
            <h2 className="mt-1.5 font-display text-3xl text-white tracking-wide">
              Objetivo del Atraco
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-zinc-300 leading-relaxed">
              Infiltrate por la puerta principal, fuerza la vitrina VIP del fondo o reúne al menos 5 prendas y escapa antes de que termine el tiempo.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              {(['normal', 'tryhard'] as DificultadAtraco[]).map((idDif) => {
                const activa = dificultad === idDif
                return (
                  <button
                    key={`brief-${idDif}`}
                    type="button"
                    onClick={() => {
                      dificultadRef.current = idDif
                      setDificultad(idDif)
                      setSegundosRestantes(CONFIG_DIFICULTADES[idDif].tiempoSeg)
                    }}
                    className={`px-2 py-2 rounded-xl text-[9.5px] font-mono uppercase tracking-[0.08em] border transition-colors cursor-pointer ${
                      activa
                        ? 'bg-[#D8C7B4] text-[#1A1714] border-[#D8C7B4] font-semibold'
                        : 'bg-white/[0.03] text-zinc-300 border-white/10 hover:border-white/30'
                    }`}
                  >
                    {CONFIG_DIFICULTADES[idDif].etiqueta}
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-[10px] font-mono text-zinc-400">
              {CONFIG_DIFICULTADES[dificultad].descripcion}
            </p>

            <div className="mt-6 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={alIrInicio}
                className="glass-dark px-4 py-2.5 rounded-full text-[10px] tracking-[0.14em] uppercase text-zinc-300 hover:text-white cursor-pointer"
              >
                Tienda
              </button>
              <button
                type="button"
                onClick={() => {
                  precargarAudiosJuego()
                  reiniciarRonda(dificultad)
                }}
                className="px-6 py-2.5 rounded-full bg-[#D8C7B4] text-[#1A1714] text-[10.5px] font-semibold tracking-[0.18em] uppercase hover:bg-[#C5AF97] cursor-pointer"
              >
                Empezar atraco
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Pausa y Ajuste de Sensibilidad */}
      {pausado && estadoRonda === 'jugando' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
          <div className="glass-dark max-w-md w-full rounded-3xl p-6 sm:p-7 border border-white/15 shadow-[0_32px_90px_rgba(0,0,0,0.75)]">
            <p className="text-[10px] font-mono tracking-[0.26em] uppercase text-[#D8C7B4]">
              PAUSA · AJUSTES
            </p>
            <h2 className="mt-1.5 font-display text-3xl text-white tracking-wide">
              Juego en Pausa
            </h2>

            <div className="mt-5 rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-zinc-300 uppercase tracking-[0.14em]">
                  Sensibilidad de cámara
                </span>
                <span className="text-[#D8C7B4] font-semibold">
                  {sensibilidad.toFixed(1)}×
                </span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.5}
                step={0.1}
                value={sensibilidad}
                onChange={(e) => {
                  const val = Number(e.target.value)
                  setSensibilidad(val)
                  try {
                    localStorage.setItem(CLAVE_SENSIBILIDAD, String(val))
                  } catch {
                    // Ignorar
                  }
                }}
                aria-label="Sensibilidad de cámara"
                className="w-full accent-[#D8C7B4] cursor-pointer"
              />
              <div className="flex justify-between text-[9.5px] font-mono text-zinc-500">
                <span>Suave (0.3×)</span>
                <span>Normal (1.0×)</span>
                <span>Rápida (2.5×)</span>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-white/[0.04] border border-white/10 p-4">
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-300">
                Dificultad (reinicia la ronda)
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {(['normal', 'tryhard'] as DificultadAtraco[]).map((idDif) => {
                  const activa = dificultad === idDif
                  return (
                    <button
                      key={idDif}
                      type="button"
                      onClick={() => reiniciarRonda(idDif)}
                      className={`px-2 py-2 rounded-xl text-[9.5px] font-mono uppercase tracking-[0.08em] border transition-colors cursor-pointer ${
                        activa
                          ? 'bg-[#D8C7B4] text-[#1A1714] border-[#D8C7B4] font-semibold'
                          : 'bg-white/[0.03] text-zinc-300 border-white/10 hover:border-white/30'
                      }`}
                    >
                      {CONFIG_DIFICULTADES[idDif].etiqueta}
                    </button>
                  )
                })}
              </div>
              <p className="mt-2 text-[10px] font-mono text-zinc-400">
                {CONFIG_DIFICULTADES[dificultad].descripcion}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3">
              <span className="text-xs font-mono uppercase tracking-[0.14em] text-zinc-300">
                Efectos de sonido
              </span>
              <button
                type="button"
                onClick={() => setSilenciado((s) => !s)}
                className="glass-dark px-3.5 py-1.5 rounded-full text-[10px] font-mono uppercase tracking-[0.14em] text-[#D8C7B4] cursor-pointer"
              >
                {silenciado ? 'Silenciado' : 'Activado'}
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={alIrInicio}
                className="glass-dark px-4 py-2.5 rounded-full text-[10px] tracking-[0.14em] uppercase text-zinc-300 hover:text-white cursor-pointer"
              >
                Tienda
              </button>
              <button
                type="button"
                onClick={() => reiniciarRonda()}
                className="glass-dark px-4 py-2.5 rounded-full text-[10px] tracking-[0.14em] uppercase text-zinc-200 hover:text-white cursor-pointer"
              >
                Reiniciar
              </button>
              <button
                type="button"
                onClick={() => setPausado(false)}
                className="px-5 py-2.5 rounded-full bg-[#D8C7B4] text-[#1A1714] text-[10.5px] font-semibold tracking-[0.16em] uppercase hover:bg-[#C5AF97] cursor-pointer"
              >
                Continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de resumen al finalizar la ronda */}
      {estadoRonda !== 'jugando' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
          <div className="glass-dark max-w-lg w-full rounded-3xl p-6 sm:p-8 border border-white/15 shadow-[0_32px_90px_rgba(0,0,0,0.75)]">
            <div className="flex items-center justify-between gap-2">
              <p
                className={`text-[10px] font-mono tracking-[0.26em] uppercase ${
                  estadoRonda === 'escapado' ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                {estadoRonda === 'escapado'
                  ? 'ATRACO COMPLETADO'
                  : estadoRonda === 'policia'
                    ? 'INTERCEPTADO POR LA POLICÍA'
                    : estadoRonda === 'tiempo'
                      ? 'TIEMPO AGOTADO'
                      : 'ALARMA DE ESCÁNER'}
              </p>
              {nuevoRecord && estadoRonda === 'escapado' && (
                <span className="rounded-full bg-[#D8C7B4] px-3 py-0.5 text-[9.5px] font-mono font-semibold tracking-[0.16em] uppercase text-[#1A1714]">
                  ¡Nuevo Récord!
                </span>
              )}
            </div>

            <h2 className="mt-2 font-display text-3xl sm:text-4xl text-white tracking-wide">
              {estadoRonda === 'escapado' ? '¡ATRACO EXITOSO!' : '¡ATRAPADO!'}
            </h2>

            <p className="mt-2 text-xs sm:text-sm text-zinc-300">
              {estadoRonda === 'escapado'
                ? `Lograste escapar con ${listaRobada.length} ${
                    listaRobada.length === 1 ? 'prenda' : 'prendas'
                  } exclusivas de NORTH.`
                : estadoRonda === 'policia'
                  ? 'La policía te descubrió con su linterna. Agáchate [C], acércate en silencio por su espalda y usa [F] para noquearlos.'
                  : 'Los sensores láser y cámaras bloquearon la bóveda. Perdiste el botín sin asegurar de este intento.'}
            </p>

            <div className="mt-4 max-h-44 overflow-y-auto no-scrollbar rounded-2xl bg-white/[0.04] border border-white/10 p-3 space-y-2">
              {listaRobada.length === 0 && extrasRobados.length === 0 ? (
                <p className="text-xs text-zinc-400 text-center py-3">
                  Ningún botín sustraído en esta ronda.
                </p>
              ) : (
                [
                  ...extrasRobados.map((ex) => ({ id: ex.id, nombre: ex.nombre, precio: ex.precio })),
                  ...listaRobada.map((item) => ({ id: item.id, nombre: item.nombre, precio: item.precio })),
                ].map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 text-xs border-b border-white/[0.06] last:border-b-0 pb-1.5 last:pb-0"
                  >
                    <span className="text-zinc-200 truncate">{item.nombre}</span>
                    <span className="font-mono text-[#D8C7B4] flex-shrink-0">
                      {formatearCOP(item.precio)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                  Botín Asegurado
                </p>
                <p className="mt-1 text-base font-mono font-semibold text-[#D8C7B4]">
                  {formatearCOP(estadoRonda === 'escapado' ? botinActualCOP : 0)}
                </p>
              </div>
              <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
                <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                  Récord Personal
                </p>
                <p className="mt-1 text-base font-mono font-semibold text-white">
                  {formatearCOP(recordCOP)}
                </p>
              </div>
            </div>

            {estadoRonda === 'escapado' && (() => {
              const vipRobado = ID_PRENDA_VIP ? listaRobada.some((p) => p.id === ID_PRENDA_VIP) : false
              const medallas = [
                maxSospechaRef.current <= 20 ? 'Fantasma' : null,
                golpesPoliciaRef.current === 0 ? 'Sin bajas' : null,
                vipRobado ? 'Botín VIP' : null,
                listaRobada.length >= 6 ? 'Botín completo' : null,
              ].filter((m): m is string => Boolean(m))
              const rango =
                (vipRobado && botinActualCOP >= 900_000) || medallas.length >= 3
                  ? 'S'
                  : botinActualCOP >= 550_000 || medallas.length >= 2
                    ? 'A'
                    : 'B'
              return (
                <div className="mt-4 rounded-2xl border border-white/15 bg-white/[0.04] p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                      Medallas · {CONFIG_DIFICULTADES[dificultad].etiqueta}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {medallas.length > 0 ? (
                        medallas.map((m) => (
                          <span
                            key={m}
                            className="rounded-full bg-[#D8C7B4]/15 border border-[#D8C7B4]/40 px-2.5 py-0.5 text-[10px] font-mono text-[#F3E5D2]"
                          >
                            {m}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-zinc-400">Escape completado</span>
                      )}
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-[#D8C7B4] text-[#1A1714] flex flex-col items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(216,199,180,0.45)]">
                    <span className="text-[8px] font-mono uppercase tracking-wider leading-none">
                      Rango
                    </span>
                    <span className="font-display text-2xl font-bold leading-none">{rango}</span>
                  </div>
                </div>
              )
            })()}

            {estadoRonda === 'escapado' && (
              bonoDesbloqueado ? (
                <div className="mt-4 rounded-2xl border border-[#D8C7B4]/45 bg-[#D8C7B4]/12 p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[9.5px] font-mono uppercase tracking-[0.2em] text-[#D8C7B4]">
                      Bono Desbloqueado · {bonoDesbloqueado.porcentaje}% OFF
                    </p>
                    <p className="mt-0.5 text-sm font-mono font-bold tracking-[0.14em] text-white">
                      {bonoDesbloqueado.codigo}
                    </p>
                    <p className="text-[11px] text-zinc-300 mt-0.5">
                      Aplicado automáticamente a tu carrito NORTH.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(bonoDesbloqueado.codigo).catch(() => {})
                      setBonoCopiado(true)
                      setTimeout(() => setBonoCopiado(false), 1800)
                    }}
                    className="px-3.5 py-2 rounded-full bg-[#D8C7B4] text-[#1A1714] text-[10px] font-mono font-semibold uppercase tracking-[0.14em] hover:bg-[#C5AF97] flex-shrink-0 cursor-pointer"
                  >
                    {bonoCopiado ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-white/15 bg-white/[0.04] p-3.5">
                  <p className="text-[9.5px] font-mono uppercase tracking-[0.2em] text-zinc-300">
                    Bono de descuento bloqueado
                  </p>
                  <p className="text-[11.5px] text-zinc-400 mt-1">
                    Necesitas robar al menos <span className="text-[#D8C7B4] font-semibold">{MIN_PRENDAS_BONO} prendas</span> en una ronda para ganar el bono (llevaste {listaRobada.length}/{MIN_PRENDAS_BONO}).
                  </p>
                </div>
              )
            )}

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={alIrCatalogo}
                className="glass-dark px-4 py-2.5 rounded-full text-[10.5px] tracking-[0.16em] uppercase text-zinc-300 hover:text-white cursor-pointer"
              >
                Catálogo
              </button>
              <button
                type="button"
                onClick={alIrInicio}
                className="glass-dark px-5 py-2.5 rounded-full text-[10.5px] tracking-[0.16em] uppercase text-white/90 hover:border-white/40 cursor-pointer"
              >
                Volver a la tienda
              </button>
              <button
                type="button"
                onClick={() => reiniciarRonda()}
                className="px-6 py-2.5 rounded-full bg-[#D8C7B4] text-[#1A1714] text-[10.5px] font-semibold tracking-[0.18em] uppercase hover:bg-[#C5AF97] transition-colors cursor-pointer"
              >
                Volver a jugar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
