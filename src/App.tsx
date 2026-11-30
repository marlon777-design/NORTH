import { useRef, useEffect, useState, useCallback } from 'react'
import GarmentViewer from './components/GarmentViewer'

// ═══════════════════════════════════════════════════════════════
//  Types
// ═══════════════════════════════════════════════════════════════

interface Garment {
  id: string
  name: string
  subtitle: string
  model: string
  story: string
  material: string
  details: string[]
  sizes: string[]
  accent: string
}

interface CartItem {
  id: string
  name: string
  subtitle: string
  accent: string
  quantity: number
}

// ═══════════════════════════════════════════════════════════════
//  Paleta NORTE — los 6 colores con su rol
// ═══════════════════════════════════════════════════════════════

const palette = [
  { name: 'Tinta', hex: '#121517', light: true, role: 'El fondo. Lo que sostiene todo.' },
  { name: 'Lienzo', hex: '#EDE7DA', light: false, role: 'La base cálida. Lo que se lee.' },
  { name: 'Verde Botella', hex: '#35584F', light: true, role: 'La firma. Lo que identifica.' },
  { name: 'Latón', hex: '#C2A36B', light: false, role: 'El metal. Lo que destaca.' },
  { name: 'Tiza', hex: '#F7F5EF', light: false, role: 'El contraste limpio.' },
  { name: 'Sombra', hex: '#2B3433', light: true, role: 'La profundidad.' },
]

// ═══════════════════════════════════════════════════════════════
//  Catálogo — datos reales de cada prenda
// ═══════════════════════════════════════════════════════════════

