import { useEffect, useRef, useState, type MouseEvent } from 'react'
import {
  GARMENTS,
  formatCOP,
  type GarmentCategory,
  type GarmentProduct,
  type GarmentSize,
} from '../../data/northCatalog'

interface CatalogEditorialViewProps {
  onInspectProduct: (product: GarmentProduct) => void
  onAddToCart: (product: GarmentProduct, size: GarmentSize) => void
}

const CATALOG_STATE_KEY = 'north-catalog-state'

const CATEGORIES: GarmentCategory[] = [
  'Todas',
  'Camisas',
  'Camisillas',
  'Sobrecamisas',
  'Polos',
  'Buzos',
  'Chaquetas',
]

const ITEMS_PER_PAGE = 6

function loadSavedCatalogState(): { category: GarmentCategory; page: number } {
  if (typeof window === 'undefined') return { category: 'Todas', page: 1 }
  try {
    const raw = sessionStorage.getItem(CATALOG_STATE_KEY)
    if (!raw) return { category: 'Todas', page: 1 }
    const parsed = JSON.parse(raw) as { category?: GarmentCategory; page?: number }
    const validCat = CATEGORIES.includes(parsed.category as GarmentCategory)
      ? (parsed.category as GarmentCategory)
      : 'Todas'
    const validPage =
      typeof parsed.page === 'number' && parsed.page >= 1 ? Math.floor(parsed.page) : 1
    return { category: validCat, page: validPage }
  } catch {
    return { category: 'Todas', page: 1 }
  }
}

