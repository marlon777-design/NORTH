import { useEffect, useMemo } from 'react'
import { formatCOP } from '../../data/northCatalog'

export const HEIST_RECORD_STORAGE_KEY = 'north_heist_record_cop'

interface JuegoViewProps {
  onGoInicio: () => void
  onGoCatalogo: () => void
}

/**
 * Container component for the "Atraco Nocturno en NORTH" 3D stealth heist view.
 * Synchronizes lifecycle cleanup (cursor & keyboard listeners) when unmounted on route switches.
 */
export default function JuegoView({ onGoInicio, onGoCatalogo }: JuegoViewProps) {
  const savedRecord = useMemo(() => {
    try {
      const raw = localStorage.getItem(HEIST_RECORD_STORAGE_KEY)
      const parsed = raw ? Number(raw) : 0
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
    } catch {
      return 0
    }
  }, [])

  // Ensure clean keyboard listener lifecycle & pointer cursor restoration on exit
  useEffect(() => {
    document.body.style.cursor = 'auto'
    const handleKey = () => {
      // Reserved lifecycle hook cleared cleanly on unmount (populated in Phase 7)
    }
    window.addEventListener('keydown', handleKey)
    window.addEventListener('keyup', handleKey)
    return () => {
      document.body.style.cursor = 'auto'
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('keyup', handleKey)
    }
  }, [])

  return (
    <main
      className="min-h-screen pt-28 pb-16 px-5 text-white flex flex-col items-center justify-center text-center select-none"
      style={{
        background:
          'radial-gradient(ellipse 80% 55% at 50% 25%, #16161C 0%, #0A0A0D 58%, #08080A 100%)',
      }}
    >
      <div className="glass-dark max-w-xl w-full rounded-3xl p-8 sm:p-10 border border-white/15 shadow-[0_28px_80px_rgba(0,0,0,0.65)]">
        <p className="text-[10px] font-mono tracking-[0.28em] uppercase text-[#D8C7B4]">
          EXPERIENCIA INTERACTIVA · ARCHIVO NOCTURNO
        </p>

        <h1 className="mt-3 font-display text-4xl sm:text-5xl tracking-wide text-white leading-tight">
          Atraco Nocturno en NORTH
        </h1>

        <p className="mt-4 text-sm text-zinc-300 leading-relaxed max-w-md mx-auto">
          Infiltración nocturna dentro del showroom de NORTH. La arena 3D jugable se
          habilitará en la siguiente fase.
        </p>

        <div className="mt-6 grid grid-cols-3 gap-2.5 text-left">
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
            <p className="text-[9px] font-mono tracking-[0.18em] uppercase text-zinc-400">
              Tiempo
            </p>
            <p className="mt-1 text-sm font-mono text-white">60s</p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
            <p className="text-[9px] font-mono tracking-[0.18em] uppercase text-zinc-400">
              Controles
            </p>
            <p className="mt-1 text-sm font-mono text-white">WASD / E</p>
          </div>
          <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
            <p className="text-[9px] font-mono tracking-[0.18em] uppercase text-zinc-400">
              Récord
            </p>
            <p className="mt-1 text-xs sm:text-sm font-mono text-[#D8C7B4] truncate">
              {formatCOP(savedRecord)}
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoInicio}
            className="px-6 py-2.5 rounded-full bg-[#D8C7B4] text-[#1A1714] text-[11px] font-semibold tracking-[0.18em] uppercase hover:bg-[#C5AF97] transition-colors cursor-pointer"
          >
            Volver al inicio
          </button>
          <button
            type="button"
            onClick={onGoCatalogo}
            className="glass-dark px-6 py-2.5 rounded-full text-[11px] tracking-[0.18em] uppercase text-white/85 hover:text-white hover:border-white/35 transition-all cursor-pointer"
          >
            Explorar catálogo
          </button>
        </div>
      </div>
    </main>
  )
}
