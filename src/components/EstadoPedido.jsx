import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { consultarPedido, olvidarIntento } from '../lib/checkout'
import { pesos } from '../lib/preciosCaja'
import { marca } from '../data/seed'
import { linkWhatsApp } from '../lib/usePedido'

const TEXTOS = {
  aprobado: ['¡Pago aprobado!', 'Te escribimos por WhatsApp para coordinar la entrega.'],
  pendiente: ['Pago pendiente', 'Mercado Pago todavía no confirmó el pago. Esta página se actualiza sola.'],
  en_proceso: ['Pago en revisión', 'Mercado Pago está revisando el pago. Te avisamos cuando se acredite.'],
  creado: ['Pago sin completar', 'Todavía no terminaste el pago.'],
  rechazado: ['Pago rechazado', 'El pago no se aprobó. Podés intentar con otro medio.'],
  cancelado: ['Pago cancelado', 'El pago se canceló o venció.'],
  reembolsado: ['Pago devuelto', 'Te devolvimos el dinero.'],
  reembolsado_parcial: ['Devolución parcial', 'Te devolvimos parte del pago.'],
  revision: ['Pago en revisión', 'Estamos revisando el pago. Escribinos si tenés dudas.'],
  error: ['No se pudo iniciar el pago', 'Probá de nuevo o escribinos por WhatsApp.'],
}
const ESPERA = new Set(['pendiente', 'en_proceso', 'creado'])

export default function EstadoPedido({ onCerrar, onPagado }) {
  const id = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('pedido')
  const dialogo = useRef(null)
  const [pedido, setPedido] = useState(null)
  const [error, setError] = useState('')
  const alPagar = useRef(onPagado)
  useEffect(() => { alPagar.current = onPagado })

  useEffect(() => {
    if (!id) return
    dialogo.current?.showModal()
    const control = { vivo: true }
    const intentos = { n: 0 }
    const consultar = async () => {
      try {
        const p = await consultarPedido(id)
        if (!control.vivo) return
        setPedido(p)
        if (p.estado === 'aprobado') { olvidarIntento(); alPagar.current?.() }
        if (ESPERA.has(p.estado) && ++intentos.n < 20) setTimeout(consultar, 4000)
      } catch (e) { if (control.vivo) setError(e.message) }
    }
    consultar()
    return () => { control.vivo = false }
  }, [id])

  if (!id) return null
  const cerrar = () => {
    dialogo.current?.close()
    window.history.replaceState(null, '', window.location.pathname)
    onCerrar?.()
  }
  const [titulo, detalle] = pedido ? TEXTOS[pedido.estado] ?? TEXTOS.revision : ['Consultando tu pago…', '']

  return (
    <dialog ref={dialogo} onClose={cerrar} aria-labelledby="estado-pedido-titulo"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl border border-white/15 bg-carbon p-6 text-crema shadow-2xl backdrop:bg-black/70">
      <div className="flex items-start justify-between gap-3">
        <h2 id="estado-pedido-titulo" className="font-display text-3xl">{error ? 'No encontramos el pedido' : titulo}</h2>
        <button onClick={cerrar} aria-label="Cerrar" className="flex size-11 shrink-0 items-center justify-center rounded-full border border-white/15 hover:bg-white/10"><X size={18} aria-hidden /></button>
      </div>
      <div role="status" aria-live="polite">
        <p className="mt-2 text-sm text-crema/75">{error || detalle}</p>
        {pedido && (
          <div className="mt-4 rounded-xl border border-white/10 bg-humo/60 p-4 text-sm">
            {pedido.items.map((i) => <p key={i.nombre}>{i.cantidad} × {i.nombre}</p>)}
            <p className="mt-2 text-xl font-bold text-oro">{pesos(pedido.total)}</p>
          </div>
        )}
      </div>
      {pedido?.checkout_url && pedido.estado !== 'en_proceso' && (
        <a href={pedido.checkout_url} className="mt-4 flex min-h-11 items-center justify-center rounded-full bg-[#a7e5ff] text-sm font-bold text-humo">Completar el pago</a>
      )}
      <a href={linkWhatsApp(`Hola, consulto por mi pedido web ${id.slice(0, 8)}.`, marca.whatsapp)} target="_blank" rel="noreferrer"
        className="mt-3 flex min-h-11 items-center justify-center rounded-full border border-white/15 text-sm font-bold">Consultar por WhatsApp</a>
    </dialog>
  )
}
