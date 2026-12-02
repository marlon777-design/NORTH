export type NavViewMode = 'inicio' | 'catalogo' | 'juego'

interface NavbarProps {
  viewMode: NavViewMode
  cartCount: number
  onGoInicio: () => void
  onGoCatalogo: () => void
  onGoJuego: () => void
  onOpenCart: () => void
}

export default function Navbar({
  viewMode,
  cartCount,
  onGoInicio,
  onGoCatalogo,
  onGoJuego,
  onOpenCart,
}: NavbarProps) {
  const navItems: { mode: NavViewMode; label: string; onClick: () => void }[] = [
    { mode: 'inicio', label: 'Inicio', onClick: onGoInicio },
    { mode: 'catalogo', label: 'Catálogo', onClick: onGoCatalogo },
    { mode: 'juego', label: 'Juego', onClick: onGoJuego },
  ]

  return (
    <header className="fixed top-0 inset-x-0 z-40 pointer-events-none select-none">
      <div className="mx-auto flex items-center justify-between gap-1.5 sm:gap-2 px-3 sm:px-8 md:px-12 py-3 sm:py-5">
        {/* Static plain NORTH wordmark — NO button, NO box, NO rotation */}
        <a
          href="#inicio"
          onClick={(e) => {
            e.preventDefault()
            onGoInicio()
          }}
          className="pointer-events-auto font-display text-sm sm:text-2xl font-semibold tracking-[0.18em] sm:tracking-[0.26em] text-white/95 hover:text-[#D8C7B4] transition-colors cursor-pointer drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
        >
          NORTH
        </a>

        {/* Frosted glass navigation buttons */}
        <nav
          aria-label="Navegación principal"
          className="pointer-events-auto glass-dark rounded-full p-0.5 sm:p-1 flex items-center gap-0.5 sm:gap-1"
        >
          {navItems.map((item) => {
            const active = viewMode === item.mode
            return (
              <button
                key={item.mode}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={item.onClick}
                className={`px-2 sm:px-5 py-1 sm:py-1.5 rounded-full text-[8.5px] sm:text-[11px] tracking-[0.08em] sm:tracking-[0.18em] uppercase transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/24 text-white border border-white/30 backdrop-blur-md shadow-sm'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            )
          })}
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
            className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono flex items-center justify-center transition-all ${
              cartCount > 0
                ? 'bg-[#D8C7B4] text-[#1A1714] font-semibold'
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
