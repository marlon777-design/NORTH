/**
 * @file App.tsx
 * @description Orquestador raíz de la aplicación web NORTH.
 * Gestiona las tres vistas principales (`inicio`, `catalogo`, `juego`), persistencia de ruta,
 * desplazamiento inverso en galería 3D, visor 360°, carrito de compras y transiciones con nube oscura.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  PRENDAS,
  formatearCOP,
  type ItemCarrito,
  type PrendaCatalogo,
  type TallaPrenda,
} from './datos/catalogoNorth'
import EscenaGaleriaPrincipal, { UMBRAL_PASO_PUERTA } from './componentes/mundo/EscenaGaleriaPrincipal'
import VistaCatalogoEditorial from './componentes/catalogo/VistaCatalogoEditorial'
import ModalVisorPrenda from './componentes/catalogo/ModalVisorPrenda'
import BarraNavegacion, { type ModoVistaPrincipal } from './componentes/interfaz/BarraNavegacion'
import PanelCarrito from './componentes/interfaz/PanelCarrito'
import TransicionNubeCatalogo from './componentes/interfaz/TransicionNubeCatalogo'
import VistaJuego from './componentes/juego/VistaJuego'

const CLAVE_CARRITO = 'north-cart-v2'
const CLAVE_VISTA_ACTIVA = 'north-active-view'

function resolverModoVistaInicial(): ModoVistaPrincipal {
  if (typeof window === 'undefined') return 'inicio'
  const hash = window.location.hash.replace('#', '').toLowerCase()
  if (hash === 'catalogo' || hash === 'juego' || hash === 'inicio') {
    return hash
  }
  try {
    const guardada = sessionStorage.getItem(CLAVE_VISTA_ACTIVA)
    if (guardada === 'catalogo' || guardada === 'juego' || guardada === 'inicio') {
      return guardada
    }
  } catch {
    // Ignorar errores de lectura de almacenamiento
  }
  return 'inicio'
}

export default function App() {
  const [modoVista, setModoVista] = useState<ModoVistaPrincipal>(resolverModoVistaInicial)
  const [esMovil, setEsMovil] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 860 : false,
  )

  const [prendaHover, setPrendaHover] = useState<PrendaCatalogo | null>(null)
  const [prendaFijada, setPrendaFijada] = useState<PrendaCatalogo | null>(null)
  const [indiceCentroTrio, setIndiceCentroTrio] = useState(0)
  const [enZonaTrio, setEnZonaTrio] = useState(false)
  const [pasoPuertaEntrada, setPasoPuertaEntrada] = useState(false)

  const [prendaModal, setPrendaModal] = useState<PrendaCatalogo | null>(() => {
    if (typeof window === 'undefined') return null
    const idVisor = new URLSearchParams(window.location.search).get('visor')
    return idVisor ? PRENDAS.find((p) => p.id === idVisor) ?? null : null
  })
  const scrollGuardadoRef = useRef<{ modo: 'inicio' | 'catalogo'; scrollY: number }>({
    modo: 'inicio',
    scrollY: 0,
  })
  const [pulsoPortal, setPulsoPortal] = useState(0)
  const [pulsoSobresalto, setPulsoSobresalto] = useState(0)
  const [veloInicio, setVeloInicio] = useState<'esperar' | 'desvanecer' | 'listo'>(() =>
    resolverModoVistaInicial() === 'inicio' ? 'esperar' : 'listo',
  )
  const [transicionNube, setTransicionNube] = useState<'catalogo' | 'inicio' | null>(null)
  const bloqueoSobresaltoRef = useRef(false)
  const timerSobresaltoRef = useRef<number | null>(null)
  const timerSeguridadInicioRef = useRef<number | null>(null)
  const necesitaFondoInicialRef = useRef(resolverModoVistaInicial() === 'inicio')
  const toqueEntradaYRef = useRef<number | null>(null)

  useEffect(() => {
    try {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual'
      }
    } catch {
      // Ignorar si no es compatible
    }
  }, [])

  useEffect(() => {
    if (veloInicio !== 'esperar') return
    timerSeguridadInicioRef.current = window.setTimeout(() => {
      setVeloInicio('desvanecer')
      timerSobresaltoRef.current = window.setTimeout(() => setVeloInicio('listo'), 750)
    }, 350)
    return () => {
      if (timerSeguridadInicioRef.current) window.clearTimeout(timerSeguridadInicioRef.current)
    }
  }, [veloInicio])

  const alEstarLogoHeroListo = useCallback(() => {
    if (veloInicio !== 'esperar') return
    if (timerSeguridadInicioRef.current) window.clearTimeout(timerSeguridadInicioRef.current)
    window.requestAnimationFrame(() => {
      timerSeguridadInicioRef.current = window.setTimeout(() => {
        setVeloInicio('desvanecer')
        timerSobresaltoRef.current = window.setTimeout(() => setVeloInicio('listo'), 750)
      }, 100)
    })
  }, [veloInicio])

  useEffect(() => {
    return () => {
      if (timerSobresaltoRef.current) window.clearTimeout(timerSobresaltoRef.current)
      if (timerSeguridadInicioRef.current) window.clearTimeout(timerSeguridadInicioRef.current)
    }
  }, [])

  // Gesto fácil táctil en la entrada: arrastrar el dedo hacia arriba (o abajo) abre las puertas al instante
  useEffect(() => {
    if (modoVista !== 'inicio' || pasoPuertaEntrada) return
    const entrarAlEstudio = () => {
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1)
      window.scrollTo({ top: maxScroll * 0.75, behavior: 'smooth' })
    }
    const alIniciarToque = (e: TouchEvent) => {
      if (e.touches.length > 0) toqueEntradaYRef.current = e.touches[0].clientY
    }
    const alMoverToque = (e: TouchEvent) => {
      if (toqueEntradaYRef.current === null || e.touches.length === 0) return
      const deltaY = toqueEntradaYRef.current - e.touches[0].clientY
      if (Math.abs(deltaY) > 34) {
        toqueEntradaYRef.current = null
        entrarAlEstudio()
      }
    }
    const alTerminarToque = () => {
      toqueEntradaYRef.current = null
    }
    window.addEventListener('touchstart', alIniciarToque, { passive: true })
    window.addEventListener('touchmove', alMoverToque, { passive: true })
    window.addEventListener('touchend', alTerminarToque, { passive: true })
    return () => {
      window.removeEventListener('touchstart', alIniciarToque)
      window.removeEventListener('touchmove', alMoverToque)
      window.removeEventListener('touchend', alTerminarToque)
    }
  }, [modoVista, pasoPuertaEntrada])

  // Sincronización de vista con hash URL y sessionStorage para mantener sección al recargar
  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE_VISTA_ACTIVA, modoVista)
    } catch {
      // Ignorar errores de almacenamiento
    }
    const hashObj = `#${modoVista}`
    if (window.location.hash !== hashObj) {
      window.history.replaceState(null, '', hashObj)
    }
  }, [modoVista])

  useEffect(() => {
    const alCambiarHash = () => {
      const hash = window.location.hash.replace('#', '').toLowerCase()
      if (hash === 'inicio' || hash === 'catalogo' || hash === 'juego') {
        setModoVista(hash)
      }
    }
    window.addEventListener('hashchange', alCambiarHash)
    return () => window.removeEventListener('hashchange', alCambiarHash)
  }, [])

  const [carritoAbierto, setCarritoAbierto] = useState(false)
  const [carrito, setCarrito] = useState<ItemCarrito[]>(() => {
    try {
      const bruto = localStorage.getItem(CLAVE_CARRITO)
      if (!bruto) return []
      const datos = JSON.parse(bruto) as Array<Partial<ItemCarrito> & {
        key?: string
        productId?: string
        name?: string
        shortColor?: string
        price?: number
        thumb?: string
        size?: TallaPrenda
        quantity?: number
      }>
      return datos.map((entrada) => {
        const prodId = entrada.productoId ?? entrada.productId ?? ''
        const talla = (entrada.talla ?? entrada.size ?? 'M') as TallaPrenda
        const viva = PRENDAS.find((g) => g.id === prodId)
        return {
          clave: entrada.clave ?? entrada.key ?? `${prodId}::${talla}`,
          productoId: prodId,
          nombre: viva?.nombre ?? entrada.nombre ?? entrada.name ?? 'Prenda NORTH',
          colorCorto: viva?.colorCorto ?? entrada.colorCorto ?? entrada.shortColor ?? '',
          precio: viva?.precio ?? entrada.precio ?? entrada.price ?? 0,
          miniatura: viva?.miniatura ?? entrada.miniatura ?? entrada.thumb ?? '',
          talla,
          cantidad: entrada.cantidad ?? entrada.quantity ?? 1,
        }
      })
    } catch {
      return []
    }
  })
  const [agregadoRapido, setAgregadoRapido] = useState(false)

  const progresoGaleriaRef = useRef(0)
  const textoIntroRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_CARRITO, JSON.stringify(carrito))
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [carrito])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 859px)')
    const sincronizar = () => setEsMovil(mq.matches)
    sincronizar()
    mq.addEventListener('change', sincronizar)
    return () => mq.removeEventListener('change', sincronizar)
  }, [])

  useEffect(() => {
    document.body.style.overflow = prendaModal ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [prendaModal])

  // Desplazamiento inverso en el eje Z del showroom: scroll abajo -> atrás, scroll arriba -> avanzar
  useEffect(() => {
    if (modoVista !== 'inicio') return
    let rafId = 0

    const actualizar = () => {
      if (prendaModal) return
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1)
      const y = Math.min(Math.max(window.scrollY, 0), maxScroll)
      const p = Math.min(Math.max(1 - y / maxScroll, 0), 1)
      progresoGaleriaRef.current = p

      if (textoIntroRef.current) {
        const op = Math.max(0, 1 - p / 0.12)
        textoIntroRef.current.style.opacity = op.toFixed(3)
        textoIntroRef.current.style.visibility = op < 0.02 ? 'hidden' : 'visible'
      }

      setEnZonaTrio(p >= 0.72 && p < 0.92)

      const desbloqueado = p >= UMBRAL_PASO_PUERTA
      setPasoPuertaEntrada(desbloqueado)
      if (!desbloqueado) {
        setPrendaHover(null)
        setPrendaFijada(null)
        document.body.style.cursor = 'auto'
      }
    }

    if (necesitaFondoInicialRef.current) {
      necesitaFondoInicialRef.current = false
      const ajustarEntrada = () => {
        const maxInit = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1)
        window.scrollTo({ top: maxInit, behavior: 'auto' })
      }
      ajustarEntrada()
      window.requestAnimationFrame(() => {
        ajustarEntrada()
        actualizar()
      })
    }

    const alScroll = () => {
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1)
      const sigP = Math.min(Math.max(1 - window.scrollY / maxScroll, 0), 1)
      progresoGaleriaRef.current = sigP
      if (sigP < UMBRAL_PASO_PUERTA && document.body.style.cursor !== 'auto') {
        document.body.style.cursor = 'auto'
      }
      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        actualizar()
      })
    }

    let acumRueda = 0
    let inicioToqueY: number | null = null

    const dispararCruceAlInicio = () => {
      if (bloqueoSobresaltoRef.current || prendaModal || veloInicio === 'esperar' || transicionNube) {
        return
      }
      bloqueoSobresaltoRef.current = true
      setPulsoSobresalto((t) => t + 1)
      if (timerSobresaltoRef.current) window.clearTimeout(timerSobresaltoRef.current)
      timerSobresaltoRef.current = window.setTimeout(() => {
        setTransicionNube('inicio')
      }, 190)
    }

    const alFinalPasillo = () => window.scrollY <= 8 && progresoGaleriaRef.current >= 0.95

    const alMoverRueda = (e: WheelEvent) => {
      if (e.deltaY >= 0 || !alFinalPasillo()) {
        acumRueda = 0
        return
      }
      acumRueda += Math.abs(e.deltaY)
      if (acumRueda >= 32) {
        acumRueda = 0
        dispararCruceAlInicio()
      }
    }

    const alTocarInicio = (e: TouchEvent) => {
      inicioToqueY = e.touches[0]?.clientY ?? null
    }

    const alMoverToque = (e: TouchEvent) => {
      if (inicioToqueY === null || !alFinalPasillo()) return
      const actY = e.touches[0]?.clientY ?? inicioToqueY
      if (actY - inicioToqueY > 28) {
        inicioToqueY = null
        dispararCruceAlInicio()
      }
    }

    const alTecla = (e: KeyboardEvent) => {
      if ((e.key === 'ArrowUp' || e.key === 'PageUp') && alFinalPasillo()) {
        dispararCruceAlInicio()
      }
    }

    actualizar()
    window.addEventListener('scroll', alScroll, { passive: true })
    window.addEventListener('resize', actualizar, { passive: true })
    window.addEventListener('wheel', alMoverRueda, { passive: true })
    window.addEventListener('touchstart', alTocarInicio, { passive: true })
    window.addEventListener('touchmove', alMoverToque, { passive: true })
    window.addEventListener('keydown', alTecla)
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', alScroll)
      window.removeEventListener('resize', actualizar)
      window.removeEventListener('wheel', alMoverRueda)
      window.removeEventListener('touchstart', alTocarInicio)
      window.removeEventListener('touchmove', alMoverToque)
      window.removeEventListener('keydown', alTecla)
    }
  }, [modoVista, prendaModal, veloInicio, transicionNube])

  const alInspeccionarPrenda = useCallback(
    (prenda: PrendaCatalogo) => {
      scrollGuardadoRef.current = {
        modo: modoVista === 'catalogo' ? 'catalogo' : 'inicio',
        scrollY: window.scrollY,
      }
      setPrendaModal(prenda)
    },
    [modoVista],
  )

  const alCerrarModal = useCallback(() => {
    const { modo, scrollY } = scrollGuardadoRef.current
    necesitaFondoInicialRef.current = false
    setPrendaModal(null)
    setModoVista(modo)
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: scrollY, behavior: 'auto' })
      })
    })
  }, [])

  const alIrInicio = useCallback(() => {
    if (timerSobresaltoRef.current) window.clearTimeout(timerSobresaltoRef.current)
    bloqueoSobresaltoRef.current = false
    setTransicionNube(null)
    setPrendaModal(null)
    setPrendaFijada(null)
    setPrendaHover(null)
    document.body.style.cursor = 'auto'
    if (modoVista === 'inicio') {
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1)
      window.scrollTo({ top: maxScroll, behavior: 'smooth' })
      return
    }
    progresoGaleriaRef.current = 0
    setPasoPuertaEntrada(false)
    setEnZonaTrio(false)
    setPulsoPortal((t) => t + 1)
    necesitaFondoInicialRef.current = true
    setModoVista('inicio')
  }, [modoVista])

  const reiniciarInicioAlInstante = useCallback(() => {
    const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1)
    progresoGaleriaRef.current = 0
    setPrendaFijada(null)
    setPrendaHover(null)
    setPasoPuertaEntrada(false)
    setEnZonaTrio(false)
    setPulsoPortal((t) => t + 1)
    window.scrollTo({ top: maxScroll, behavior: 'auto' })
  }, [])

  const alIrCatalogo = useCallback(() => {
    setPrendaModal(null)
    setPrendaFijada(null)
    setPrendaHover(null)
    document.body.style.cursor = 'auto'
    setModoVista('catalogo')
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'auto' })
    })
  }, [])

  const alEntrarJuego = useCallback(() => {
    if (timerSobresaltoRef.current) window.clearTimeout(timerSobresaltoRef.current)
    bloqueoSobresaltoRef.current = false
    setTransicionNube(null)
    setPrendaModal(null)
    setPrendaFijada(null)
    setPrendaHover(null)
    document.body.style.cursor = 'auto'
    setModoVista('juego')
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  const iniciarNubeCatalogo = useCallback(() => {
    bloqueoSobresaltoRef.current = true
    setPrendaModal(null)
    setPrendaFijada(null)
    setPrendaHover(null)
    document.body.style.cursor = 'auto'
    setTransicionNube('catalogo')
  }, [])

  const alFinalizarNube = useCallback(() => {
    bloqueoSobresaltoRef.current = false
    setTransicionNube(null)
  }, [])

  const alAgregarCarrito = useCallback((prenda: PrendaCatalogo, talla: TallaPrenda) => {
    const clave = `${prenda.id}::${talla}`
    setCarrito((prev) => {
      const existente = prev.find((i) => i.clave === clave)
      if (existente) {
        return prev.map((i) => (i.clave === clave ? { ...i, cantidad: i.cantidad + 1 } : i))
      }
      return [
        ...prev,
        {
          clave,
          productoId: prenda.id,
          nombre: prenda.nombre,
          colorCorto: prenda.colorCorto,
          precio: prenda.precio,
          miniatura: prenda.miniatura,
          talla,
          cantidad: 1,
        },
      ]
    })
  }, [])

  const alActualizarCantidad = useCallback((clave: string, delta: number) => {
    setCarrito((prev) =>
      prev
        .map((i) => (i.clave === clave ? { ...i, cantidad: i.cantidad + delta } : i))
        .filter((i) => i.cantidad > 0),
    )
  }, [])

  const alEliminarCarrito = useCallback((clave: string) => {
    setCarrito((prev) => prev.filter((i) => i.clave !== clave))
  }, [])

  const alVaciarCarrito = useCallback(() => {
    setCarrito([])
  }, [])

  const prendaActivaGaleria = prendaFijada ?? prendaHover
  const prendaCentroTrio = PRENDAS[indiceCentroTrio % PRENDAS.length]
  const cantidadCarrito = useMemo(
    () => carrito.reduce((s, i) => s + i.cantidad, 0),
    [carrito],
  )
  const modoEmbebidoFlutter =
    typeof window !== 'undefined' && window.location.search.includes('app=flutter')

  return (
    <div className="relative bg-obsidian text-white">
      {!modoEmbebidoFlutter && (
        <BarraNavegacion
          modoVista={modoVista}
          cantidadCarrito={cantidadCarrito}
          alIrInicio={alIrInicio}
          alIrCatalogo={alIrCatalogo}
          alIrJuego={alEntrarJuego}
          alAbrirCarrito={() => setCarritoAbierto(true)}
        />
      )}

      {modoVista === 'inicio' ? (
        <>
          <EscenaGaleriaPrincipal
            progresoRef={progresoGaleriaRef}
            pulsoPortal={pulsoPortal}
            pulsoSobresalto={pulsoSobresalto}
            idPrendaActiva={pasoPuertaEntrada ? (prendaActivaGaleria?.id ?? null) : null}
            indiceCentroTrio={indiceCentroTrio}
            esMovil={esMovil}
            puedeInteractuar={pasoPuertaEntrada}
            alPasarCursorPrenda={(p) => {
              if (progresoGaleriaRef.current < UMBRAL_PASO_PUERTA) return
              if (!prendaFijada) setPrendaHover(p)
            }}
            alSeleccionarPrenda={(p) => {
              if (progresoGaleriaRef.current < UMBRAL_PASO_PUERTA) return
              setPrendaFijada(p)
              setAgregadoRapido(false)
            }}
            alEntrarJuego={alEntrarJuego}
            alEntrarCatalogo={iniciarNubeCatalogo}
            alEstarLogoListo={alEstarLogoHeroListo}
          />

          <div
            className={`pointer-events-none fixed inset-x-0 bottom-12 sm:bottom-16 z-20 transition-opacity duration-700 ease-out ${
              veloInicio === 'esperar' ? 'opacity-0 invisible' : 'opacity-100'
            }`}
          >
            <div
              ref={textoIntroRef}
              onPointerDown={(e) => {
                toqueEntradaYRef.current = e.clientY
              }}
              onPointerMove={(e) => {
                if (toqueEntradaYRef.current === null) return
                if (Math.abs(toqueEntradaYRef.current - e.clientY) > 32) {
                  toqueEntradaYRef.current = null
                  const maxScroll = Math.max(
                    document.documentElement.scrollHeight - window.innerHeight,
                    1,
                  )
                  window.scrollTo({ top: maxScroll * 0.75, behavior: 'smooth' })
                }
              }}
              onPointerUp={() => {
                toqueEntradaYRef.current = null
              }}
              className="pointer-events-auto flex flex-col items-center text-center px-5 select-none touch-none"
            >
              <p className="text-[10px] font-mono tracking-[0.32em] uppercase text-zinc-400">
                ESTUDIO TEXTIL · ARCHIVO 01
              </p>
              <p className="mt-2 font-display text-2xl sm:text-3xl text-white/90 tracking-wide">
                Desliza el dedo para entrar
              </p>
              <button
                onClick={() => {
                  const maxScroll = Math.max(
                    document.documentElement.scrollHeight - window.innerHeight,
                    1,
                  )
                  window.scrollTo({ top: maxScroll * 0.75, behavior: 'smooth' })
                }}
                className="pointer-events-auto mt-5 glass-dark rounded-full px-6 py-2.5 text-[10px] tracking-[0.2em] uppercase text-white/95 hover:border-white/40 transition-all cursor-pointer flex items-center gap-2"
              >
                <span className="inline-block w-2 h-2 rounded-full bg-[#D8C7B4] animate-pulse" />
                <span>Arrastra o toca para entrar ↑</span>
              </button>
            </div>
          </div>

          {pasoPuertaEntrada && prendaActivaGaleria && (
            <div className="pointer-events-none fixed bottom-20 sm:bottom-24 inset-x-0 z-30 flex justify-center px-4">
              <div className="pointer-events-auto glass-dark rounded-2xl p-4 sm:p-5 w-full max-w-md text-white select-none">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[9.5px] font-mono tracking-[0.22em] uppercase text-[#D8C7B4]">
                      {prendaActivaGaleria.codigo} · {prendaActivaGaleria.colorCorto}
                    </p>
                    <h3 className="font-display text-2xl text-white mt-0.5">
                      {prendaActivaGaleria.nombre}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono font-semibold text-[#D8C7B4]">
                      {formatearCOP(prendaActivaGaleria.precio)}
                    </span>
                    {prendaFijada && (
                      <button
                        onClick={() => {
                          setPrendaFijada(null)
                          setPrendaHover(null)
                        }}
                        aria-label="Quitar selección"
                        className="glass-dark w-7 h-7 rounded-full flex items-center justify-center text-xs text-white/80 hover:text-white cursor-pointer"
                      >
                        Cerrar
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs text-zinc-300 leading-relaxed mt-2">
                  {prendaActivaGaleria.detalleConfeccion}
                </p>

                <div className="mt-3.5 flex items-center gap-2">
                  <button
                    onClick={() => alInspeccionarPrenda(prendaActivaGaleria)}
                    className="glass-dark px-4 py-2 rounded-full text-[10px] tracking-[0.16em] uppercase text-white hover:bg-white/20 transition-all cursor-pointer"
                  >
                    Ver 360°
                  </button>
                  <button
                    onClick={() => {
                      alAgregarCarrito(prendaActivaGaleria, 'M')
                      setAgregadoRapido(true)
                      setTimeout(() => setAgregadoRapido(false), 1400)
                    }}
                    className="px-4 py-2 rounded-full bg-[#D8C7B4] text-[#1A1714] text-[10px] font-semibold tracking-[0.16em] uppercase hover:bg-[#C5AF97] transition-colors cursor-pointer"
                  >
                    {agregadoRapido ? 'Añadido (M)' : 'Añadir al carrito'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {enZonaTrio && (
            <div className="pointer-events-none fixed bottom-5 sm:bottom-8 inset-x-0 z-30 flex justify-center px-4">
              <div className="pointer-events-auto glass-dark rounded-full px-3 py-1.5 flex items-center gap-3 select-none">
                <button
                  onClick={() =>
                    setIndiceCentroTrio((i) => (i - 1 + PRENDAS.length) % PRENDAS.length)
                  }
                  aria-label="Prenda anterior en trío"
                  className="glass-dark w-8 h-8 rounded-full flex items-center justify-center text-xs text-white hover:bg-white/20 cursor-pointer"
                >
                  ←
                </button>
                <button
                  onClick={() => alInspeccionarPrenda(prendaCentroTrio)}
                  className="px-2 text-center cursor-pointer"
                >
                  <span className="block text-[9px] font-mono tracking-[0.2em] uppercase text-[#D8C7B4]">
                    {prendaCentroTrio.codigo} · {formatearCOP(prendaCentroTrio.precio)}
                  </span>
                  <span className="block text-[11px] font-medium tracking-wider text-white">
                    {prendaCentroTrio.nombre}
                  </span>
                </button>
                <button
                  onClick={() => setIndiceCentroTrio((i) => (i + 1) % PRENDAS.length)}
                  aria-label="Siguiente prenda en trío"
                  className="glass-dark w-8 h-8 rounded-full flex items-center justify-center text-xs text-white hover:bg-white/20 cursor-pointer"
                >
                  →
                </button>
              </div>
            </div>
          )}

          <main className="relative z-0 pointer-events-none select-none" aria-hidden="true">
            <div className="h-[520vh]" />
          </main>
        </>
      ) : modoVista === 'catalogo' ? (
        <VistaCatalogoEditorial
          alInspeccionarPrenda={alInspeccionarPrenda}
          alAgregarCarrito={alAgregarCarrito}
        />
      ) : (
        <VistaJuego alIrInicio={alIrInicio} alIrCatalogo={alIrCatalogo} />
      )}

      <ModalVisorPrenda
        prenda={prendaModal}
        esMovil={esMovil}
        alCerrar={alCerrarModal}
        alSeleccionarPrenda={setPrendaModal}
        alAgregarCarrito={alAgregarCarrito}
      />

      <PanelCarrito
        abierto={carritoAbierto}
        elementos={carrito}
        alCerrar={() => setCarritoAbierto(false)}
        alActualizarCantidad={alActualizarCantidad}
        alEliminar={alEliminarCarrito}
        alVaciar={alVaciarCarrito}
        alIrCatalogo={alIrCatalogo}
      />

      {veloInicio !== 'listo' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-30 transition-opacity duration-700 ease-out ${
            veloInicio === 'esperar' ? 'opacity-95' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(circle 34% at 50% 48%, rgba(8,8,10,0.04) 0%, rgba(8,8,10,0.78) 46%, rgba(6,6,8,0.96) 78%)',
          }}
        />
      )}

      <TransicionNubeCatalogo
        activa={Boolean(transicionNube)}
        esMovil={esMovil}
        alCambiarVista={
          transicionNube === 'inicio' ? reiniciarInicioAlInstante : alIrCatalogo
        }
        alFinalizar={alFinalizarNube}
      />
    </div>
  )
}
