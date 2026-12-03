/**
 * @file VistaCatalogoEditorial.tsx
 * @description Vista editorial paginada del catálogo de 30 prendas NORTH.
 * Presenta filtros por categoría, animaciones suaves ligadas al scroll vertical,
 * tarjetas sobre tono arena cálido y paginación numerada persistente en sesión.
 */

import { useEffect, useRef, useState } from 'react'
import {
  PRENDAS,
  formatearCOP,
  type CategoriaPrenda,
  type PrendaCatalogo,
  type TallaPrenda,
} from '../../datos/catalogoNorth'

interface PropiedadesVistaCatalogoEditorial {
  alInspeccionarPrenda: (prenda: PrendaCatalogo) => void
  alAgregarCarrito: (prenda: PrendaCatalogo, talla: TallaPrenda) => void
}

const CLAVE_ESTADO_CATALOGO = 'north-catalog-state'

const CATEGORIAS: CategoriaPrenda[] = [
  'Todas',
  'Camisas',
  'Camisillas',
  'Sobrecamisas',
  'Polos',
  'Buzos',
  'Chaquetas',
]

const ELEMENTOS_POR_PAGINA = 6

function cargarEstadoCatalogoGuardado(): { categoria: CategoriaPrenda; pagina: number } {
  if (typeof window === 'undefined') return { categoria: 'Todas', pagina: 1 }
  try {
    const bruto = sessionStorage.getItem(CLAVE_ESTADO_CATALOGO)
    if (!bruto) return { categoria: 'Todas', pagina: 1 }
    const analizado = JSON.parse(bruto) as { categoria?: CategoriaPrenda; pagina?: number }
    const catValida = CATEGORIAS.includes(analizado.categoria as CategoriaPrenda)
      ? (analizado.categoria as CategoriaPrenda)
      : 'Todas'
    const pagValida =
      typeof analizado.pagina === 'number' && analizado.pagina >= 1
        ? Math.floor(analizado.pagina)
        : 1
    return { categoria: catValida, pagina: pagValida }
  } catch {
    return { categoria: 'Todas', pagina: 1 }
  }
}

