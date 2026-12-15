import { motion, AnimatePresence } from 'motion/react'
import { Minus, Plus, X, Trash2, MapPin } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { consultarEntrega, linkWhatsApp } from '../lib/usePedido'
import { MINIMO_COMPRA, pesos, plazoEntrega, precioCaja, subtotalCaja, esCarritoProductoPrueba } from '../lib/preciosCaja'
import { mostrarPresentacion } from '../lib/presentaciones'
import { PRODUCTO_PRUEBA_PAGO, ZONAS_ENTREGA } from '../data/venta'
import { marca } from '../data/seed'
import ProductImage from './ProductImage'
import { guardarIntento, huellaCheckout, leerIntento } from '../lib/checkout'

const CLAVE = 'nm-cliente-v2'
const VACIO = { nombre: '', email: '', telefono: '', entrega: 'Retiro en fábrica', direccion: '', localidad: '', codigoPostal: '', horario: '', comentario: '' }
const leerCliente = () => {
  try {
    const viejo = localStorage.getItem('nm-cliente') || ''
    const { tipo: _tipo, razonSocial: _razonSocial, cuit: _cuit, ...guardado } = JSON.parse(localStorage.getItem(CLAVE) || '{}')
    const c = { ...VACIO, nombre: viejo, ...guardado, comentario: '' }
    if (c.entrega === 'Retiro en local') c.entrega = VACIO.entrega
    return c
  } catch { return { ...VACIO } }
}
const guardarCliente = (c) => {
  try { const { comentario: _c, ...resto } = c; localStorage.setItem(CLAVE, JSON.stringify(resto)) } catch { /* sin storage */ }
}

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
const telOk = (t) => t.replace(/\D/g, '').length >= 8

function validar(c) {
  const e = {}
  if (c.nombre.trim().length < 3) e.nombre = 'Ingresá tu nombre y apellido.'
  if (c.email.trim() && !emailOk(c.email)) e.email = 'Ingresá un email válido.'
  if (!telOk(c.telefono)) e.telefono = 'Ingresá un WhatsApp con código de área.'
  if (c.entrega === 'Delivery' && !c.direccion.trim()) e.direccion = 'Necesitamos la dirección para el delivery.'
  if (c.entrega === 'Delivery' && !c.localidad.trim()) e.localidad = 'Indicá la localidad o barrio.'
  if (c.entrega === 'Delivery' && !/^(?:\d{4}|[a-z]\d{4}[a-z]{3})$/i.test(c.codigoPostal.trim())) e.codigoPostal = 'Ingresá un código postal de 4 dígitos o un CPA completo.'
  return e
}

const campo = 'w-full rounded-xl border border-white/10 bg-humo/60 px-3.5 py-3 text-base text-crema outline-none transition placeholder:text-crema/35 focus:border-oro/60 md:text-sm'
const Aviso = ({ children }) => (children ? <p className="mt-1 text-xs text-oro">{children}</p> : null)

function Opciones({ valor, opciones, onCambio, etiqueta }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button key={o} type="button" role="radio" aria-checked={valor === o} onClick={() => onCambio(o)}
          className={`min-h-12 rounded-xl border px-1.5 py-1 text-sm leading-tight transition ${valor === o ? 'border-oro bg-oro font-bold text-humo' : 'border-white/10 text-crema/75 hover:border-crema/40'}`}>{o}</button>
      ))}
    </div>
  )
}