function EditorialGarmentBlock({
  product,
  index,
  onInspect,
  onAddToCart,
}: {
  product: GarmentProduct
  index: number
  onInspect: () => void
  onAddToCart: (product: GarmentProduct, size: GarmentSize) => void
}) {
  const [size, setSize] = useState<GarmentSize>('M')
  const [added, setAdded] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, px: 50, py: 50, hover: false })
  const articleRef = useRef<HTMLElement>(null)
  const parallaxRef = useRef<HTMLDivElement>(null)

  const even = index % 2 === 0

  // Scroll-triggered reveal & continuous 2D scroll-linked parallax/sway (zero WebGL / zero setState per frame)
  useEffect(() => {
    const el = articleRef.current
    if (!el) return

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true)
          }
        }
      },
      { threshold: 0.08 },
    )
    io.observe(el)

    let rafId = 0
    const syncScrollMotion = () => {
      rafId = 0
      const box = parallaxRef.current
      if (!box || window.innerHeight <= 0) return
      const rect = box.getBoundingClientRect()
      const center = rect.top + rect.height * 0.5
      const norm = Math.max(-1, Math.min(1, (window.innerHeight * 0.5 - center) / (window.innerHeight * 0.75)))
      const shiftY = (norm * -18).toFixed(2)
      const zoom = (1 + (1 - Math.abs(norm)) * 0.055).toFixed(4)
      box.style.transform = `translate3d(0, ${shiftY}px, 0) scale(${zoom})`
    }

    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(syncScrollMotion)
    }

    syncScrollMotion()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      io.disconnect()
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [even])

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width
    const ny = (e.clientY - rect.top) / rect.height
    setTilt({
      rx: -(ny - 0.5) * 9,
      ry: (nx - 0.5) * 11,
      px: nx * 100,
      py: ny * 100,
      hover: true,
    })
  }

  const handleLeave = () => {
    setTilt((prev) => ({ ...prev, rx: 0, ry: 0, hover: false }))
  }

  const handleAdd = () => {
    onAddToCart(product, size)
    setAdded(true)
    setTimeout(() => setAdded(false), 1400)
  }

  return (
    <article
      ref={articleRef}
      style={{
        transitionDelay: `${Math.min(index * 65, 260)}ms`,
      }}
      className={`mx-auto max-w-6xl py-10 sm:py-14 border-b border-white/[0.06] last:border-b-0 transition-all duration-700 ease-out ${
        revealed ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-[0.975]'
      }`}
    >
      <div
        className={`grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-center ${
          even ? '' : 'lg:[&>*:first-child]:order-2'
        }`}
      >
        {/* Garment Card: Warm Cafecito Backdrop + Scroll-Reactive Parallax + Cursor Perspective Tilt */}
        <div className="lg:col-span-6">
          <div className="group overflow-hidden rounded-2xl border border-[#B39B82]/50 hover:border-[#D8C7B4]/90 shadow-[0_24px_60px_rgba(0,0,0,0.48)] hover:shadow-[0_28px_72px_rgba(197,175,151,0.18)] transition-all duration-500">
            <div
              onClick={onInspect}
              onMouseMove={handleMove}
              onMouseLeave={handleLeave}
              style={{
                background:
                  'radial-gradient(ellipse 75% 70% at 50% 44%, #DFD0BE 0%, #D8C7B4 55%, #C9B49C 100%)',
              }}
              className="relative aspect-[4/5] w-full cursor-pointer overflow-hidden"
            >
              {/* Cursor-reactive soft specular sheen */}
              <div
                aria-hidden="true"
                style={{
                  opacity: tilt.hover ? 0.52 : 0,
                  background: `radial-gradient(circle 220px at ${tilt.px}% ${tilt.py}%, rgba(255,255,255,0.44), transparent 72%)`,
                }}
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              />

              {/* Floor contact shadow */}
              <div
                className={`pointer-events-none absolute inset-x-10 bottom-5 h-5 rounded-full bg-[#1A1714]/15 blur-md transition-transform duration-500 ${
                  tilt.hover ? 'scale-90 opacity-80' : 'scale-100 opacity-100'
                }`}
              />

              {/* Scroll-driven animated artwork wrapper + smooth hover perspective tilt */}
              <div
                ref={parallaxRef}
                className="h-full w-full will-change-transform transition-transform duration-150 ease-out"
              >
                <div
                  style={{ animationDelay: `${(index % 3) * 0.65}s` }}
                  className="h-full w-full animate-catalog-float"
                >
                  <img
                    src={product.thumb}
                    alt={product.name}
                    loading="lazy"
                    style={{
                      WebkitMaskImage:
                        'radial-gradient(closest-side at 50% 48%, #000 54%, transparent 92%)',
                      maskImage:
                        'radial-gradient(closest-side at 50% 48%, #000 54%, transparent 92%)',
                      transform: tilt.hover
                        ? `perspective(950px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.06)`
                        : 'perspective(950px) rotateX(0deg) rotateY(0deg) scale(1)',
                    }}
                    className="h-full w-full object-contain transition-transform duration-300 ease-out"
                  />
                </div>
              </div>

              <span className="pointer-events-none absolute top-3.5 left-3.5 z-10 glass-light rounded-full px-3 py-1 text-[9.5px] font-mono tracking-[0.16em] uppercase text-[#1A1714] transition-transform duration-300 group-hover:translate-x-0.5">
                {product.gsm}
              </span>
              <span className="pointer-events-none absolute top-3.5 right-3.5 z-10 glass-light rounded-full px-3 py-1 text-[9.5px] font-mono tracking-[0.16em] uppercase text-[#1A1714] transition-transform duration-300 group-hover:-translate-x-0.5">
                Vista 360° ↗
              </span>
            </div>

            {/* Required Cafecito bottom zone under the garment */}
            <div className="cafecito-bar px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[9.5px] font-mono tracking-[0.2em] uppercase text-[#1A1714]/65">
                  {product.code} · {product.shortColor}
                </p>
                <h3 className="text-sm font-semibold tracking-[0.06em] text-[#1A1714] truncate mt-0.5">
                  {product.name}
                </h3>
              </div>
              <span className="text-sm font-mono font-semibold text-[#1A1714] flex-shrink-0">
                {formatCOP(product.price)}
              </span>
            </div>
          </div>
        </div>

        {/* Editorial Details in Front / Beside the Garment */}
        <div className="lg:col-span-6 space-y-5 select-none">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="w-2.5 h-2.5 rounded-full ring-1 ring-white/25"
                style={{ backgroundColor: product.accent }}
              />
              <span className="text-[10px] font-mono tracking-[0.24em] uppercase text-[#D8C7B4]">
                {product.category} · {product.gsm}
              </span>
              <span className="glass-dark rounded-full px-2.5 py-0.5 text-[9px] font-mono tracking-[0.14em] uppercase text-zinc-300">
                {product.code}
              </span>
            </div>

            <h2 className="font-display text-3xl sm:text-5xl text-white tracking-wide mt-2 leading-tight">
              {product.name}
            </h2>
            <p className="mt-1 font-display italic text-xl text-[#C5AF97]">
              {product.shortColor}
            </p>
          </div>

          {/* Technical fabric & craft specs */}
          <div className="glass-dark rounded-2xl p-5 space-y-3 border border-white/10 hover:border-[#D8C7B4]/30 transition-colors duration-300">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                  Tejido &amp; Gramaje
                </p>
                <p className="text-zinc-100 mt-1">
                  {product.fabric} ({product.gsm})
                </p>
              </div>
              <div>
                <p className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                  Ubicación NORTH
                </p>
                <p className="text-[#D8C7B4] mt-1">{product.logoPlacement}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <p className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                Confección &amp; Detalles
              </p>
              <p className="text-xs sm:text-[13px] text-zinc-200 leading-relaxed mt-1">
                {product.craftDetail}
              </p>
            </div>
          </div>

          {/* Sizes + Glass Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              {product.sizes.map((s) => (
                <button
                  key={s}
                  onClick={() => setSize(s)}
                  className={`w-9 h-9 rounded-full text-[11px] font-mono transition-all cursor-pointer ${
                    size === s
                      ? 'bg-[#D8C7B4] text-[#1A1714] font-semibold scale-105 shadow-[0_0_16px_rgba(216,199,180,0.28)]'
                      : 'glass-dark text-white/75 hover:text-white hover:border-white/30'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <button
              onClick={handleAdd}
              className={`px-5 py-2.5 rounded-full text-[10.5px] tracking-[0.18em] uppercase font-medium transition-all cursor-pointer ${
                added
                  ? 'bg-[#C5AF97] text-[#1A1714]'
                  : 'glass-dark text-white hover:bg-white/20 hover:border-white/35'
              }`}
            >
              {added ? '✓ Añadido al carrito' : 'Añadir al carrito'}
            </button>

            <button
              onClick={onInspect}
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

export default function CatalogEditorialView({
  onInspectProduct,
  onAddToCart,
}: CatalogEditorialViewProps) {
  const initialState = loadSavedCatalogState()
  const [category, setCategory] = useState<GarmentCategory>(initialState.category)
  const [page, setPage] = useState(initialState.page)

  useEffect(() => {
    try {
      sessionStorage.setItem(CATALOG_STATE_KEY, JSON.stringify({ category, page }))
    } catch {
      // Ignore storage write errors
    }
  }, [category, page])

  const items =
    category === 'Todas'
      ? GARMENTS
      : GARMENTS.filter((g) => g.category === category)

  const totalPages = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE))
  const currentPage = Math.min(page, totalPages)
  const startIdx = (currentPage - 1) * ITEMS_PER_PAGE
  const visibleItems = items.slice(startIdx, startIdx + ITEMS_PER_PAGE)
  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1)

  const handleSelectCategory = (cat: GarmentCategory) => {
    setCategory(cat)
    setPage(1)
  }

  const handleChangePage = (nextPage: number) => {
    const clamped = Math.min(Math.max(nextPage, 1), totalPages)
    if (clamped === currentPage) return
    setPage(clamped)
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
        {/* Editorial Catalog Header + Frosted Glass Filters */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-8 border-b border-white/10">
          <div>
            <p className="text-[10px] font-mono tracking-[0.28em] uppercase text-[#C5AF97]">
              ARCHIVO COMPLETO · {items.length} PRENDAS · PÁGINA {currentPage} DE {totalPages}
            </p>
            <h1 className="font-display text-4xl sm:text-6xl text-white tracking-wide mt-1">
              Catálogo Editorial
            </h1>
          </div>

          <div className="glass-dark rounded-2xl sm:rounded-full p-1 flex flex-wrap sm:flex-nowrap items-center gap-1 self-start max-w-full">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => handleSelectCategory(cat)}
                className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[9.5px] sm:text-[10px] tracking-[0.12em] sm:tracking-[0.14em] uppercase whitespace-nowrap transition-all cursor-pointer ${
                  category === cat
                    ? 'bg-[#D8C7B4] text-[#1A1714] font-semibold'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Paginated, animated scroll editorial garment feed */}
        <div key={`${category}-${currentPage}`}>
          {visibleItems.map((product, idx) => (
            <EditorialGarmentBlock
              key={product.id}
              product={product}
              index={idx}
              onInspect={() => onInspectProduct(product)}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>

        {/* Glassmorphism Numbered Pagination Bar (1, 2, 3, 4...) */}
        <nav
          aria-label="Paginación del catálogo"
          className="mt-10 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 select-none"
        >
          <p className="text-[10.5px] font-mono tracking-[0.2em] uppercase text-zinc-400">
            Mostrando {startIdx + 1}–{Math.min(startIdx + ITEMS_PER_PAGE, items.length)} de{' '}
            {items.length} prendas
          </p>

          <div className="glass-dark rounded-full p-1.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleChangePage(currentPage - 1)}
              disabled={currentPage <= 1}
              aria-label="Página anterior"
              className="w-9 h-9 rounded-full flex items-center justify-center text-sm text-white/80 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
            >
              ‹
            </button>

            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleChangePage(num)}
                aria-label={`Página ${num}`}
                aria-current={num === currentPage ? 'page' : undefined}
                className={`w-9 h-9 rounded-full text-xs font-mono transition-all cursor-pointer ${
                  num === currentPage
                    ? 'bg-[#D8C7B4] text-[#1A1714] font-semibold shadow-[0_0_20px_rgba(216,199,180,0.35)] scale-105'
                    : 'text-zinc-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              onClick={() => handleChangePage(currentPage + 1)}
              disabled={currentPage >= totalPages}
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
