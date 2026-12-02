import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  GARMENTS,
  formatCOP,
  type CartEntry,
  type GarmentProduct,
  type GarmentSize,
} from './data/northCatalog'
import ShowroomZScene, { DOOR_PASS_THRESHOLD } from './components/world/DoorsEntranceScene'
import CatalogEditorialView from './components/catalog/CatalogEditorialView'
import GarmentViewerModal from './components/catalog/GarmentViewerModal'
import Navbar from './components/ui/Navbar'
import CartDrawer from './components/ui/CartDrawer'

const CART_STORAGE_KEY = 'north-cart-v2'

export default function App() {
  const [viewMode, setViewMode] = useState<'inicio' | 'catalogo' | 'juego'>('inicio')
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 860 : false,
  )

  // Showroom interactive states
  const [hoveredProduct, setHoveredProduct] = useState<GarmentProduct | null>(null)
  const [pinnedProduct, setPinnedProduct] = useState<GarmentProduct | null>(null)
  const [trioCenterIndex, setTrioCenterIndex] = useState(0)
  const [inTrioZone, setInTrioZone] = useState(false)
  const [pastEntranceDoor, setPastEntranceDoor] = useState(false)

  // Modal + Scroll-restore ref (fixes the "X" button bug completely)
  const [modalProduct, setModalProduct] = useState<GarmentProduct | null>(null)
  const savedScrollRef = useRef<{ mode: 'inicio' | 'catalogo'; scrollY: number }>({
    mode: 'inicio',
    scrollY: 0,
  })
  const [portalVeil, setPortalVeil] = useState<{
    active: boolean
    phase: 'in' | 'out'
    subtitle: string
  } | null>(null)
  const [portalTick, setPortalTick] = useState(0)
  const portalTimersRef = useRef<number[]>([])

  const clearPortalTimers = useCallback(() => {
    portalTimersRef.current.forEach((id) => window.clearTimeout(id))
    portalTimersRef.current = []
  }, [])

  useEffect(() => clearPortalTimers, [clearPortalTimers])

  // Cart state
  const [cartOpen, setCartOpen] = useState(false)
  const [cart, setCart] = useState<CartEntry[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY)
      if (!raw) return []
      const parsed: CartEntry[] = JSON.parse(raw)
      return parsed.map((entry) => {
        const live = GARMENTS.find((g) => g.id === entry.productId)
        return live
          ? {
              ...entry,
              name: live.name,
              shortColor: live.shortColor,
              price: live.price,
              thumb: live.thumb,
            }
          : entry
      })
    } catch {
      return []
    }
  })
  const [quickAdded, setQuickAdded] = useState(false)

  // Showroom scroll progress ref (zero re-render per scroll frame)
  const showroomProgressRef = useRef(0)
  const introTextRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    } catch {
      // Ignore storage errors
    }
  }, [cart])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 859px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // Lock background scroll cleanly while 360° modal is open
  useEffect(() => {
    if (modalProduct) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [modalProduct])

  // Drive Z-axis Showroom scroll deterministically in [0, 1] (no end bounce or return jump)
  useEffect(() => {
    if (viewMode !== 'inicio') return

    let rafId = 0

    const update = () => {
      if (modalProduct) return
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      )
      const y = Math.min(Math.max(window.scrollY, 0), maxScroll)
      const p = Math.min(Math.max(y / maxScroll, 0), 1)
      showroomProgressRef.current = p

      if (introTextRef.current) {
        const op = Math.max(0, 1 - p / 0.12)
        introTextRef.current.style.opacity = op.toFixed(3)
        introTextRef.current.style.visibility = op < 0.02 ? 'hidden' : 'visible'
      }

      // Show trio carousel arrows inside the 3-garment centerpiece zone before approaching the final two doors
      setInTrioZone(p >= 0.72 && p < 0.92)

      // Clear any hovered/pinned showroom state and reset cursor while outside the entrance doors
      const unlocked = p >= DOOR_PASS_THRESHOLD
      setPastEntranceDoor(unlocked)
      if (!unlocked) {
        setHoveredProduct(null)
        setPinnedProduct(null)
        document.body.style.cursor = 'auto'
      }
    }

    const onScroll = () => {
      // Update progress ref immediately so fast reverse scroll never misses 0
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      )
      const nextP = Math.min(Math.max(window.scrollY / maxScroll, 0), 1)
      showroomProgressRef.current = nextP
      if (nextP < DOOR_PASS_THRESHOLD && document.body.style.cursor !== 'auto') {
        document.body.style.cursor = 'auto'
      }

      if (rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        update()
      })
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', update, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', update)
    }
  }, [viewMode, modalProduct])

  // Open 360° modal while saving exact scroll & view position
  const handleInspectProduct = useCallback(
    (product: GarmentProduct) => {
      savedScrollRef.current = {
        mode: viewMode === 'catalogo' ? 'catalogo' : 'inicio',
        scrollY: window.scrollY,
      }
      setModalProduct(product)
    },
    [viewMode],
  )

  // Close 360° modal ("X" button) and restore exact previous view & scrollY
  const handleCloseModal = useCallback(() => {
    const { mode, scrollY } = savedScrollRef.current
    setModalProduct(null)
    setViewMode(mode)
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: scrollY, behavior: 'auto' })
      })
    })
  }, [])

  const runPortalTransition = useCallback(
    (subtitle: string, onSwitch: () => void, holdMs = 340) => {
      clearPortalTimers()
      setPortalVeil({ active: true, phase: 'in', subtitle })
      const t1 = window.setTimeout(() => {
        onSwitch()
        setPortalTick((t) => t + 1)
        setPortalVeil({ active: true, phase: 'out', subtitle })
        const t2 = window.setTimeout(() => {
          setPortalVeil(null)
        }, 420)
        portalTimersRef.current.push(t2)
      }, holdMs)
      portalTimersRef.current.push(t1)
    },
    [clearPortalTimers],
  )

  const handleGoInicio = useCallback(() => {
    setModalProduct(null)
    setPinnedProduct(null)
    setHoveredProduct(null)
    document.body.style.cursor = 'auto'
    if (viewMode === 'inicio' && showroomProgressRef.current > 0.14) {
      runPortalTransition('VOLVIENDO AL INICIO', () => {
        showroomProgressRef.current = 0
        setPastEntranceDoor(false)
        setInTrioZone(false)
        window.scrollTo({ top: 0, behavior: 'auto' })
      })
      return
    }
    showroomProgressRef.current = 0
    setPastEntranceDoor(false)
    setInTrioZone(false)
    setViewMode('inicio')
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'auto' })
    })
  }, [runPortalTransition, viewMode])

  const handleGoCatalogo = useCallback(() => {
    setModalProduct(null)
    setPinnedProduct(null)
    setHoveredProduct(null)
    document.body.style.cursor = 'auto'
    setViewMode('catalogo')
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'auto' })
    })
  }, [])

  const handleEnterJuego = useCallback(() => {
    setModalProduct(null)
    setPinnedProduct(null)
    setHoveredProduct(null)
    document.body.style.cursor = 'auto'
    runPortalTransition('ENTRANDO A JUGAR', () => {
      setViewMode('juego')
      window.scrollTo({ top: 0, behavior: 'auto' })
    })
  }, [runPortalTransition])

  const handleReturnToStart = useCallback(() => {
    setPinnedProduct(null)
    setHoveredProduct(null)
    document.body.style.cursor = 'auto'
    runPortalTransition('VOLVIENDO AL INICIO', () => {
      showroomProgressRef.current = 0
      setPastEntranceDoor(false)
      setInTrioZone(false)
      window.scrollTo({ top: 0, behavior: 'auto' })
    })
  }, [runPortalTransition])

  const handleAddToCart = useCallback((product: GarmentProduct, size: GarmentSize) => {
    const key = `${product.id}::${size}`
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key)
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i))
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          shortColor: product.shortColor,
          price: product.price,
          thumb: product.thumb,
          size,
          quantity: 1,
        },
      ]
    })
  }, [])

  const handleUpdateQty = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    )
  }, [])

  const handleRemove = useCallback((key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key))
  }, [])

  const handleClear = useCallback(() => {
    setCart([])
  }, [])

  const activeShowroomProduct = pinnedProduct ?? hoveredProduct
  const trioCenterProduct = GARMENTS[trioCenterIndex % GARMENTS.length]
  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.quantity, 0), [cart])

  return (
    <div className="relative bg-obsidian text-white">
      {/* Static plain NORTH logo + Frosted glass Navbar + Cart */}
      <Navbar
        viewMode={viewMode === 'catalogo' ? 'catalogo' : 'inicio'}
        cartCount={cartCount}
        onGoInicio={handleGoInicio}
        onGoCatalogo={handleGoCatalogo}
        onOpenCart={() => setCartOpen(true)}
      />

      {viewMode === 'inicio' ? (
        <>
          {/* 3D Z-Axis Showroom: Entry Doors -> Side Garments -> 3-Piece Trio -> Dual Exit Doors */}
          <ShowroomZScene
            progressRef={showroomProgressRef}
            portalTick={portalTick}
            activeProductId={pastEntranceDoor ? (activeShowroomProduct?.id ?? null) : null}
            trioCenterIndex={trioCenterIndex}
            isMobile={isMobile}
            canInteract={pastEntranceDoor}
            onHoverProduct={(p) => {
              if (showroomProgressRef.current < DOOR_PASS_THRESHOLD) return
              if (!pinnedProduct) setHoveredProduct(p)
            }}
            onSelectProduct={(p) => {
              if (showroomProgressRef.current < DOOR_PASS_THRESHOLD) return
              setPinnedProduct(p)
              setQuickAdded(false)
            }}
            onEnterJuego={handleEnterJuego}
            onReturnToStart={handleReturnToStart}
          />

          {/* Initial dark vault prompt (kept identical to original design) */}
          <div
            ref={introTextRef}
            className="pointer-events-none fixed inset-x-0 bottom-12 sm:bottom-16 z-20 flex flex-col items-center text-center px-5 select-none"
          >
            <p className="text-[10px] font-mono tracking-[0.32em] uppercase text-zinc-400">
              ESTUDIO TEXTIL · ARCHIVO 01
            </p>
            <p className="mt-2 font-display text-2xl sm:text-3xl text-white/90 tracking-wide">
              Desliza para abrir las puertas
            </p>
            <button
              onClick={() => {
                const maxScroll = Math.max(
                  document.documentElement.scrollHeight - window.innerHeight,
                  1,
                )
                runPortalTransition(
                  'ENTRANDO AL ESTUDIO',
                  () => {
                    showroomProgressRef.current = 0.25
                    setPastEntranceDoor(true)
                    window.scrollTo({ top: maxScroll * 0.25, behavior: 'auto' })
                  },
                  280,
                )
              }}
              className="pointer-events-auto mt-5 glass-dark rounded-full px-5 py-2 text-[10px] tracking-[0.2em] uppercase text-white/90 hover:border-white/40 transition-all cursor-pointer"
            >
              Entrar al estudio ↓
            </button>
          </div>

          {/* Highlighted garment info card on hover/click inside showroom (only past entrance door) */}
          {pastEntranceDoor && activeShowroomProduct && (
            <div className="pointer-events-none fixed bottom-20 sm:bottom-24 inset-x-0 z-30 flex justify-center px-4">
              <div className="pointer-events-auto glass-dark rounded-2xl p-4 sm:p-5 w-full max-w-md text-white select-none">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[9.5px] font-mono tracking-[0.22em] uppercase text-[#D8C7B4]">
                      {activeShowroomProduct.code} · {activeShowroomProduct.shortColor}
                    </p>
                    <h3 className="font-display text-2xl text-white mt-0.5">
                      {activeShowroomProduct.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono font-semibold text-[#D8C7B4]">
                      {formatCOP(activeShowroomProduct.price)}
                    </span>
                    {pinnedProduct && (
                      <button
                        onClick={() => {
                          setPinnedProduct(null)
                          setHoveredProduct(null)
                        }}
                        aria-label="Quitar selección"
                        className="glass-dark w-7 h-7 rounded-full flex items-center justify-center text-xs text-white/80 hover:text-white cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs text-zinc-300 leading-relaxed mt-2">
                  {activeShowroomProduct.craftDetail}
                </p>

                <div className="mt-3.5 flex items-center gap-2">
                  <button
                    onClick={() => handleInspectProduct(activeShowroomProduct)}
                    className="glass-dark px-4 py-2 rounded-full text-[10px] tracking-[0.16em] uppercase text-white hover:bg-white/20 transition-all cursor-pointer"
                  >
                    Ver 360°
                  </button>
                  <button
                    onClick={() => {
                      handleAddToCart(activeShowroomProduct, 'M')
                      setQuickAdded(true)
                      setTimeout(() => setQuickAdded(false), 1400)
                    }}
                    className="px-4 py-2 rounded-full bg-[#D8C7B4] text-[#1A1714] text-[10px] font-semibold tracking-[0.16em] uppercase hover:bg-[#C5AF97] transition-colors cursor-pointer"
                  >
                    {quickAdded ? '✓ Añadido (M)' : 'Añadir al carrito'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Final 3-garment Trio arrows (cycle through all 16 garments) */}
          {inTrioZone && (
            <div className="pointer-events-none fixed bottom-5 sm:bottom-8 inset-x-0 z-30 flex justify-center px-4">
              <div className="pointer-events-auto glass-dark rounded-full px-3 py-1.5 flex items-center gap-3 select-none">
                <button
                  onClick={() =>
                    setTrioCenterIndex((i) => (i - 1 + GARMENTS.length) % GARMENTS.length)
                  }
                  aria-label="Prenda anterior en trío"
                  className="glass-dark w-8 h-8 rounded-full flex items-center justify-center text-xs text-white hover:bg-white/20 cursor-pointer"
                >
                  ←
                </button>
                <button
                  onClick={() => handleInspectProduct(trioCenterProduct)}
                  className="px-2 text-center cursor-pointer"
                >
                  <span className="block text-[9px] font-mono tracking-[0.2em] uppercase text-[#D8C7B4]">
                    {trioCenterProduct.code} · {formatCOP(trioCenterProduct.price)}
                  </span>
                  <span className="block text-[11px] font-medium tracking-wider text-white">
                    {trioCenterProduct.name}
                  </span>
                </button>
                <button
                  onClick={() =>
                    setTrioCenterIndex((i) => (i + 1) % GARMENTS.length)
                  }
                  aria-label="Siguiente prenda en trío"
                  className="glass-dark w-8 h-8 rounded-full flex items-center justify-center text-xs text-white hover:bg-white/20 cursor-pointer"
                >
                  →
                </button>
              </div>
            </div>
          )}

          {/* Scroll track ONLY for the Z-axis Showroom (stops stably at end without bouncing back) */}
          <main className="relative z-0 pointer-events-none select-none" aria-hidden="true">
            <div className="h-[520vh]" />
          </main>
        </>
      ) : viewMode === 'catalogo' ? (
        <CatalogEditorialView
          onInspectProduct={handleInspectProduct}
          onAddToCart={handleAddToCart}
        />
      ) : (
        <main className="min-h-screen bg-[#08080A] text-white flex flex-col items-center justify-center px-6 text-center select-none">
          <div className="glass-dark max-w-md w-full rounded-3xl p-8 border border-white/15">
            <p className="text-[10px] font-mono tracking-[0.28em] uppercase text-[#D8C7B4]">
              PUERTA JUGAR · ACCESO ACTIVO
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl tracking-wide text-white">
              Atraco Nocturno en NORTH
            </h1>
            <p className="mt-3 text-sm text-zinc-300 leading-relaxed">
              Has cruzado la puerta JUGAR. La arena jugable 3D completa se habilitará en la Fase 7.
            </p>
            <button
              onClick={handleGoInicio}
              className="mt-6 px-6 py-2.5 rounded-full bg-[#D8C7B4] text-[#1A1714] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#C5AF97] transition-colors cursor-pointer"
            >
              Volver al inicio
            </button>
          </div>
        </main>
      )}

      {/* 360° Garment Inspector Modal (with exact scroll/view restore on X) */}
      <GarmentViewerModal
        product={modalProduct}
        isMobile={isMobile}
        onClose={handleCloseModal}
        onSelectProduct={setModalProduct}
        onAddToCart={handleAddToCart}
      />

      {/* Luxury Dark Smoked Glass Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemove}
        onClear={handleClear}
        onGoCatalogo={handleGoCatalogo}
      />

      {/* Doorway Obsidian Portal Transition Veil */}
      {portalVeil?.active && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-50 pointer-events-auto flex flex-col items-center justify-center bg-[#08080A] transition-opacity duration-300 ease-out ${
            portalVeil.phase === 'in' ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <span className="font-display text-3xl sm:text-4xl tracking-[0.42em] text-white/90">
            NORTH
          </span>
          <span className="mt-3 text-[10px] font-mono tracking-[0.3em] uppercase text-[#D8C7B4]">
            {portalVeil.subtitle}
          </span>
        </div>
      )}
    </div>
  )
}
