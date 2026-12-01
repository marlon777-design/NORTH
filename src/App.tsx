import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  type CartEntry,
  type GarmentProduct,
  type GarmentSize,
} from './data/northCatalog'
import CornerNorthLogo from './components/world/CornerNorthLogo'
import DoorsEntranceScene from './components/world/DoorsEntranceScene'
import CatalogGridSection from './components/catalog/CatalogGridSection'
import GarmentViewerModal from './components/catalog/GarmentViewerModal'
import Navbar from './components/ui/Navbar'
import CartDrawer from './components/ui/CartDrawer'

const CART_STORAGE_KEY = 'north-cart-v1'

export default function App() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 860 : false,
  )
  const [activeSection, setActiveSection] = useState<'nosotros' | 'catalogo'>('nosotros')
  const [selectedProduct, setSelectedProduct] = useState<GarmentProduct | null>(null)
  const [cartOpen, setCartOpen] = useState(false)

  // Normalized scroll progress across the 3D Doors Entrance -> Storefront section
  const entranceProgressRef = useRef(0)
  const entranceSectionRef = useRef<HTMLDivElement | null>(null)
  const introTextRef = useRef<HTMLDivElement | null>(null)
  const galleryTextRef = useRef<HTMLDivElement | null>(null)

  const [cart, setCart] = useState<CartEntry[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY)
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart))
    } catch {
      // Ignore storage quota errors
    }
  }, [cart])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 859px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // Drive entrance choreography & hero text opacity via refs (zero React re-renders per scroll frame)
  useEffect(() => {
    let rafId = 0

    const update = () => {
      const heroEl = entranceSectionRef.current
      if (!heroEl) return
      const scrollable = Math.max(heroEl.offsetHeight - window.innerHeight, 1)
      const p = Math.min(Math.max(window.scrollY / scrollable, 0), 1)
      entranceProgressRef.current = p

      // Intro copy visible at 0%, fades away smoothly as doors open
      if (introTextRef.current) {
        const op = Math.max(0, 1 - p / 0.16)
        introTextRef.current.style.opacity = op.toFixed(3)
        introTextRef.current.style.visibility = op < 0.02 ? 'hidden' : 'visible'
      }

      // Storefront copy fades in once inside the bright gallery after crossing the doors
      if (galleryTextRef.current) {
        const fadeIn = Math.min(Math.max((p - 0.48) / 0.18, 0), 1)
        const fadeOut = Math.min(Math.max((1 - p) / 0.14, 0), 1)
        const op = fadeIn * fadeOut
        galleryTextRef.current.style.opacity = op.toFixed(3)
        galleryTextRef.current.style.visibility = op < 0.02 ? 'hidden' : 'visible'
      }

      const catalogEl = document.getElementById('catalogo')
      if (catalogEl) {
        const rect = catalogEl.getBoundingClientRect()
        setActiveSection(rect.top <= window.innerHeight * 0.45 ? 'catalogo' : 'nosotros')
      }
    }

    const onScroll = () => {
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
  }, [])

  const scrollToNosotros = useCallback(() => {
    setSelectedProduct(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const scrollToCatalogo = useCallback(() => {
    setSelectedProduct(null)
    const el = document.getElementById('catalogo')
    if (el) el.scrollIntoView({ behavior: 'smooth' })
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

  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.quantity, 0), [cart])

  return (
    <div className="relative bg-obsidian text-white">
      {/* Permanently spinning 3D NORTH logo fixed in top-left corner */}
      <CornerNorthLogo onClick={scrollToNosotros} />

      {/* Glassmorphic top navigation */}
      <Navbar
        activeSection={activeSection}
        cartCount={cartCount}
        onGoNosotros={scrollToNosotros}
        onGoCatalogo={scrollToCatalogo}
        onOpenCart={() => setCartOpen(true)}
      />

      {/* Section 1: 3D Doors Opening Choreography + Dark-to-Light Storefront */}
      <section
        id="nosotros"
        ref={entranceSectionRef}
        className="relative h-[280vh] w-full"
      >
        <div className="sticky top-0 h-screen w-full overflow-hidden">
          <DoorsEntranceScene progressRef={entranceProgressRef} isMobile={isMobile} />

          {/* Initial dark vault editorial prompt */}
          <div
            ref={introTextRef}
            className="pointer-events-none absolute inset-x-0 bottom-12 sm:bottom-16 z-10 flex flex-col items-center text-center px-5 select-none"
          >
            <p className="text-[10px] font-mono tracking-[0.32em] uppercase text-zinc-400">
              ESTUDIO TEXTIL · ARCHIVO 01
            </p>
            <p className="mt-2 font-display text-2xl sm:text-3xl text-white/90 tracking-wide">
              Desliza para abrir las puertas
            </p>
            <button
              onClick={() => {
                const heroEl = entranceSectionRef.current
                if (!heroEl) return
                window.scrollTo({
                  top: (heroEl.offsetHeight - window.innerHeight) * 0.62,
                  behavior: 'smooth',
                })
              }}
              className="pointer-events-auto mt-5 glass-dark rounded-full px-5 py-2 text-[10px] tracking-[0.2em] uppercase text-white/90 hover:border-white/40 transition-all cursor-pointer"
            >
              Entrar al estudio ↓
            </button>
          </div>

          {/* Luminous storefront copy revealed behind the open doors */}
          <div
            ref={galleryTextRef}
            style={{ opacity: 0 }}
            className="pointer-events-none absolute inset-x-0 bottom-10 sm:bottom-14 z-10 flex flex-col items-center text-center px-5 select-none"
          >
            <div className="glass-light rounded-full px-5 py-2 text-obsidian">
              <span className="text-[10px] font-mono tracking-[0.24em] uppercase">
                NORTH · COLECCIÓN DISPONIBLE ABAJO ↓
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Compact Black-Ground + White-Box 4-Column Catalog Grid */}
      <CatalogGridSection onSelectProduct={setSelectedProduct} />

      {/* Footer */}
      <footer className="bg-[#08080A] border-t border-white/[0.06] py-8 px-6 text-center select-none">
        <p className="text-[10px] font-mono tracking-[0.28em] uppercase text-zinc-500">
          NORTH · ESTUDIO 3D — © 2026
        </p>
      </footer>

      {/* 360° Full-Body Garment Inspector Modal */}
      <GarmentViewerModal
        product={selectedProduct}
        isMobile={isMobile}
        onClose={() => setSelectedProduct(null)}
        onSelectProduct={setSelectedProduct}
        onAddToCart={handleAddToCart}
      />

      {/* Luxury Dark-Smoked Glass Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemove}
        onClear={handleClear}
        onGoCatalogo={scrollToCatalogo}
      />
    </div>
  )
}