export default function PedidoDrawer({ pedido, onCaja, onCerrar }) {
  const { items, cambiar, vaciar, total } = pedido
  const [c, setC] = useState(leerCliente)
  const [errores, setErrores] = useState({})
  const cuerpo = useRef(null)
  const [pagoHabilitado, setPagoHabilitado] = useState(null)
  const [productoPruebaHabilitado, setProductoPruebaHabilitado] = useState(false)
  const [intento, setIntento] = useState(0)
  const [pagando, setPagando] = useState(false)
  const [errorPago, setErrorPago] = useState('')
  const iniciando = useRef(false)

  useEffect(() => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => {
      ctrl.abort()
      setPagoHabilitado(false)
      setProductoPruebaHabilitado(false)
    }, 8000)
    fetch('/api/checkout', { signal: ctrl.signal })
      .then((r) => r.ok ? r.json() : null)
      .then((r) => {
        if (!ctrl.signal.aborted) {
          setPagoHabilitado(r?.habilitado === true)
          setProductoPruebaHabilitado(r?.productoPruebaHabilitado === true)
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          setPagoHabilitado(false)
          setProductoPruebaHabilitado(false)
        }
      })
      .finally(() => clearTimeout(timer))
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [intento])


  const set = (k) => (e) => {
    setC((v) => ({ ...v, [k]: typeof e === 'string' ? e : e.target.value }))
    setErrores((v) => (v[k] ? { ...v, [k]: undefined } : v))
  }

  const importe = items.length > 0 ? subtotalCaja(items) : null
  const carritoPrueba = esCarritoProductoPrueba(items)
  const incluyeProductoPrueba = items.some((item) => item.slug === PRODUCTO_PRUEBA_PAGO.slug)
  const falta = importe === null || (carritoPrueba && productoPruebaHabilitado)
    ? 0
    : Math.max(0, MINIMO_COMPRA - importe)
  const plazo = c.entrega === 'Delivery' ? plazoEntrega(c.codigoPostal) : null
  const entregaHabilitada = c.entrega === 'Retiro en fábrica' || Boolean(plazo)
  const puedePagar = pagoHabilitado && importe !== null && falta === 0 && entregaHabilitada &&
    (!incluyeProductoPrueba || (productoPruebaHabilitado && carritoPrueba))

  async function pagar() {
    if (iniciando.current || !puedePagar) return
    const e = validar(c)
    if (!c.email.trim()) e.email = 'Ingresá tu email para pagar con Mercado Pago.'
    setErrores(e)
    if (Object.keys(e).length) {
      setTimeout(() => cuerpo.current?.querySelector('[data-error="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0)
      return
    }
    iniciando.current = true
    setPagando(true)
    setErrorPago('')
    try {
      const lineas = items.map(({ slug, presentacion, cantidad }) => ({ slug, presentacion: presentacion ?? '', cantidad }))
      const datos = { items: lineas, cliente: c }
      const huella = await huellaCheckout(datos)
      const anterior = leerIntento()
      const referencia = anterior?.huella === huella ? anterior.referencia : crypto.randomUUID()
      guardarIntento({ referencia, huella, carrito: await huellaCheckout(items) })
      const r = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...datos, referencia }),
      })
      const respuesta = await r.json()
      if (!r.ok) throw new Error(respuesta.error)
      guardarCliente(c)
      window.location.assign(respuesta.checkoutUrl)
    } catch (e) {
      setErrorPago(e.message || 'No pudimos abrir Mercado Pago.')
      iniciando.current = false
      setPagando(false)
    }
  }

  return (
    <motion.div className="fixed inset-0 z-50">
      <motion.div onClick={onCerrar} className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.aside
        initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 260, damping: 32 }}
        data-lenis-prevent
        className="absolute top-0 right-0 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-carbon"
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/5 p-6">
          <div className="min-w-0">
            <h2 className="truncate font-display text-3xl">Mi pedido</h2>
            <p className="text-xs text-crema/50">{total} {total === 1 ? 'unidad' : 'unidades'}</p>
          </div>
          <button onClick={onCerrar} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 transition hover:rotate-90 hover:bg-munich" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div ref={cuerpo} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <span className="font-display text-6xl text-outline">vacío</span>
              <button type="button" onClick={onCaja} className="mt-4 rounded-full bg-oro px-5 py-3 text-sm font-bold text-humo">Armá tu caja</button>
            </div>
          ) : (
            <>
              <ul className="space-y-3">
                <AnimatePresence initial={false}>
                  {items.map((i) => (
                    <motion.li key={i.id} layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30, height: 0 }}
                      className="flex items-center gap-4 rounded-2xl border border-white/5 bg-roble/50 p-3">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
                        <ProductImage producto={i} mini />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm text-crema ${i.surtidoCaja ? '' : 'truncate'}`}>{i.nombre}</p>
                        {i.presentacion && <p className="text-xs text-crema/45">{mostrarPresentacion(i.presentacion)}</p>}
                        {i.modeloCaja && <p className="text-xs text-crema/75">{i.modeloCaja}</p>}
                        {i.surtidoCaja && <p className="mt-1 text-xs text-crema/75">{i.surtidoCaja.join(', ')}</p>}
                        {precioCaja(i.slug, i.presentacion) === null && !i.surtidoCaja && !i.modeloCaja && <p className="text-xs text-oro">Precio a consultar</p>}
                        {precioCaja(i.slug, i.presentacion) !== null && <p className="text-xs text-oro">{pesos(precioCaja(i.slug, i.presentacion))} por unidad · {pesos(precioCaja(i.slug, i.presentacion) * i.cantidad)}</p>}
                      </div>
                      <div className="flex items-center rounded-full border border-white/10">
                        <button onClick={() => cambiar(i.id, -1)} className="flex h-8 w-8 items-center justify-center text-crema/60 hover:text-crema" aria-label="Menos"><Minus size={13} /></button>
                        <span className="w-5 text-center text-sm">{i.cantidad}</span>
                        <button onClick={() => cambiar(i.id, 1)} className="flex h-8 w-8 items-center justify-center text-crema/60 hover:text-crema" aria-label="Más"><Plus size={13} /></button>
                      </div>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>

              <div className="mt-6 space-y-3 border-t border-white/5 pt-6">
                <p className="text-[11px] tracking-[.3em] text-crema/50 uppercase">Tus datos</p>
                <div data-error={!!errores.nombre}>
                  <input value={c.nombre} onChange={set('nombre')} placeholder="Nombre y apellido" aria-label="Nombre y apellido" autoComplete="name" className={campo} />
                  <Aviso>{errores.nombre}</Aviso>
                </div>
                <div data-error={!!errores.telefono}>
                  <input value={c.telefono} onChange={set('telefono')} type="tel" inputMode="tel" placeholder="WhatsApp · ej. 351 555-1234" aria-label="WhatsApp" autoComplete="tel" className={campo} />
                  <Aviso>{errores.telefono}</Aviso>
                </div>
                <div data-error={!!errores.email}>
                  <input value={c.email} onChange={set('email')} type="email" inputMode="email" placeholder="Email para el pago" aria-label="Email" autoComplete="email" className={campo} />
                  <Aviso>{errores.email}</Aviso>
                </div>

                <p className="pt-2 text-[11px] tracking-[.3em] text-crema/50 uppercase">Entrega</p>
                <Opciones valor={c.entrega} opciones={['Retiro en fábrica', 'Delivery']} onCambio={set('entrega')} etiqueta="Forma de entrega" />
                {c.entrega === 'Retiro en fábrica' && (
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(marca.fabrica)}`} target="_blank" rel="noreferrer"
                    className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-humo/60 p-3.5 text-sm leading-snug text-crema/85">
                    <MapPin size={18} className="mt-0.5 shrink-0 text-oro" />
                    <span>Retiro a convenir · {marca.fabrica}<span className="mt-1 block font-bold text-oro">Ver en el mapa</span></span>
                  </a>
                )}
                {c.entrega === 'Delivery' && (
                  <>
                    <div className="space-y-1 text-sm text-crema/85">
                      <p className="font-bold text-oro">Envío gratis</p>
                      <p>Plazos estimados de entrega</p>
                      <ul className="space-y-1">
                        {ZONAS_ENTREGA.map(({ zona, plazo, codigosPostales }) => (
                          <li key={zona}>
                            {zona} · {plazo}
                            {codigosPostales && <span className="block text-xs text-crema/55">CP {codigosPostales}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div data-error={!!errores.codigoPostal}>
                      <input value={c.codigoPostal} onChange={set('codigoPostal')} placeholder="Código postal" aria-label="Código postal" autoComplete="postal-code" className={campo} />
                      <Aviso>{errores.codigoPostal}</Aviso>
                    </div>
                    {plazo && <p className="text-sm text-oro">Plazo estimado · {plazo}</p>}
                    <a href={consultarEntrega(c.codigoPostal, c.localidad)} target="_blank" rel="noreferrer" className="inline-block py-2 text-sm font-bold text-oro underline underline-offset-4">Consultar zonas de entrega y plazos</a>
                    <div data-error={!!errores.direccion}>
                      <input value={c.direccion} onChange={set('direccion')} placeholder="Dirección (calle y número)" aria-label="Dirección de entrega" autoComplete="street-address" className={campo} />
                      <Aviso>{errores.direccion}</Aviso>
                    </div>
                    <div data-error={!!errores.localidad}>
                      <input value={c.localidad} onChange={set('localidad')} placeholder="Barrio / localidad" aria-label="Barrio o localidad" autoComplete="address-level2" className={campo} />
                      <Aviso>{errores.localidad}</Aviso>
                    </div>
                  </>
                )}
                <select value={c.horario} onChange={set('horario')} aria-label="Horario preferido" className={`${campo} ${c.horario ? '' : 'text-crema/35'}`}>
                  <option value="">Horario preferido (opcional)</option>
                  <option value="Mañana (8 a 12 h)">Mañana (8 a 12 h)</option>
                  <option value="Tarde (14 a 18 h)">Tarde (14 a 18 h)</option>
                  <option value="Cualquier horario">Cualquier horario</option>
                </select>
                <textarea value={c.comentario} onChange={set('comentario')} rows={2} placeholder="Comentarios (opcional)" aria-label="Comentarios" className={`${campo} resize-none`} />
              </div>
            </>
          )}
        </div>

        {items.length > 0 && (
          <div className="max-h-[52dvh] shrink-0 space-y-2 overflow-y-auto border-t border-white/5 px-5 py-3">
            <div className="space-y-2 pb-2">
              {importe === null
                ? <p className="text-xs text-crema/75">Pedí una cotización por WhatsApp para los productos sin precio.</p>
                : <p className="text-sm text-crema/85" aria-live="polite">Total a pagar {pesos(importe)}</p>}
              {falta > 0 && (
                <div role="alert" className="rounded-xl border border-oro/40 bg-oro/10 px-3 py-2 text-sm text-oro">
                  <p className="font-bold">Compra mínima de {pesos(MINIMO_COMPRA)}</p>
                  <p>Te faltan {pesos(falta)} para confirmar el pedido.</p>
                </div>
              )}
            </div>
            {falta > 0 && (
              <button type="button" onClick={onCaja} className="flex h-14 w-full items-center justify-center rounded-full bg-oro text-sm font-bold text-humo">Sumar productos a la caja</button>
            )}
            {importe !== null && !entregaHabilitada && <p className="text-xs text-oro">Para pagar online, elegí retiro en fábrica o ingresá un código postal con cobertura confirmada.</p>}
            {importe !== null && !falta && entregaHabilitada && pagoHabilitado === false && (
              <p role="status" className="text-xs text-oro">Pago online no disponible. Tu pedido sigue guardado.{' '}
                <button type="button" className="underline" onClick={() => { setPagoHabilitado(null); setIntento(n => n + 1) }}>Reintentar</button>
              </p>
            )}
            <button type="button" onClick={pagar} disabled={pagando || !puedePagar}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#a7e5ff] px-4 text-sm font-bold text-humo transition hover:bg-[#c9f0ff] disabled:opacity-60">
              <img src="/img/marca/mercado-pago.svg" alt="" width="26" height="26" />
              {pagando ? 'Abriendo Mercado Pago...' : pagoHabilitado === null ? 'Verificando Mercado Pago...' : 'Pagar con Mercado Pago'}
            </button>
            {errorPago && <p role="alert" className="text-sm text-oro">{errorPago}</p>}
            {!falta && (!puedePagar || errorPago) && !pagando && pagoHabilitado !== null && (
              <a className="block py-2 text-center text-sm font-bold text-oro underline" target="_blank" rel="noopener noreferrer"
                href={linkWhatsApp(['Hola, quiero consultar por este pedido de Nuevo Munich:', ...items.map(i =>
                  [i.cantidad + ' - ' + i.nombre, i.presentacion, i.modeloCaja, i.surtidoCaja?.join(', ')].filter(Boolean).join(' - ')
                ), c.entrega].join('\n'))}>Consultar pedido por WhatsApp</a>
            )}
            <button onClick={vaciar} disabled={pagando} className="flex min-h-11 w-full items-center justify-center gap-2 text-xs text-crema/50 transition hover:text-munich">
              <Trash2 size={13} /> Vaciar pedido
            </button>
          </div>
        )}
      </motion.aside>
    </motion.div>
  )
}