function BloquePrendaEditorial({
  prenda,
  indice,
  alInspeccionar,
  alAgregarCarrito,
}: {
  prenda: PrendaCatalogo
  indice: number
  alInspeccionar: () => void
  alAgregarCarrito: (prenda: PrendaCatalogo, talla: TallaPrenda) => void
}) {
  const [talla, setTalla] = useState<TallaPrenda>('M')
  const [agregada, setAgregada] = useState(false)
  const [revelada, setRevelada] = useState(false)
  const articuloRef = useRef<HTMLElement>(null)
  const tarjeta3DRef = useRef<HTMLDivElement>(null)
  const paralajeRef = useRef<HTMLDivElement>(null)
  const textoParalajeRef = useRef<HTMLDivElement>(null)

  const esPar = indice % 2 === 0

  useEffect(() => {
    const el = articuloRef.current
    if (!el) return

    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (entrada.isIntersecting) setRevelada(true)
        }
      },
      { threshold: 0.06 },
    )
    observador.observe(el)

    let rafId = 0
    const sincronizarMovimientoScroll = () => {
      rafId = 0
      const caja = paralajeRef.current
      const tarjeta3D = tarjeta3DRef.current
      const bloqueTexto = textoParalajeRef.current
      if (!caja || window.innerHeight <= 0) return
      const rect = (tarjeta3D ?? caja).getBoundingClientRect()
      const centro = rect.top + rect.height * 0.5
      const norm = Math.max(
        -1,
        Math.min(1, (window.innerHeight * 0.5 - centro) / (window.innerHeight * 0.72)),
      )
      const cercania = 1 - Math.abs(norm)

      // Estilo Shopify Winter: inclinación 3D en perspectiva + paralaje opuesto entre imagen y texto
      if (tarjeta3D) {
        const tiltX = (norm * 7.5).toFixed(2)
        const tiltY = (norm * (esPar ? -5.5 : 5.5)).toFixed(2)
        const escalaCard = (0.93 + cercania * 0.07).toFixed(4)
        tarjeta3D.style.transform = `perspective(1200px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale(${escalaCard})`
      }

      const desplazamientoY = (norm * -38).toFixed(2)
      const zoom = (0.95 + cercania * 0.12).toFixed(4)
      caja.style.transform = `translate3d(0, ${desplazamientoY}px, 0) scale(${zoom})`

      if (bloqueTexto) {
        const textoY = (norm * 24).toFixed(2)
        bloqueTexto.style.transform = `translate3d(0, ${textoY}px, 0)`
        bloqueTexto.style.opacity = (0.45 + cercania * 0.55).toFixed(3)
      }
    }

    const alHacerScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(sincronizarMovimientoScroll)
    }

    sincronizarMovimientoScroll()
    window.addEventListener('scroll', alHacerScroll, { passive: true })
    window.addEventListener('resize', alHacerScroll, { passive: true })
    return () => {
      observador.disconnect()
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', alHacerScroll)
      window.removeEventListener('resize', alHacerScroll)
    }
  }, [esPar])

  const manejarAgregar = () => {
    alAgregarCarrito(prenda, talla)
    setAgregada(true)
    setTimeout(() => setAgregada(false), 1400)
  }

  return (
    <article
      ref={articuloRef}
      style={{
        transitionDelay: `${Math.min(indice * 65, 260)}ms`,
      }}
      className={`mx-auto max-w-6xl py-10 sm:py-14 border-b border-white/[0.06] last:border-b-0 transition-all duration-700 ease-out ${
        revelada
          ? 'opacity-100 translate-y-0 translate-x-0 scale-100'
          : esPar
            ? 'opacity-0 translate-y-10 -translate-x-5 scale-[0.96]'
            : 'opacity-0 translate-y-10 translate-x-5 scale-[0.96]'
      }`}
    >
      <div
        className={`grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-center ${
          esPar ? '' : 'lg:[&>*:first-child]:order-2'
        }`}
      >
        <div className="lg:col-span-6">
          <div
            ref={tarjeta3DRef}
            className="group overflow-hidden rounded-2xl border border-[#B2A28E]/60 hover:border-[#C7B9A6]/85 shadow-[0_24px_60px_rgba(0,0,0,0.45)] hover:shadow-[0_28px_72px_rgba(0,0,0,0.58)] will-change-transform transition-[border-color,box-shadow] duration-500"
          >
            <div
              onClick={alInspeccionar}
              style={{
                background:
                  'radial-gradient(ellipse 74% 68% at 50% 46%, #C7B9A6 0%, #B7A793 58%, #A3927D 100%)',
              }}
              className="relative aspect-[4/5] w-full cursor-pointer overflow-hidden"
            >
              <div className="pointer-events-none absolute inset-x-10 bottom-5 h-5 rounded-full bg-[#1A1714]/18 blur-md transition-transform duration-500 group-hover:scale-90 group-hover:opacity-85" />

              <div
                ref={paralajeRef}
                className="h-full w-full will-change-transform transition-transform duration-150 ease-out"
              >
                <div
                  style={{ animationDelay: `${(indice % 3) * 0.65}s` }}
                  className="h-full w-full animate-catalog-float"
                >
                  <img
                    src={prenda.miniatura}
                    alt={prenda.nombre}
                    loading="lazy"
                    style={{
                      filter: 'contrast(1.06) saturate(1.04) drop-shadow(0 14px 24px rgba(26,23,20,0.22))',
                      WebkitMaskImage:
                        'radial-gradient(closest-side at 50% 48%, #000 68%, transparent 98%)',
                      maskImage:
                        'radial-gradient(closest-side at 50% 48%, #000 68%, transparent 98%)',
                    }}
                    className="h-full w-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                  />
                </div>
              </div>

              <span className="pointer-events-none absolute top-3.5 left-3.5 z-10 glass-light rounded-full px-3 py-1 text-[9.5px] font-mono tracking-[0.16em] uppercase text-[#1A1714] transition-transform duration-300 group-hover:translate-x-0.5">
                {prenda.gramaje}
              </span>
              <span className="pointer-events-none absolute top-3.5 right-3.5 z-10 glass-light rounded-full px-3 py-1 text-[9.5px] font-mono tracking-[0.16em] uppercase text-[#1A1714] transition-transform duration-300 group-hover:-translate-x-0.5">
                Vista 360° ↗
              </span>
            </div>

            <div className="cafecito-bar px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[9.5px] font-mono tracking-[0.2em] uppercase text-[#1A1714]/65">
                  {prenda.codigo} · {prenda.colorCorto}
                </p>
                <h3 className="text-sm font-semibold tracking-[0.06em] text-[#1A1714] truncate mt-0.5">
                  {prenda.nombre}
                </h3>
              </div>
              <span className="text-sm font-mono font-semibold text-[#1A1714] flex-shrink-0">
                {formatearCOP(prenda.precio)}
              </span>
            </div>
          </div>
        </div>

        <div ref={textoParalajeRef} className="lg:col-span-6 space-y-5 select-none will-change-transform">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="w-2.5 h-2.5 rounded-full ring-1 ring-white/25"
                style={{ backgroundColor: prenda.acento }}
              />
              <span className="text-[10px] font-mono tracking-[0.24em] uppercase text-[#D8C7B4]">
                {prenda.categoria} · {prenda.gramaje}
              </span>
              <span className="glass-dark rounded-full px-2.5 py-0.5 text-[9px] font-mono tracking-[0.14em] uppercase text-zinc-300">
                {prenda.codigo}
              </span>
            </div>

            <h2 className="font-display text-3xl sm:text-5xl text-white tracking-wide mt-2 leading-tight">
              {prenda.nombre}
            </h2>
            <p className="mt-1 font-display italic text-xl text-[#C5AF97]">
              {prenda.colorCorto}
            </p>
          </div>

          <div className="glass-dark rounded-2xl p-5 space-y-3 border border-white/10 hover:border-[#D8C7B4]/30 transition-colors duration-300">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                  Tejido &amp; Gramaje
                </p>
                <p className="text-zinc-100 mt-1">
                  {prenda.tela} ({prenda.gramaje})
                </p>
              </div>
              <div>
                <p className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                  Ubicación NORTH
                </p>
                <p className="text-[#D8C7B4] mt-1">{prenda.ubicacionLogo}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <p className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                Confección &amp; Detalles
              </p>
              <p className="text-xs sm:text-[13px] text-zinc-200 leading-relaxed mt-1">
                {prenda.detalleConfeccion}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              {prenda.tallas.map((s) => (
                <button
                  key={s}
                  onClick={() => setTalla(s)}
                  className={`w-9 h-9 rounded-full text-[11px] font-mono transition-all cursor-pointer ${
                    talla === s
                      ? 'bg-[#D8C7B4] text-[#1A1714] font-semibold scale-105 shadow-[0_0_16px_rgba(216,199,180,0.28)]'
                      : 'glass-dark text-white/75 hover:text-white hover:border-white/30'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <button
              onClick={manejarAgregar}
              className={`px-5 py-2.5 rounded-full text-[10.5px] tracking-[0.18em] uppercase font-medium transition-all cursor-pointer ${
                agregada
                  ? 'bg-[#C5AF97] text-[#1A1714]'
                  : 'glass-dark text-white hover:bg-white/20 hover:border-white/35'
              }`}
            >
              {agregada ? '✓ Añadido al carrito' : 'Añadir al carrito'}
            </button>

            <button
              onClick={alInspeccionar}
              className="glass-dark px-5 py-2.5 rounded-full text-[10.5px] tracking-[0.18em] uppercase text-[#D8C7B4] hover:text-white hover:border-[#D8C7B4]/45 transition-all cursor-pointer"
            >
              Inspeccionar 360°
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}

/** Sección editorial completa del catálogo con filtros, listado animado y paginación numerada. */
export default function VistaCatalogoEditorial({
  alInspeccionarPrenda,
  alAgregarCarrito,
}: PropiedadesVistaCatalogoEditorial) {
  const estadoInicial = cargarEstadoCatalogoGuardado()
  const [categoria, setCategoria] = useState<CategoriaPrenda>(estadoInicial.categoria)
  const [pagina, setPagina] = useState(estadoInicial.pagina)

  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE_ESTADO_CATALOGO, JSON.stringify({ categoria, pagina }))
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [categoria, pagina])

  const elementos =
    categoria === 'Todas'
      ? PRENDAS
      : PRENDAS.filter((g) => g.categoria === categoria)

  const totalPaginas = Math.max(1, Math.ceil(elementos.length / ELEMENTOS_POR_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const inicioIdx = (paginaActual - 1) * ELEMENTOS_POR_PAGINA
  const visibles = elementos.slice(inicioIdx, inicioIdx + ELEMENTOS_POR_PAGINA)
  const numerosPagina = Array.from({ length: totalPaginas }, (_, i) => i + 1)

  const alElegirCategoria = (cat: CategoriaPrenda) => {
    setCategoria(cat)
    setPagina(1)
  }

  const alCambiarPagina = (sigPagina: number) => {
    const acotada = Math.min(Math.max(sigPagina, 1), totalPaginas)
    if (acotada === paginaActual) return
    setPagina(acotada)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <main
      className="min-h-screen pt-24 sm:pt-28 pb-24 px-4 sm:px-8 md:px-12"
      style={{
        background:
          'radial-gradient(ellipse 80% 50% at 50% 0%, #171514 0%, #0A090A 55%, #08080A 100%)',
      }}
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-8 border-b border-white/10">
          <div>
            <p className="text-[10px] font-mono tracking-[0.28em] uppercase text-[#C5AF97]">
              ARCHIVO COMPLETO · {elementos.length} PRENDAS · PÁGINA {paginaActual} DE {totalPaginas}
            </p>
            <h1 className="font-display text-4xl sm:text-6xl text-white tracking-wide mt-1">
              Catálogo Editorial
            </h1>
          </div>

          <div className="glass-dark rounded-2xl sm:rounded-full p-1 flex flex-wrap sm:flex-nowrap items-center gap-1 self-start max-w-full">
            {CATEGORIAS.map((cat) => (
              <button
                key={cat}
                onClick={() => alElegirCategoria(cat)}
                className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[9.5px] sm:text-[10px] tracking-[0.12em] sm:tracking-[0.14em] uppercase whitespace-nowrap transition-all cursor-pointer ${
                  categoria === cat
                    ? 'bg-[#D8C7B4] text-[#1A1714] font-semibold'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div key={`${categoria}-${paginaActual}`}>
          {visibles.map((prenda, idx) => (
            <BloquePrendaEditorial
              key={prenda.id}
              prenda={prenda}
              indice={idx}
              alInspeccionar={() => alInspeccionarPrenda(prenda)}
              alAgregarCarrito={alAgregarCarrito}
            />
          ))}
        </div>

        <nav
          aria-label="Paginación del catálogo"
          className="mt-10 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 select-none"
        >
          <p className="text-[10.5px] font-mono tracking-[0.2em] uppercase text-zinc-400">
            Mostrando {inicioIdx + 1}–{Math.min(inicioIdx + ELEMENTOS_POR_PAGINA, elementos.length)} de{' '}
            {elementos.length} prendas
          </p>

          <div className="glass-dark rounded-full p-1.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => alCambiarPagina(paginaActual - 1)}
              disabled={paginaActual <= 1}
              aria-label="Página anterior"
              className="w-9 h-9 rounded-full flex items-center justify-center text-sm text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
            >
              ‹
            </button>

            {numerosPagina.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => alCambiarPagina(num)}
                aria-label={`Página ${num}`}
                aria-current={num === paginaActual ? 'page' : undefined}
                className={`w-9 h-9 rounded-full text-xs font-mono transition-all cursor-pointer ${
                  num === paginaActual
                    ? 'bg-[#D8C7B4] text-[#1A1714] font-semibold shadow-[0_0_20px_rgba(216,199,180,0.35)] scale-105'
                    : 'text-zinc-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              onClick={() => alCambiarPagina(paginaActual + 1)}
              disabled={paginaActual >= totalPaginas}
              aria-label="Página siguiente"
              className="w-9 h-9 rounded-full flex items-center justify-center text-sm text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
            >
              ›
            </button>
          </div>
        </nav>
      </div>
    </main>
  )
}
