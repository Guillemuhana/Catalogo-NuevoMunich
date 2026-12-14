import { useState } from 'react'
import { iniciarPago } from '../lib/checkout'
import { pesos } from '../lib/preciosCaja'

export default function PagarMercadoPago({ items, cliente, importe }) {
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')

  const pagar = async () => {
    setCargando(true)
    setError('')
    try {
      const { checkout_url } = await iniciarPago(items, cliente)
      window.location.assign(checkout_url)
    } catch (e) {
      setError(e instanceof TypeError ? 'No pudimos conectar. Revisá tu conexión y volvé a intentar.' : e.message)
      setCargando(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" onClick={pagar} disabled={cargando} aria-busy={cargando}
        className="flex w-full min-h-14 items-center justify-center gap-2 rounded-full bg-[#a7e5ff] px-5 py-2 text-sm font-bold text-humo transition hover:bg-[#c9f0ff] disabled:cursor-wait disabled:opacity-70">
        <img src="/img/marca/mercado-pago.svg" alt="" width="26" height="26" />
        {cargando ? 'Abriendo Mercado Pago…' : `Pagar ${pesos(importe)} con Mercado Pago`}
      </button>
      <div role="status" aria-live="polite">{error && <p className="text-center text-xs text-oro">{error}</p>}</div>
    </div>
  )
}
