import { useRef, useState } from 'react'
import { CreditCard, X } from 'lucide-react'
import { pesos } from '../lib/preciosCaja'

export default function MercadoPagoDemo({ concepto, importe, importeDeEjemplo = false, alcance }) {
  const dialogo = useRef(null)
  const [simulado, setSimulado] = useState(false)

  return (
    <>
      <button type="button" aria-haspopup="dialog"
        onClick={() => {
          setSimulado(false)
          dialogo.current?.showModal()
        }}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#73d4ff]/60 px-4 py-2 text-sm font-bold text-[#a7e5ff] transition hover:bg-[#73d4ff]/10 focus-visible:outline-2 focus-visible:outline-offset-2">
        <CreditCard size={17} aria-hidden /> Mercado Pago (demo)
      </button>
      <dialog ref={dialogo} aria-label="Demostración de Mercado Pago"
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl border border-white/15 bg-carbon p-6 text-crema shadow-2xl backdrop:bg-black/70">
        <form method="dialog" className="flex items-center justify-between gap-3">
          <h2 className="font-display text-3xl">Mercado Pago</h2>
          <button aria-label="Cerrar demostración" autoFocus
            className="flex size-11 items-center justify-center rounded-full border border-white/15 hover:bg-white/10">
            <X size={18} aria-hidden />
          </button>
        </form>
        <p className="mt-2 text-sm text-crema/75">Modo demo. No se realiza ningún cobro ni se confirma el pedido.</p>
        <div className="mt-5 rounded-xl border border-white/10 bg-humo/60 p-4">
          <p className="text-sm">{concepto}</p>
          <p className="mt-1 text-xs text-crema/70">{importeDeEjemplo ? 'Importe de ejemplo' : alcance}</p>
          <p className="mt-1 text-2xl font-bold text-[#a7e5ff]">{pesos(importe)}</p>
        </div>
        <div role="status">
          {simulado && <p className="mt-4 text-sm font-bold text-[#a7e5ff]">Pago simulado aprobado.</p>}
        </div>
        {simulado ? (
          <form method="dialog">
            <button className="mt-4 min-h-11 w-full rounded-full border border-[#73d4ff]/60 px-4 text-sm font-bold text-[#a7e5ff]">Volver</button>
          </form>
        ) : (
          <button type="button" onClick={() => setSimulado(true)}
            className="mt-4 min-h-11 w-full rounded-full bg-[#a7e5ff] px-4 text-sm font-bold text-humo hover:bg-[#c9f0ff]">
            Simular pago
          </button>
        )}
      </dialog>
    </>
  )
}
