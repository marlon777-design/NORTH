import { useState, type MouseEvent } from 'react'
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

const CATEGORIES: GarmentCategory[] = [
  'Todas',
  'Camisas',
  'Camisillas',
  'Sobrecamisas',
  'Polos',
  'Buzos',
  'Chaquetas',
]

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
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hover: false })

  const even = index % 2 === 0

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setTilt({ rx: -ny * 7, ry: nx * 10, hover: true })
  }

  const handleAdd = () => {
    onAddToCart(product, size)
    setAdded(true)
    setTimeout(() => setAdded(false), 1400)
  }

  return (
    <article className="mx-auto max-w-6xl py-10 sm:py-16 border-b border-white/[0.06] last:border-b-0">
      <div
        className={`grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-12 items-center ${
          even ? '' : 'lg:[&>*:first-child]:order-2'
        }`}
      >
        {/* Garment Card: Warm Cafecito Backdrop + Cafecito Bottom Info Zone */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-[#B39B82]/50 shadow-[0_24px_60px_rgba(0,0,0,0.48)]">
            <div
              onClick={onInspect}
              onMouseMove={handleMove}
              onMouseLeave={() => setTilt({ rx: 0, ry: 0, hover: false })}
              style={{
                background:
                  'radial-gradient(ellipse 75% 70% at 50% 44%, #DFD0BE 0%, #D8C7B4 55%, #C9B49C 100%)',
              }}
              className="relative aspect-[4/5] w-full cursor-pointer overflow-hidden"
            >
              <div className="pointer-events-none absolute inset-x-10 bottom-5 h-5 rounded-full bg-[#1A1714]/15 blur-md" />
              <img
                src={product.thumb}
                alt={product.name}
                loading="lazy"
                style={{
                  transform: tilt.hover
                    ? `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.05)`
                    : 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)',
                }}
                className="h-full w-full object-contain p-3 transition-transform duration-300 ease-out"
              />
              <span className="pointer-events-none absolute top-3.5 right-3.5 glass-light rounded-full px-3 py-1 text-[9.5px] font-mono tracking-[0.16em] uppercase text-[#1A1714]">
                Vista 360°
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
            <div className="flex items-center gap-2.5">
              <span
                className="w-2.5 h-2.5 rounded-full ring-1 ring-white/25"
                style={{ backgroundColor: product.accent }}
              />
              <span className="text-[10px] font-mono tracking-[0.24em] uppercase text-[#D8C7B4]">
                {product.category} · {product.gsm}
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
          <div className="glass-dark rounded-2xl p-5 space-y-3">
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
                      ? 'bg-[#D8C7B4] text-[#1A1714] font-semibold'
                      : 'glass-dark text-white/75 hover:text-white'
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
                  : 'glass-dark text-white hover:bg-white/20'
              }`}
            >
              {added ? '✓ Añadido al carrito' : 'Añadir al carrito'}
            </button>

            <button
              onClick={onInspect}
              className="glass-dark px-5 py-2.5 rounded-full text-[10.5px] tracking-[0.18em] uppercase text-[#D8C7B4] hover:text-white transition-all cursor-pointer"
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
  const [category, setCategory] = useState<GarmentCategory>('Todas')

  const items =
    category === 'Todas'
      ? GARMENTS
      : GARMENTS.filter((g) => g.category === category)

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
              ARCHIVO COMPLETO · {items.length} PRENDAS
            </p>
            <h1 className="font-display text-4xl sm:text-6xl text-white tracking-wide mt-1">
              Catálogo Editorial
            </h1>
          </div>

          <div className="glass-dark rounded-2xl sm:rounded-full p-1 flex flex-wrap sm:flex-nowrap items-center gap-1 self-start max-w-full">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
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

        {/* Scrolling editorial garment feed */}
        <div>
          {items.map((product, idx) => (
            <EditorialGarmentBlock
              key={product.id}
              product={product}
              index={idx}
              onInspect={() => onInspectProduct(product)}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </div>
    </main>
  )
}
