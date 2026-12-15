import { CheckCircle2, CircleAlert, CircleX, Clock3, MailCheck, RefreshCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { pesos } from '../lib/preciosCaja'
import { marca } from '../data/seed'

const mensajes = {
  pendiente: {
    titulo: 'Estamos confirmando tu pago',
    detalle: 'Mercado Pago todavía está procesando la operación. No vuelvas a pagar; actualizaremos este estado automáticamente.',
    Icono: Clock3,
  },
  pagado: {
    titulo: '¡Pago confirmado!',
    detalle: 'Mercado Pago acreditó tu pago. Gracias por elegir Nuevo Munich.',
    Icono: CheckCircle2,
  },
  rechazado: {
    titulo: 'Pago rechazado',
    detalle: 'Mercado Pago no pudo aprobar la operación. Si necesitás ayuda, escribinos antes de iniciar otro pago.',
    Icono: CircleX,
  },
  cancelado: {
    titulo: 'Pago cancelado',
    detalle: 'La operación fue cancelada. Si no reconocés esta acción, contactanos.',
    Icono: CircleX,
  },
  reembolsado: {
    titulo: 'Pago reembolsado',
    detalle: 'Mercado Pago registró la devolución de este pedido.',
    Icono: CircleAlert,
  },
  revision: {
    titulo: 'Pedido en revisión',
    detalle: 'El equipo de Nuevo Munich está verificando el pago. No vuelvas a pagar; te contactaremos si hace falta.',
    Icono: CircleAlert,
  },
}

export default function EstadoPedido({ referencia, onVolver, onConfirmado }) {
  const [pedidoEstado, setPedidoEstado] = useState({ clave: '', pedido: null })
  const [errorEstado, setErrorEstado] = useState({ clave: '', mensaje: '' })
  const [sondeoEstado, setSondeoEstado] = useState({ clave: '', activo: true })
  const [consulta, setConsulta] = useState(0)
  const confirmado = useRef(false)
  const temporizador = useRef(null)
  const claveConsulta = `${referencia}:${consulta}`
  const pedido = pedidoEstado.clave === claveConsulta ? pedidoEstado.pedido : null
  const error = errorEstado.clave === claveConsulta ? errorEstado.mensaje : ''
  const autoActualizando = sondeoEstado.clave === claveConsulta ? sondeoEstado.activo : true

  useEffect(() => {
    const ctrl = new AbortController()
    const maxIntentos = 24

    async function cargar(intentos) {
      const siguienteIntento = intentos + 1
      try {
        const r = await fetch(`/api/checkout?pedido=${encodeURIComponent(referencia)}`, { signal: ctrl.signal })
        const datos = await r.json()
        if (!r.ok) throw new Error(datos.error || 'No pudimos consultar tu pedido.')
        if (ctrl.signal.aborted) return
        setPedidoEstado({ clave: claveConsulta, pedido: datos })
        setErrorEstado({ clave: claveConsulta, mensaje: '' })
        if (datos.estado === 'pagado' && confirmado.current !== referencia) {
          confirmado.current = referencia
          Promise.resolve().then(() => onConfirmado(referencia)).catch(() => {
            if (!ctrl.signal.aborted) {
              setErrorEstado({
                clave: claveConsulta,
                mensaje: 'El pago está confirmado, pero no pudimos actualizar el carrito guardado.',
              })
            }
          })
        }
        const esperandoPago = datos.estado === 'pendiente'
        const esperandoComprobante = datos.estado === 'pagado' && !datos.comprobanteEnviado
        if ((esperandoPago || esperandoComprobante) && siguienteIntento < maxIntentos) {
          temporizador.current = setTimeout(() => cargar(siguienteIntento), 5000)
        } else {
          setSondeoEstado({ clave: claveConsulta, activo: false })
        }
      } catch (e) {
        if (ctrl.signal.aborted) return
        setErrorEstado({ clave: claveConsulta, mensaje: e.message || 'No pudimos consultar tu pedido.' })
        if (siguienteIntento < maxIntentos) {
          temporizador.current = setTimeout(() => cargar(siguienteIntento), 5000)
        }
        else setSondeoEstado({ clave: claveConsulta, activo: false })
      }
    }

    cargar(0)
    return () => {
      clearTimeout(temporizador.current)
      ctrl.abort()
    }
  }, [claveConsulta, referencia, onConfirmado])

  const { titulo, detalle, Icono } = mensajes[pedido?.estado] ?? {
    titulo: 'Estamos consultando tu pedido',
    detalle: 'Estamos verificando la información de tu compra.',
    Icono: Clock3,
  }
  const esperandoComprobante = pedido?.estado === 'pagado' && !pedido.comprobanteEnviado
  const whatsapp = `https://wa.me/${marca.whatsappBot}?text=${encodeURIComponent(`Hola, quiero consultar el pedido ${referencia} de Nuevo Munich.`)}`

  return (
    <section className="mx-auto min-h-[65svh] max-w-2xl px-5 pt-28 pb-12">
      <header className="mb-7 flex flex-col items-center text-center">
        <img src={`/${marca.logo}`} alt="Nuevo Munich" className="mb-4 h-14 w-auto object-contain" />
        <p className="text-xs font-bold tracking-[.25em] text-oro uppercase">Seguimiento de compra</p>
      </header>

      <div role="status" aria-live="polite" className="rounded-3xl border border-white/10 bg-carbon/80 p-6 text-center shadow-xl sm:p-9">
        <span className={`mx-auto mb-5 grid size-16 place-items-center rounded-full ${pedido?.estado === 'pagado' ? 'bg-oro/15 text-oro' : 'bg-white/5 text-crema'}`}>
          <Icono size={32} aria-hidden="true" />
        </span>
        <h1 className="font-display text-3xl text-crema sm:text-4xl">{titulo}</h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-crema/75">{detalle}</p>

        <div className="mx-auto mt-6 grid max-w-md gap-3 rounded-2xl border border-white/10 bg-black/15 p-4 text-left sm:grid-cols-2">
          <div className="min-w-0">
            <p className="text-xs text-crema/50">Número de pedido</p>
            <p className="mt-1 break-all text-sm font-bold text-crema">{referencia}</p>
          </div>
          {pedido && (
            <div className="sm:text-right">
              <p className="text-xs text-crema/50">Total</p>
              <p className="mt-1 text-lg font-bold text-oro">{pesos(pedido.total)}</p>
            </div>
          )}
        </div>

        {pedido?.estado === 'pendiente' && (
          <p className="mt-5 rounded-xl border border-oro/25 bg-oro/5 p-3 text-sm text-oro">
            No realices otro pago mientras Mercado Pago confirma esta operación.
          </p>
        )}
        {pedido?.estado === 'pagado' && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-4 text-left">
            <MailCheck size={20} className="mt-0.5 shrink-0 text-oro" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-crema/80">
              {pedido.comprobanteEnviado
                ? 'Enviamos el comprobante de compra al correo que ingresaste.'
                : 'Tu pago está confirmado. Estamos preparando el comprobante para el correo de tu compra.'}
            </p>
          </div>
        )}
        {error && <p className="mt-4 text-sm text-oro">{error}</p>}
        {!pedido && !error && <p className="mt-4 text-sm text-crema/65">Consultando el estado de Mercado Pago…</p>}
        {autoActualizando && (pedido?.estado === 'pendiente' || esperandoComprobante) && (
          <p className="mt-4 text-xs text-crema/50">Actualizaremos esta página automáticamente.</p>
        )}
        {!autoActualizando && esperandoComprobante && (
          <p className="mt-4 text-sm text-crema/65">Si no recibís el comprobante, escribinos por WhatsApp. No necesitás volver a pagar.</p>
        )}
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {(error || pedido?.estado === 'pendiente' || esperandoComprobante) && (
          <button type="button" onClick={() => setConsulta((n) => n + 1)}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-oro px-5 py-3 font-bold text-oro transition hover:bg-oro/10">
            <RefreshCw size={16} aria-hidden="true" /> Actualizar estado
          </button>
        )}
        {esperandoComprobante && !autoActualizando && (
          <a href={whatsapp} target="_blank" rel="noreferrer"
            className="inline-flex min-h-12 items-center rounded-full border border-white/15 px-5 py-3 font-bold text-crema transition hover:bg-white/5">
            Consultar por WhatsApp
          </a>
        )}
        <button type="button" onClick={() => onVolver(pedido?.estado)}
          className="min-h-12 rounded-full bg-oro px-5 py-3 font-bold text-humo transition hover:brightness-110">
          Volver al catálogo
        </button>
      </div>
    </section>
  )
}
