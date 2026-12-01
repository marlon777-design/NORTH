import { useState, type MouseEvent } from 'react'
import {
  GARMENTS,
  type GarmentCategory,
  type GarmentProduct,
} from '../../data/northCatalog'

interface CatalogGridSectionProps {
  onSelectProduct: (product: GarmentProduct) => void
}

const CATEGORIES: GarmentCategory[] = ['Todas', 'Camisas', 'Polos', 'Buzos']

function GalleryCard({
  product,
  onSelect,
}: {
  product: GarmentProduct
  onSelect: () => void
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, hovered: false })

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setTilt({ rx: -ny * 8, ry: nx * 12, hovered: true })
  }

  return (
    <button
      onClick={onSelect}
      className="group text-left cursor-pointer focus:outline-none select-none"
    >
      {/* Clean white gallery square (#F6F6F4) contrasting against black catalog */}
      <div
        onMouseMove={handleMove}
        onMouseLeave={() => setTilt({ rx: 0, ry: 0, hovered: false })}
        className="relative aspect-[4/5] w-full rounded-xl bg-[#F6F6F4] overflow-hidden shadow-[0_8px_28px_rgba(0,0,0,0.45)] transition-transform duration-300"
      >
        {/* Soft studio floor contact shadow */}
        <div className="pointer-events-none absolute inset-x-8 bottom-4 h-4 rounded-full bg-black/10 blur-md" />

        <img
          src={product.thumb}
          alt={product.name}
          loading="lazy"
          style={{
            transform: tilt.hovered
              ? `perspective(800px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(1.06)`
              : 'perspective(800px) rotateX(0deg) rotateY(0deg) scale(1)',
          }}
          className="h-full w-full object-contain p-2 transition-transform duration-300 ease-out"
        />

        {/* Subtle glass 360° hint appearing cleanly on hover */}
        <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-full glass-light px-2 py-0.5 text-[9px] font-mono tracking-[0.14em] uppercase text-obsidian opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          360°
        </span>
      </div>

      {/* Minimalist product caption: ONLY short name + price */}
      <div className="mt-2.5 flex items-baseline justify-between gap-2 px-0.5">
        <h3 className="text-[11px] sm:text-xs font-medium tracking-[0.06em] text-zinc-100 truncate group-hover:text-white transition-colors">
          {product.name}
        </h3>
        <span className="text-[11px] sm:text-xs font-mono text-zinc-400 flex-shrink-0">
          ${product.price}
        </span>
      </div>
    </button>
  )
}

export default function CatalogGridSection({ onSelectProduct }: CatalogGridSectionProps) {
  const [category, setCategory] = useState<GarmentCategory>('Todas')

  const items =
    category === 'Todas'
      ? GARMENTS
      : GARMENTS.filter((g) => g.category === category)

  return (
    <section
      id="catalogo"
      className="relative z-10 bg-[#09090B] text-white pt-16 sm:pt-24 pb-24 px-4 sm:px-8 md:px-12 border-t border-white/[0.06]"
    >
      <div className="mx-auto max-w-7xl">
        {/* Compact header + frosted glass category filters */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <p className="text-[10px] font-mono tracking-[0.26em] uppercase text-zinc-500">
              NORTH · ARCHIVO 3D ({items.length})
            </p>
            <h2 className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-white mt-1">
              Colección
            </h2>
          </div>

          <div className="glass-dark rounded-full p-1 flex items-center gap-1 self-start overflow-x-auto no-scrollbar max-w-full">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-[10px] tracking-[0.14em] uppercase whitespace-nowrap transition-all cursor-pointer ${
                  category === cat
                    ? 'bg-white/22 text-white border border-white/30 backdrop-blur-md'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Compact 4-column desktop / 3-col tablet / 2-col mobile grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {items.map((product) => (
            <GalleryCard
              key={product.id}
              product={product}
              onSelect={() => onSelectProduct(product)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
