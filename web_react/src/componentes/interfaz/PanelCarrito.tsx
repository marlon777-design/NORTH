/**
 * @file PanelCarrito.tsx
 * @description Panel lateral deslizable (bolsa de compra) con gestión de cantidades,
 * cálculo de envío gratuito por umbral en pesos colombianos y confirmación de pedido.
 */

import { useEffect, useState } from 'react'
import { formatearCOP, type ItemCarrito } from '../../datos/catalogoNorth'

interface BonoDescuento {
  codigo: string
  porcentaje: number
}

function leerBonoGuardado(): BonoDescuento | null {
  try {
    const raw = localStorage.getItem('north-bono-descuento')
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed.codigo === 'string' && typeof parsed.porcentaje === 'number') {
      return parsed
    }
  } catch {
    // Ignorar errores de lectura
  }
  return null
}

interface PropiedadesPanelCarrito {
  abierto: boolean
  elementos: ItemCarrito[]
  alCerrar: () => void
  alActualizarCantidad: (clave: string, delta: number) => void
  alEliminar: (clave: string) => void
  alVaciar: () => void
  alIrCatalogo: () => void
}

/** Cajón lateral translúcido de la bolsa de compra NORTH. */
export default function PanelCarrito({
  abierto,
  elementos,
  alCerrar,
  alActualizarCantidad,
  alEliminar,
  alVaciar,
  alIrCatalogo,
}: PropiedadesPanelCarrito) {
  const [pedidoConfirmado, setPedidoConfirmado] = useState(false)
  const [bonoActivo, setBonoActivo] = useState<BonoDescuento | null>(leerBonoGuardado)
  const [codigoEntrada, setCodigoEntrada] = useState('')

  useEffect(() => {
    const sincronizar = () => setBonoActivo(leerBonoGuardado())
    window.addEventListener('north:bono-actualizado', sincronizar)
    return () => window.removeEventListener('north:bono-actualizado', sincronizar)
  }, [])

  const aplicarCodigo = () => {
    const limpio = codigoEntrada.trim().toUpperCase()
    const bono =
      limpio === 'NORTH25'
        ? { codigo: 'NORTH25', porcentaje: 25 }
        : limpio === 'NORTH20'
          ? { codigo: 'NORTH20', porcentaje: 20 }
          : null
    if (!bono) return
    setBonoActivo(bono)
    setCodigoEntrada('')
    try {
      localStorage.setItem('north-bono-descuento', JSON.stringify(bono))
    } catch {
      // Ignorar
    }
  }

  const cantidadTotal = elementos.reduce((s, i) => s + i.cantidad, 0)
  const subtotal = elementos.reduce((s, i) => s + i.precio * i.cantidad, 0)
  const descuento = bonoActivo ? Math.round(subtotal * (bonoActivo.porcentaje / 100)) : 0
  const envio = subtotal === 0 ? 0 : subtotal >= 350000 ? 0 : 18000
  const total = Math.max(0, subtotal - descuento) + envio

  const manejarCompra = () => {
    setPedidoConfirmado(true)
    setTimeout(() => setPedidoConfirmado(false), 3200)
  }

  return (
    <>
      <div
        onClick={alCerrar}
        className={`fixed inset-0 z-50 bg-black/55 backdrop-blur-xs transition-opacity duration-300 ease-out ${
          abierto ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        aria-label="Carrito de compras NORTH"
        className={`fixed inset-y-3 right-3 z-[60] w-[calc(100%-1.5rem)] max-w-[410px] rounded-2xl flex flex-col select-none transition-all duration-300 ease-out ${
          abierto
            ? 'translate-x-0 opacity-100'
            : 'translate-x-[108%] opacity-0 pointer-events-none'
        }`}
        style={{
          background: 'rgba(13, 13, 17, 0.78)',
          backdropFilter: 'blur(26px) saturate(165%)',
          WebkitBackdropFilter: 'blur(26px) saturate(165%)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6)',
        }}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
          <div>
            <p className="text-[9.5px] font-mono tracking-[0.26em] uppercase text-zinc-400">
              <span className="font-mono text-[10px] tracking-[0.26em] uppercase text-[#C9B49C]/85">
                NORTH · BOLSA DE COMPRA
              </span>
            </p>
            <h2 className="font-display text-2xl text-white tracking-wide mt-0.5">
              Tu Selección
            </h2>
          </div>

          <button
            onClick={alCerrar}
            aria-label="Cerrar carrito"
            className="glass-dark w-9 h-9 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:border-white/35 transition-colors cursor-pointer"
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M2 2L14 14M14 2L2 14" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar px-6 py-5 space-y-3.5">
          {elementos.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-12 h-12 rounded-full glass-dark flex items-center justify-center text-zinc-400 mb-4">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
                  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                </svg>
              </div>
              <p className="font-display text-2xl text-white/85">Tu bolsa está vacía</p>
              <p className="text-xs text-zinc-400 mt-1.5 max-w-[230px] leading-relaxed">
                Explora el catálogo 3D y elige tus piezas y tallas favoritas.
              </p>
              <button
                onClick={() => {
                  alCerrar()
                  alIrCatalogo()
                }}
                className="mt-6 glass-dark px-5 py-2.5 rounded-full text-[10px] tracking-[0.2em] uppercase text-white hover:bg-white/20 transition-all cursor-pointer"
              >
                Ir al catálogo
              </button>
            </div>
          ) : (
            elementos.map((item) => (
              <div
                key={item.clave}
                className="rounded-xl border border-white/12 bg-white/[0.04] p-3 flex items-center gap-3.5"
              >
                <div className="w-16 h-20 rounded-lg bg-[#B7A793] flex-shrink-0 overflow-hidden p-1">
                  <img
                    src={item.miniatura}
                    alt={item.nombre}
                    className="w-full h-full object-contain"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium tracking-[0.06em] text-white truncate">
                        {item.nombre}
                      </p>
                      <p className="text-[10px] text-zinc-400 mt-0.5 truncate">
                        {item.colorCorto} ·{' '}
                        <span className="font-mono text-zinc-200">Talla {item.talla}</span>
                        {' · '}
                        <span className="font-mono text-zinc-300">{formatearCOP(item.precio)}</span>
                      </p>
                    </div>
                    <button
                      onClick={() => alEliminar(item.clave)}
                      aria-label={`Quitar ${item.nombre}`}
                      className="text-zinc-500 hover:text-white transition-colors p-1 cursor-pointer"
                    >
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <path d="M2 2L14 14M14 2L2 14" />
                      </svg>
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => alActualizarCantidad(item.clave, -1)}
                        className="glass-dark w-6 h-6 rounded-full flex items-center justify-center text-xs text-white/80 hover:text-white cursor-pointer"
                      >
                        −
                      </button>
                      <span className="text-xs font-mono text-white w-5 text-center">
                        {item.cantidad}
                      </span>
                      <button
                        onClick={() => alActualizarCantidad(item.clave, 1)}
                        className="glass-dark w-6 h-6 rounded-full flex items-center justify-center text-xs text-white/80 hover:text-white cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <span className="text-xs font-mono text-zinc-200">
                      {formatearCOP(item.precio * item.cantidad)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {elementos.length > 0 && (
          <div className="p-6 border-t border-white/10 bg-black/25 space-y-3">
            {bonoActivo ? (
              <div className="flex items-center justify-between rounded-xl border border-[#D8C7B4]/35 bg-[#D8C7B4]/10 px-3 py-2 text-[10.5px] font-mono">
                <span className="text-[#D8C7B4] uppercase tracking-[0.14em]">
                  Bono {bonoActivo.codigo} ({bonoActivo.porcentaje}% OFF)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBonoActivo(null)
                    try {
                      localStorage.removeItem('north-bono-descuento')
                    } catch {
                      // Ignorar
                    }
                  }}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  Quitar
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={codigoEntrada}
                  onChange={(e) => setCodigoEntrada(e.target.value)}
                  placeholder="Código de bono (ej. NORTH20)"
                  className="flex-1 rounded-full bg-white/8 border border-white/15 px-3.5 py-1.5 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D8C7B4]"
                />
                <button
                  type="button"
                  onClick={aplicarCodigo}
                  className="glass-dark px-3.5 py-1.5 rounded-full text-[10px] font-mono uppercase tracking-[0.12em] text-[#D8C7B4] hover:border-[#D8C7B4]/60 cursor-pointer"
                >
                  Aplicar
                </button>
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-zinc-400">
                <span>Subtotal ({cantidadTotal})</span>
                <span className="font-mono text-zinc-200">{formatearCOP(subtotal)}</span>
              </div>
              {descuento > 0 && (
                <div className="flex items-center justify-between text-[#D8C7B4]">
                  <span>Descuento bono</span>
                  <span className="font-mono">−{formatearCOP(descuento)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-zinc-400">
                <span>Envío estimado</span>
                <span className="font-mono text-zinc-200">
                  {envio === 0 ? 'Cortesía NORTH' : formatearCOP(envio)}
                </span>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-sm font-medium text-white">
                <span>Total</span>
                <span className="font-mono">{formatearCOP(total)}</span>
              </div>
            </div>

            <button
              onClick={manejarCompra}
              className="w-full py-3 rounded-full bg-white text-obsidian text-[10.5px] font-semibold tracking-[0.2em] uppercase hover:bg-zinc-200 transition-all cursor-pointer shadow-[0_10px_28px_rgba(255,255,255,0.18)]"
            >
              {pedidoConfirmado ? '✓ Pedido NORTH confirmado' : 'Finalizar compra'}
            </button>

            <button
              onClick={alVaciar}
              className="w-full py-1 text-[9.5px] tracking-[0.18em] uppercase text-zinc-500 hover:text-zinc-200 transition-colors cursor-pointer"
            >
              Vaciar selección
            </button>
          </div>
        )}
      </aside>
    </>
  )
}
