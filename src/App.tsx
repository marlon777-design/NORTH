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
import CatalogCloudTransition from './components/ui/CatalogCloudTransition'
import JuegoView from './components/juego/JuegoView'

const CART_STORAGE_KEY = 'north-cart-v2'
const VIEW_STORAGE_KEY = 'north-active-view'

type AppViewMode = 'inicio' | 'catalogo' | 'juego'

function resolveInitialViewMode(): AppViewMode {
  if (typeof window === 'undefined') return 'inicio'
  const hash = window.location.hash.replace('#', '').toLowerCase()
  if (hash === 'catalogo' || hash === 'juego' || hash === 'inicio') {
    return hash
  }
  try {
    const saved = sessionStorage.getItem(VIEW_STORAGE_KEY)
    if (saved === 'catalogo' || saved === 'juego' || saved === 'inicio') {
      return saved
    }
  } catch {
    // Ignore storage read errors
  }
  return 'inicio'
}

export default function App() {
  const [viewMode, setViewMode] = useState<AppViewMode>(resolveInitialViewMode)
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
  const [portalTick, setPortalTick] = useState(0)
  const [overscrollTick, setOverscrollTick] = useState(0)
  const [bootHaze, setBootHaze] = useState<'wait' | 'fade' | 'done'>(() =>
    resolveInitialViewMode() === 'inicio' ? 'wait' : 'done',
  )
  const [cloudTransition, setCloudTransition] = useState<'catalogo' | 'inicio' | null>(null)
  const overscrollLockRef = useRef(false)
  const overscrollTimerRef = useRef<number | null>(null)
  const bootSafetyRef = useRef<number | null>(null)
  const inicioNeedBottomRef = useRef(resolveInitialViewMode() === 'inicio')

  useEffect(() => {
    try {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual'
      }
    } catch {
      // Ignore unsupported scrollRestoration
    }
  }, [])

  useEffect(() => {
    if (bootHaze !== 'wait') return
    bootSafetyRef.current = window.setTimeout(() => {
      setBootHaze('fade')
      overscrollTimerRef.current = window.setTimeout(() => setBootHaze('done'), 720)
    }, 1550)
    return () => {
      if (bootSafetyRef.current) window.clearTimeout(bootSafetyRef.current)
    }
  }, [bootHaze])

  const handleHeroLogoReady = useCallback(() => {
    if (bootHaze !== 'wait') return
    if (bootSafetyRef.current) window.clearTimeout(bootSafetyRef.current)
    // Hold dark shadow framing ~1.15s so fast->slow 3D NORTH spin is clearly visible against dark shadow
    bootSafetyRef.current = window.setTimeout(() => {
      setBootHaze('fade')
      overscrollTimerRef.current = window.setTimeout(() => setBootHaze('done'), 720)
    }, 1150)
  }, [bootHaze])

  useEffect(() => {
    return () => {
      if (overscrollTimerRef.current) window.clearTimeout(overscrollTimerRef.current)
      if (bootSafetyRef.current) window.clearTimeout(bootSafetyRef.current)
    }
  }, [])

  // Keep active section synchronized with URL hash & sessionStorage so reloads stay on the current view
  useEffect(() => {
    try {
      sessionStorage.setItem(VIEW_STORAGE_KEY, viewMode)
    } catch {
      // Ignore storage errors
    }
    const targetHash = `#${viewMode}`
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash)
    }
  }, [viewMode])

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '').toLowerCase()
      if (hash === 'inicio' || hash === 'catalogo' || hash === 'juego') {
        setViewMode(hash)
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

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

  // Drive inverted Z-axis Showroom scroll deterministically:
  // scrollY = maxScroll -> p = 0 (entrance); scroll UP -> move forward (p -> 1); scroll DOWN -> move backward (p -> 0)
  useEffect(() => {
    if (viewMode !== 'inicio') return

    let rafId = 0

    if (inicioNeedBottomRef.current) {
      inicioNeedBottomRef.current = false
      const snapToEntrance = () => {
        const maxScrollInit = Math.max(
          document.documentElement.scrollHeight - window.innerHeight,
          1,
        )
        window.scrollTo({ top: maxScrollInit, behavior: 'auto' })
      }
      snapToEntrance()
      window.requestAnimationFrame(() => {
        snapToEntrance()
        update()
      })
    }

    const update = () => {
      if (modalProduct) return
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      )
      const y = Math.min(Math.max(window.scrollY, 0), maxScroll)
      const p = Math.min(Math.max(1 - y / maxScroll, 0), 1)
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
      const nextP = Math.min(Math.max(1 - window.scrollY / maxScroll, 0), 1)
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

    let wheelAccum = 0
    let touchStartY: number | null = null

    const triggerOverscrollToInicio = () => {
      if (overscrollLockRef.current || modalProduct || bootHaze === 'wait' || cloudTransition) return
      overscrollLockRef.current = true
      setOverscrollTick((t) => t + 1)
      if (overscrollTimerRef.current) window.clearTimeout(overscrollTimerRef.current)
      overscrollTimerRef.current = window.setTimeout(() => {
        setCloudTransition('inicio')
      }, 190)
    }

    const atEndOfHall = () => window.scrollY <= 8 && showroomProgressRef.current >= 0.95

    const onWheel = (e: WheelEvent) => {
      // Forward travel corresponds to scrolling UP (deltaY < 0)
      if (e.deltaY >= 0) {
        wheelAccum = 0
        return
      }
      if (!atEndOfHall()) {
        wheelAccum = 0
        return
      }
      wheelAccum += Math.abs(e.deltaY)
      if (wheelAccum >= 32) {
        wheelAccum = 0
        triggerOverscrollToInicio()
      }
    }

    const onTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0]?.clientY ?? null
    }

    const onTouchMove = (e: TouchEvent) => {
      if (touchStartY === null || !atEndOfHall()) return
      const curY = e.touches[0]?.clientY ?? touchStartY
      if (curY - touchStartY > 28) {
        touchStartY = null
        triggerOverscrollToInicio()
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'ArrowUp' || e.key === 'PageUp') && atEndOfHall()) {
        triggerOverscrollToInicio()
      }
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', update, { passive: true })
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('keydown', onKeyDown)
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', update)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [viewMode, modalProduct, bootHaze, cloudTransition])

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
    inicioNeedBottomRef.current = false
    setModalProduct(null)
    setViewMode(mode)
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: scrollY, behavior: 'auto' })
      })
    })
  }, [])

  const handleGoInicio = useCallback(() => {
    if (overscrollTimerRef.current) window.clearTimeout(overscrollTimerRef.current)
    overscrollLockRef.current = false
    setCloudTransition(null)
    setModalProduct(null)
    setPinnedProduct(null)
    setHoveredProduct(null)
    document.body.style.cursor = 'auto'
    if (viewMode === 'inicio') {
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      )
      window.scrollTo({ top: maxScroll, behavior: 'smooth' })
      return
    }
    showroomProgressRef.current = 0
    setPastEntranceDoor(false)
    setInTrioZone(false)
    setPortalTick((t) => t + 1)
    inicioNeedBottomRef.current = true
    setViewMode('inicio')
  }, [viewMode])

  const handleResetInicioInstant = useCallback(() => {
    const maxScroll = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1,
    )
    showroomProgressRef.current = 0
    setPinnedProduct(null)
    setHoveredProduct(null)
    setPastEntranceDoor(false)
    setInTrioZone(false)
    setPortalTick((t) => t + 1)
    window.scrollTo({ top: maxScroll, behavior: 'auto' })
  }, [])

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
    if (overscrollTimerRef.current) window.clearTimeout(overscrollTimerRef.current)
    overscrollLockRef.current = false
    setCloudTransition(null)
    setModalProduct(null)
    setPinnedProduct(null)
    setHoveredProduct(null)
    document.body.style.cursor = 'auto'
    setViewMode('juego')
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  const handleStartCatalogCloud = useCallback(() => {
    overscrollLockRef.current = true
    setModalProduct(null)
    setPinnedProduct(null)
    setHoveredProduct(null)
    document.body.style.cursor = 'auto'
    setCloudTransition('catalogo')
  }, [])

  const handleCloudDone = useCallback(() => {
    overscrollLockRef.current = false
    setCloudTransition(null)
  }, [])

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
        viewMode={viewMode}
        cartCount={cartCount}
        onGoInicio={handleGoInicio}
        onGoCatalogo={handleGoCatalogo}
        onGoJuego={handleEnterJuego}
        onOpenCart={() => setCartOpen(true)}
      />

      {viewMode === 'inicio' ? (
        <>
          {/* 3D Z-Axis Showroom: Entry Doors -> Side Garments -> 3-Piece Trio -> Dual Exit Doors */}
          <ShowroomZScene
            progressRef={showroomProgressRef}
            portalTick={portalTick}
            overscrollTick={overscrollTick}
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
            onEnterCatalogo={handleStartCatalogCloud}
            onLogoReady={handleHeroLogoReady}
          />

          {/* Initial dark vault prompt (hidden cleanly inside outer wrapper while boot haze is active) */}
          <div
            className={`pointer-events-none fixed inset-x-0 bottom-12 sm:bottom-16 z-20 transition-opacity duration-700 ease-out ${
              bootHaze === 'wait' ? 'opacity-0 invisible' : 'opacity-100'
            }`}
          >
            <div
              ref={introTextRef}
              className="flex flex-col items-center text-center px-5 select-none"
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
                  window.scrollTo({ top: maxScroll * 0.75, behavior: 'smooth' })
                }}
                className="pointer-events-auto mt-5 glass-dark rounded-full px-5 py-2 text-[10px] tracking-[0.2em] uppercase text-white/90 hover:border-white/40 transition-all cursor-pointer"
              >
                Entrar al estudio ↑
              </button>
            </div>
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
        <JuegoView
          onGoInicio={handleGoInicio}
          onGoCatalogo={handleGoCatalogo}
        />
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

      {/* Dark Smoky Obsidian Boot Vignette framing Hero NORTH spin before doors & text emerge */}
      {bootHaze !== 'done' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-30 transition-opacity duration-700 ease-out ${
            bootHaze === 'wait' ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(circle 28% at 50% 48%, rgba(8,8,10,0.08) 0%, rgba(8,8,10,0.88) 44%, rgba(6,6,8,0.99) 76%)',
          }}
        />
      )}

      {/* Fast Dark Obsidian Cloud + 3D NORTH Decelerating Spin (end-door / overscroll transitions) */}
      <CatalogCloudTransition
        active={Boolean(cloudTransition)}
        isMobile={isMobile}
        onSwitchView={
          cloudTransition === 'inicio' ? handleResetInicioInstant : handleGoCatalogo
        }
        onDone={handleCloudDone}
      />
    </div>
  )
}
