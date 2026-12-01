interface NavbarProps {
  activeSection: 'nosotros' | 'catalogo'
  cartCount: number
  onGoNosotros: () => void
  onGoCatalogo: () => void
  onOpenCart: () => void
}

export default function Navbar({
  activeSection,
  cartCount,
  onGoNosotros,
  onGoCatalogo,
  onOpenCart,
}: NavbarProps) {
  return (
    <header className="fixed top-0 inset-x-0 z-40 pointer-events-none select-none">
      <div className="mx-auto flex items-center justify-end sm:justify-between gap-1.5 sm:gap-2 pl-[98px] pr-2.5 sm:px-6 md:px-10 py-2.5 sm:py-4">
        {/* Spacer matching fixed top-left 3D NORTH logo */}
        <div className="hidden sm:block w-[132px] flex-shrink-0" />

        {/* Frosted glass navigation buttons */}
        <nav
          aria-label="Navegación principal"
          className="pointer-events-auto glass-dark rounded-full p-0.5 sm:p-1 flex items-center gap-0.5 sm:gap-1"
        >
          <button
            onClick={onGoNosotros}
            className={`px-2.5 sm:px-5 py-1.5 rounded-full text-[9.5px] sm:text-[11px] tracking-[0.11em] sm:tracking-[0.16em] uppercase transition-all cursor-pointer ${
              activeSection === 'nosotros'
                ? 'bg-white/22 text-white border border-white/30 backdrop-blur-md shadow-sm'
                : 'text-white/70 hover:text-white'
            }`}
          >
            Nosotros
          </button>
          <button
            onClick={onGoCatalogo}
            className={`px-2.5 sm:px-5 py-1.5 rounded-full text-[9.5px] sm:text-[11px] tracking-[0.11em] sm:tracking-[0.16em] uppercase transition-all cursor-pointer ${
              activeSection === 'catalogo'
                ? 'bg-white/22 text-white border border-white/30 backdrop-blur-md shadow-sm'
                : 'text-white/70 hover:text-white'
            }`}
          >
            Catálogo
          </button>
        </nav>

        {/* Floating frosted glass Cart button */}
        <button
          onClick={onOpenCart}
          aria-label="Abrir carrito de compras"
          className="pointer-events-auto glass-dark rounded-full px-2.5 sm:px-4 py-1.5 sm:py-2 flex items-center gap-1.5 sm:gap-2 text-white/90 hover:border-white/35 hover:text-white transition-all cursor-pointer flex-shrink-0"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
          >
            <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <path d="M16 10a4 4 0 01-8 0" />
          </svg>
          <span className="hidden md:inline text-[10px] tracking-[0.16em] uppercase">
            Carrito
          </span>
          <span
            className={`min-w-[19px] h-[19px] px-1 rounded-full text-[10px] font-mono flex items-center justify-center transition-all ${
              cartCount > 0
                ? 'bg-white text-obsidian font-semibold scale-105'
                : 'bg-white/15 text-white/75'
            }`}
          >
            {cartCount}
          </span>
        </button>
      </div>
    </header>
  )
}
