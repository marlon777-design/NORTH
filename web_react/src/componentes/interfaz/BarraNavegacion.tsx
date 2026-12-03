/**
 * @file BarraNavegacion.tsx
 * @description Barra de navegación fija superior de la tienda NORTH con efecto vidrio esmerilado,
 * selector de vistas (`Inicio`, `Catálogo`, `Juego`) y botón de bolsa/carrito.
 */

/** Modos de navegación principal dentro de la aplicación NORTH. */
export type ModoVistaPrincipal = 'inicio' | 'catalogo' | 'juego'

interface PropiedadesBarraNavegacion {
  modoVista: ModoVistaPrincipal
  cantidadCarrito: number
  alIrInicio: () => void
  alIrCatalogo: () => void
  alIrJuego: () => void
  alAbrirCarrito: () => void
}

/** Cabecera fija flotante con la identidad NORTH y los accesos de navegación. */
export default function BarraNavegacion({
  modoVista,
  cantidadCarrito,
  alIrInicio,
  alIrCatalogo,
  alIrJuego,
  alAbrirCarrito,
}: PropiedadesBarraNavegacion) {
  const elementos: { modo: ModoVistaPrincipal; etiqueta: string; alHacerClic: () => void }[] = [
    { modo: 'inicio', etiqueta: 'Inicio', alHacerClic: alIrInicio },
    { modo: 'catalogo', etiqueta: 'Catálogo', alHacerClic: alIrCatalogo },
    { modo: 'juego', etiqueta: 'Juego', alHacerClic: alIrJuego },
  ]

  const esFlutterEmbebido =
    typeof window !== 'undefined' && window.location.search.includes('app=flutter')

  return (
    <header className="fixed top-0 inset-x-0 z-40 pointer-events-none select-none">
      <div className="mx-auto flex items-center justify-between gap-1.5 sm:gap-2 px-3 sm:px-8 md:px-12 py-3 sm:py-5">
        <a
          href="#inicio"
          onClick={(e) => {
            e.preventDefault()
            alIrInicio()
          }}
          className="pointer-events-auto font-display text-sm sm:text-2xl font-semibold tracking-[0.18em] sm:tracking-[0.26em] text-white/95 hover:text-[#D8C7B4] transition-colors cursor-pointer drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]"
        >
          NORTH
        </a>

        <nav
          aria-label="Navegación principal"
          className="pointer-events-auto glass-dark rounded-full p-0.5 sm:p-1 flex items-center gap-0.5 sm:gap-1"
        >
          {elementos.map((item) => {
            const activo = modoVista === item.modo
            const esFlutterEmbebido =
    typeof window !== 'undefined' && window.location.search.includes('app=flutter')

  return (
              <button
                key={item.modo}
                type="button"
                aria-current={activo ? 'page' : undefined}
                onClick={item.alHacerClic}
                className={`px-2 sm:px-5 py-1 sm:py-1.5 rounded-full text-[8.5px] sm:text-[11px] tracking-[0.08em] sm:tracking-[0.18em] uppercase transition-all cursor-pointer whitespace-nowrap ${
                  activo
                    ? 'bg-white/24 text-white border border-white/30 backdrop-blur-md shadow-sm'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                {item.etiqueta}
              </button>
            )
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          {!esFlutterEmbebido && (
            <a
              href="/downloads/NORTH-Android.apk"
              download="NORTH-Android.apk"
              title="Descargar e instalar App Android (APK)"
              className="pointer-events-auto glass-dark rounded-full px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex items-center gap-1.5 text-[#D8C7B4] hover:border-[#D8C7B4]/60 hover:text-white transition-all cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 3v12m0 0l-4-4m4 4l4-4" />
                <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
              </svg>
              <span className="text-[9px] sm:text-[10px] font-mono tracking-[0.12em] uppercase">
                <span className="sm:hidden">APK</span>
                <span className="hidden sm:inline">Instalar APK</span>
              </span>
            </a>
          )}

          <button
            onClick={alAbrirCarrito}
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
                cantidadCarrito > 0
                  ? 'bg-[#D8C7B4] text-[#1A1714] font-semibold'
                  : 'bg-white/15 text-white/75'
              }`}
            >
              {cantidadCarrito}
            </span>
          </button>
        </div>
      </div>
    </header>
  )
}