const garments: Garment[] = [
  {
    id: 'camisa-01',
    name: 'Camisa',
    subtitle: 'Cruda',
    model: '/models/camisa-01.glb',
    story:
      'El algodón crudo conserva su tono original. La cinta interior en verde botella es el primer detalle que descubres al ponértela — visible desde arriba, oculta al resto.',
    material: 'Algodón pima de fibra larga · Sin blanquear',
    details: [
      'Cinta interior cuello — verde botella',
      'Wordmark conformado al pecho — 5.8 cm',
      'Separación raycast de 1.6 mm sobre la superficie',
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    accent: '#35584F',
  },
  {
    id: 'camisa-02',
    name: 'Camisa',
    subtitle: 'Verde Botella',
    model: '/models/camisa-02.glb',
    story:
      'Verde botella de la etiqueta al cuello. Dos wordmarks en tiza — pecho y espalda — firman la pieza en ambos frentes. La cinta interior invierte el contraste: tiza sobre verde.',
    material: 'Algodón pima · Teñido reactivo en frío',
    details: [
      'Cinta interior cuello — tiza',
      'Wordmark pecho — tiza, 5.2 cm',
      'Wordmark espalda — tiza, 18.5 cm',
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    accent: '#F7F5EF',
  },
  {
    id: 'polo-01',
    name: 'Polo',
    subtitle: 'Grafito',
    model: '/models/polo-01.glb',
    story:
      'Cuatro botones de latón macizo con el chevron de NORTE embutido en verde. El pecho lleva la marca en su propio metal. El rib del cuello y las mangas contrasta en tiza.',
    material: 'Algodón piqué 220 g · Tacto compacto',
    details: [
      'Rib cuello y mangas — tiza',
      'Wordmark pecho — latón, 5.6 cm',
      '4 botones latón · Chevron verde embutido',
      'Botones: malla 3D real con borde biselado',
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    accent: '#C2A36B',
  },
  {
    id: 'polo-02',
    name: 'Polo',
    subtitle: 'Arcilla',
    model: '/models/polo-02.glb',
    story:
      'Tono tierra con botones de cuerno oscuro. El chevron se marca en tiza sobre la superficie natural del hueso. Pecho y espalda llevan wordmark en tiza, el rib baja a sombra.',
    material: 'Algodón piqué 220 g · Teñido en pieza',
    details: [
      'Rib cuello y mangas — sombra',
      'Wordmark pecho — tiza, 5.0 cm',
      'Wordmark espalda — tiza, 17.0 cm',
      '4 botones cuerno oscuro · Chevron tiza',
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    accent: '#F7F5EF',
  },
]

// ═══════════════════════════════════════════════════════════════
//  Hook — Intersection Observer reveal
// ═══════════════════════════════════════════════════════════════

function useReveal(threshold = 0.2) {
  const ref = useRef<HTMLElement | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true)
      },
      { threshold },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [threshold])

  return { ref, visible }
}

// ═══════════════════════════════════════════════════════════════
//  Cart Drawer
// ═══════════════════════════════════════════════════════════════

function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemove,
}: {
  open: boolean
  onClose: () => void
  items: CartItem[]
  onUpdateQty: (id: string, delta: number) => void
  onRemove: (id: string) => void
}) {
  const total = items.reduce((s, i) => s + i.quantity, 0)

  return (
    <>
      <div
        className={`fixed inset-0 bg-tinta/70 backdrop-blur-sm z-[55] transition-opacity duration-500
          ${open ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={onClose}
      />
      <div
        className={`fixed inset-y-0 right-0 w-[400px] max-w-[92vw] bg-sombra/95 backdrop-blur-xl
          z-[60] transform transition-transform duration-500 ease-out flex flex-col
          border-l border-lienzo/[0.06]
          ${open ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div className="flex items-center justify-between p-7 border-b border-lienzo/[0.06]">
          <div>
            <h3 className="font-display text-xl text-tiza tracking-[0.08em]">
              Tu Selección
            </h3>
            <p className="text-[10px] text-lienzo/25 mt-1 tracking-wider uppercase">
              {total === 0
                ? 'Vacía'
                : `${total} ${total === 1 ? 'prenda' : 'prendas'}`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center text-lienzo/30
              hover:text-tiza transition-colors cursor-pointer"
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 2L14 14M14 2L2 14" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-7 space-y-6">
          {items.length === 0 && (
            <div className="text-center mt-20">
              <p className="text-sm text-lienzo/20 font-display italic tracking-wide">
                Agrega prendas desde el catálogo
              </p>
              <a
                href="#catalogo"
                onClick={onClose}
                className="inline-block mt-4 text-[10px] text-verde/60 tracking-[0.2em] uppercase
                  hover:text-verde transition-colors"
              >
                Ir al catálogo →
              </a>
            </div>
          )}
          {items.map((item) => (
            <div key={item.id} className="flex items-start gap-4 group">
              <div
                className="w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0 ring-1 ring-white/10"
                style={{ backgroundColor: item.accent }}
              />
              <div className="flex-1 min-w-0">
                <p className="text-[13px] text-tiza">
                  {item.name}{' '}
                  <span className="font-display italic text-lienzo/45">
                    {item.subtitle}
                  </span>
                </p>
                <div className="flex items-center gap-3 mt-2.5">
                  <button
                    onClick={() => onUpdateQty(item.id, -1)}
                    className="w-6 h-6 border border-lienzo/10 text-lienzo/35
                      hover:border-verde hover:text-verde flex items-center justify-center
                      text-xs transition-colors cursor-pointer"
                  >
                    −
                  </button>
                  <span className="text-xs text-lienzo/50 w-4 text-center tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => onUpdateQty(item.id, 1)}
                    className="w-6 h-6 border border-lienzo/10 text-lienzo/35
                      hover:border-verde hover:text-verde flex items-center justify-center
                      text-xs transition-colors cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <button
                onClick={() => onRemove(item.id)}
                className="text-lienzo/15 hover:text-red-400/70 transition-all
                  opacity-0 group-hover:opacity-100 mt-1 cursor-pointer"
              >
                <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M2 2L14 14M14 2L2 14" />
                </svg>
              </button>
            </div>
          ))}
        </div>

        {items.length > 0 && (
          <div className="p-7 border-t border-lienzo/[0.06]">
            <button
              className="w-full py-3.5 bg-verde text-tiza text-[11px] tracking-[0.18em] uppercase
                hover:bg-verde/80 transition-colors duration-300 cursor-pointer"
            >
              Solicitar cotización
            </button>
          </div>
        )}
      </div>
    </>
  )
}

// ═══════════════════════════════════════════════════════════════
//  Navbar — NORTE + Nosotros + Catálogo + Carrito
// ═══════════════════════════════════════════════════════════════

function Navbar({
  cartCount,
  onCartClick,
}: {
  cartCount: number
  onCartClick: () => void
}) {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <nav
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-700
        ${scrolled ? 'bg-tinta/80 backdrop-blur-lg border-b border-lienzo/[0.04]' : ''}`}
    >
      <div className="flex items-center justify-between px-6 md:px-14 py-4">
        <a
          href="#"
          className="font-display text-base tracking-[0.2em] text-tiza/80
            hover:text-laton transition-colors duration-300"
        >
          NORTE
        </a>

        <div className="flex items-center gap-1">
          <a
            href="#nosotros"
            className="px-5 py-1.5 text-[10px] tracking-[0.18em] uppercase text-lienzo/35
              hover:text-tiza border border-transparent hover:border-lienzo/10
              transition-all duration-300"
          >
            Nosotros
          </a>
          <a
            href="#catalogo"
            className="px-5 py-1.5 text-[10px] tracking-[0.18em] uppercase text-lienzo/35
              hover:text-tiza border border-transparent hover:border-lienzo/10
              transition-all duration-300"
          >
            Catálogo
          </a>
        </div>

        <button
          onClick={onCartClick}
          className="relative p-2 text-lienzo/35 hover:text-tiza transition-colors duration-300 cursor-pointer"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <path d="M16 10a4 4 0 01-8 0" />
          </svg>
          {cartCount > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 w-[18px] h-[18px] bg-verde text-tiza
                text-[8px] flex items-center justify-center rounded-full font-medium"
            >
              {cartCount}
            </span>
          )}
        </button>
      </div>
    </nav>
  )
}

// ═══════════════════════════════════════════════════════════════
//  HERO
// ═══════════════════════════════════════════════════════════════

function HeroSection() {
  const { ref, visible } = useReveal(0.1)

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      className="section flex flex-col items-center justify-center"
    >
      <div className={`reveal ${visible ? 'visible' : ''} text-center select-none`}>
        <h1 className="font-display text-[clamp(4.5rem,16vw,13rem)] font-medium tracking-[0.1em] text-tiza leading-none">
          NORTE
        </h1>
        <div className="mt-6 h-px w-16 mx-auto bg-laton/40" />
        {/* Palette as subtitle — specific to NORTE */}
        <p className="mt-5 text-[10px] tracking-[0.2em] text-lienzo/30 font-light">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#121517] ring-1 ring-lienzo/15 mr-1 align-middle" />
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#EDE7DA] mr-1 align-middle" />
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#35584F] mr-1 align-middle" />
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#C2A36B] mr-1 align-middle" />
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#F7F5EF] mr-1 align-middle" />
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#2B3433] mr-3 align-middle" />
          Seis colores · Cuatro prendas
        </p>
      </div>

      <div className={`reveal delay-3 ${visible ? 'visible' : ''} absolute bottom-10`}>
        <div className="scroll-indicator flex flex-col items-center gap-2 text-lienzo/12">
          <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 7L10 13L16 7" />
          </svg>
        </div>
      </div>
    </section>
  )
}

// ═══════════════════════════════════════════════════════════════
//  NOSOTROS — Paleta NORTE
// ═══════════════════════════════════════════════════════════════

function PaletteSection() {
  const { ref, visible } = useReveal(0.15)

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      id="nosotros"
      className="section flex items-center justify-center px-8"
    >
      <div className="max-w-4xl w-full">
        <div className={`reveal ${visible ? 'visible' : ''} text-center mb-14`}>
          <p className="text-[10px] tracking-[0.4em] uppercase text-lienzo/20 mb-3">
            Identidad visual
          </p>
          <h2 className="font-display text-3xl md:text-4xl text-tiza tracking-wider">
            La paleta de NORTE
          </h2>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-5 md:gap-6">
          {palette.map((c, i) => (
            <div
              key={c.name}
              className={`reveal ${visible ? 'visible' : ''}`}
              style={{ transitionDelay: `${0.08 + i * 0.08}s` }}
            >
              <div
                className="aspect-[3/2] rounded-sm ring-1 ring-white/[0.06]"
                style={{ backgroundColor: c.hex }}
              />
              <div className="mt-3">
                <p className={`text-xs font-medium tracking-wider ${c.light ? 'text-tiza/70' : 'text-tiza/70'}`}>
                  {c.name}
                </p>
                <p className="text-[10px] text-lienzo/20 tracking-wide mt-0.5 font-mono">
                  {c.hex}
                </p>
                <p className="text-[11px] text-lienzo/30 mt-1.5 italic font-display tracking-wide">
                  {c.role}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ═══════════════════════════════════════════════════════════════
//  NOSOTROS — Oficio (el proceso real de NORTE)
// ═══════════════════════════════════════════════════════════════

function CraftSection() {
  const { ref, visible } = useReveal(0.15)

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      className="section flex items-center justify-center px-8"
    >
      <div className="max-w-3xl w-full">
        <div className={`reveal ${visible ? 'visible' : ''} text-center mb-14`}>
          <p className="text-[10px] tracking-[0.4em] uppercase text-lienzo/20 mb-3">
            El oficio
          </p>
          <h2 className="font-display text-3xl md:text-4xl text-tiza tracking-wider">
            Cada prenda existe primero como archivo
          </h2>
        </div>

        <div className="space-y-10">
          {[
            {
              label: 'Wordmarks',
              text: 'Se conforman a la curvatura real del textil mediante raycast, con 1.6 mm de separación para que la marca flote sobre la superficie sin hundirse. El texto sigue la forma del pecho o la espalda, no se pega plano.',
            },
            {
              label: 'Botones',
              text: 'No son texturas: son mallas 3D reales con cuerpo cilíndrico, borde biselado y el chevron de NORTE embutido en la cara. El símbolo del wordmark se repite en cada botón a escala milimétrica.',
            },
            {
              label: 'Cintas de contraste',
              text: 'La cinta interior del cuello lleva un color que contrasta con la prenda. En la camisa cruda es verde botella; en la verde botella, tiza. Se ve desde arriba al ponérsela — un detalle que el dueño descubre solo.',
            },
          ].map((item, i) => (
            <div
              key={item.label}
              className={`reveal ${visible ? 'visible' : ''} flex gap-6 md:gap-8`}
              style={{ transitionDelay: `${0.1 + i * 0.14}s` }}
            >
              <span className="text-[10px] text-laton/50 tracking-[0.15em] uppercase flex-shrink-0 w-20 md:w-28 text-right pt-0.5">
                {item.label}
              </span>
              <div className="flex-1 border-l border-lienzo/[0.06] pl-6 md:pl-8">
                <p className="text-[13px] text-lienzo/45 leading-[1.9] tracking-wide">
                  {item.text}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ═══════════════════════════════════════════════════════════════
//  CATÁLOGO — Header
// ═══════════════════════════════════════════════════════════════

function CatalogHeader() {
  const { ref, visible } = useReveal(0.2)

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      id="catalogo"
      className="section flex flex-col items-center justify-center"
    >
      <div className={`reveal ${visible ? 'visible' : ''} text-center select-none`}>
        <p className="text-[10px] tracking-[0.4em] uppercase text-lienzo/20 mb-5">
          Colección NORTE
        </p>
        <h2 className="font-display text-5xl md:text-7xl lg:text-8xl font-medium text-tiza tracking-[0.06em]">
          Catálogo
        </h2>
        <div className="mt-5 h-px w-12 mx-auto bg-laton/30" />
        <p
          className={`reveal delay-2 ${visible ? 'visible' : ''} mt-6 text-[11px]
            text-lienzo/25 tracking-[0.15em]`}
        >
          2 camisas · 2 polos · Girar 360° con el mouse
        </p>
      </div>
    </section>
  )
}

// ═══════════════════════════════════════════════════════════════
//  CATÁLOGO — Botón agregar
// ═══════════════════════════════════════════════════════════════

function AddToCartButton({ onClick }: { onClick: () => void }) {
  const [added, setAdded] = useState(false)

  const handleClick = () => {
    onClick()
    setAdded(true)
    setTimeout(() => setAdded(false), 1800)
  }

  return (
    <button
      onClick={handleClick}
      className={`mt-5 px-6 py-2.5 text-[10px] tracking-[0.18em] uppercase
        transition-all duration-300 cursor-pointer ${
          added
            ? 'bg-verde text-tiza border border-verde'
            : 'border border-lienzo/15 text-lienzo/50 hover:bg-verde hover:text-tiza hover:border-verde'
        }`}
    >
      {added ? '✓ Agregado' : 'Agregar al carrito'}
    </button>
  )
}

// ═══════════════════════════════════════════════════════════════
//  CATÁLOGO — Sección de prenda (3D + detalles + carrito)
// ═══════════════════════════════════════════════════════════════

function GarmentSection({
  garment,
  index,
  onAddToCart,
}: {
  garment: Garment
  index: number
  onAddToCart: () => void
}) {
  const { ref, visible } = useReveal(0.15)
  const even = index % 2 === 0

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      id={garment.id}
      className="section flex items-stretch"
    >
      <div className="absolute inset-0 z-0">
        <GarmentViewer modelPath={garment.model} />
      </div>

      <div className="absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-tinta via-tinta/50 to-transparent pointer-events-none z-[1]" />

      <div
        className={`relative z-10 w-full flex items-end pointer-events-none
          ${even ? 'justify-start' : 'justify-end'}`}
      >
        <div
          className={`pointer-events-auto p-8 md:p-14 lg:p-20 max-w-lg
            ${even ? '' : 'text-right'}`}
        >
          <span
            className={`reveal ${visible ? 'visible' : ''} block font-display
              text-7xl md:text-8xl font-medium leading-none opacity-[0.08]`}
            style={{ color: garment.accent }}
          >
            {String(index + 1).padStart(2, '0')}
          </span>

          <h2
            className={`reveal delay-1 ${visible ? 'visible' : ''} font-display
              text-4xl md:text-5xl lg:text-6xl font-medium text-tiza mt-1 leading-tight`}
          >
            {garment.name}
          </h2>
          <span
            className={`reveal delay-1 ${visible ? 'visible' : ''} block font-display
              text-xl md:text-2xl lg:text-3xl italic mt-0.5`}
            style={{ color: garment.accent }}
          >
            {garment.subtitle}
          </span>

          <p
            className={`reveal delay-2 ${visible ? 'visible' : ''} mt-3
              text-[10px] text-laton/60 tracking-[0.12em] uppercase`}
          >
            {garment.material}
          </p>

          <p
            className={`reveal delay-2 ${visible ? 'visible' : ''} mt-2.5
              text-[13px] text-lienzo/45 tracking-wide leading-[1.7]`}
          >
            {garment.story}
          </p>

          <ul className={`reveal delay-3 ${visible ? 'visible' : ''} mt-3 space-y-1.5`}>
            {garment.details.map((d, i) => (
              <li
                key={i}
                className={`text-[11px] text-lienzo/30 tracking-wide flex items-center gap-2
                  ${even ? '' : 'flex-row-reverse'}`}
              >
                <span
                  className="w-1 h-1 rounded-full flex-shrink-0"
                  style={{ backgroundColor: garment.accent }}
                />
                {d}
              </li>
            ))}
          </ul>

          <div
            className={`reveal delay-3 ${visible ? 'visible' : ''} mt-4
              flex items-center gap-2 flex-wrap ${even ? '' : 'justify-end'}`}
          >
            <span className="text-[9px] text-lienzo/20 tracking-[0.15em] uppercase mr-1">
              Tallas
            </span>
            {garment.sizes.map((s) => (
              <span
                key={s}
                className="text-[9px] text-lienzo/35 border border-lienzo/8 px-2 py-0.5
                  hover:border-verde/40 hover:text-verde/60 transition-colors cursor-default"
              >
                {s}
              </span>
            ))}
          </div>

          <div
            className={`reveal delay-3 ${visible ? 'visible' : ''}
              ${even ? '' : 'flex justify-end'}`}
          >
            <AddToCartButton onClick={onAddToCart} />
          </div>

          <p
            className={`reveal delay-3 ${visible ? 'visible' : ''} mt-4
              text-[8px] text-lienzo/12 tracking-[0.2em] uppercase`}
          >
            Arrastra para girar 360°
          </p>
        </div>
      </div>
    </section>
  )
}

// ═══════════════════════════════════════════════════════════════
//  Footer
// ═══════════════════════════════════════════════════════════════

function FooterSection() {
  const { ref, visible } = useReveal(0.2)

  return (
    <section
      ref={ref as React.RefObject<HTMLElement>}
      className="section flex flex-col items-center justify-center"
    >
      <div className={`reveal ${visible ? 'visible' : ''} text-center select-none`}>
        {/* Palette stripe */}
        <div className="flex items-center justify-center gap-1.5 mb-8">
          {palette.map((c) => (
            <div
              key={c.hex}
              className="w-6 h-1 rounded-sm ring-1 ring-white/[0.04]"
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>

        <h2 className="font-display text-5xl md:text-7xl font-medium text-tiza tracking-[0.08em]">
          NORTE
        </h2>
        <div className="mt-4 h-px w-12 mx-auto bg-laton/30" />
      </div>
      <div
        className={`reveal delay-2 ${visible ? 'visible' : ''} mt-14
          flex flex-col items-center gap-5`}
      >
        <a
          href="mailto:contacto@norte.co"
          className="text-[11px] text-lienzo/25 tracking-[0.12em] hover:text-verde transition-colors"
        >
          contacto@norte.co
        </a>
        <p className="text-[9px] text-lienzo/12 tracking-[0.2em]">
          © 2026 NORTE — Todos los derechos reservados
        </p>
      </div>
    </section>
  )
}

// ═══════════════════════════════════════════════════════════════
//  App
// ═══════════════════════════════════════════════════════════════

export default function App() {
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('norte-cart')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [cartOpen, setCartOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem('norte-cart', JSON.stringify(cart))
  }, [cart])

  const addToCart = useCallback((garment: Garment) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === garment.id)
      if (existing) {
        return prev.map((i) =>
          i.id === garment.id ? { ...i, quantity: i.quantity + 1 } : i,
        )
      }
      return [
        ...prev,
        {
          id: garment.id,
          name: garment.name,
          subtitle: garment.subtitle,
          accent: garment.accent,
          quantity: 1,
        },
      ]
    })
  }, [])

  const updateQuantity = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    )
  }, [])

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id))
  }, [])

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0)

  return (
    <>
      <Navbar cartCount={cartCount} onCartClick={() => setCartOpen(true)} />
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={updateQuantity}
        onRemove={removeFromCart}
      />
      <main>
        <HeroSection />
        <PaletteSection />
        <CraftSection />
        <CatalogHeader />
        {garments.map((g, i) => (
          <GarmentSection
            key={g.id}
            garment={g}
            index={i}
            onAddToCart={() => addToCart(g)}
          />
        ))}
        <FooterSection />
      </main>
    </>
  )
}
