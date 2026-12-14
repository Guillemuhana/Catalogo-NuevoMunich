import { motion, AnimatePresence } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Minus, Plus, X, Trash2, MessageCircle, MapPin } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { linkWhatsApp, mensajePedido } from '../lib/usePedido'
import { pesos, precioCaja, subtotalCaja } from '../lib/preciosCaja'
import { marca } from '../data/seed'
import ProductImage from './ProductImage'
import MercadoPagoDemo from './MercadoPagoDemo'
import PagarMercadoPago from './PagarMercadoPago'
import { pagosOnline } from '../lib/checkout'

const CLAVE = 'nm-cliente-v2'
const VACIO = { nombre: '', email: '', telefono: '', tipo: 'Consumidor final', razonSocial: '', cuit: '', entrega: 'Retiro en fábrica', direccion: '', localidad: '', horario: '', comentario: '' }
const leerCliente = () => {
  try {
    const viejo = localStorage.getItem('nm-cliente') || ''
    return { ...VACIO, nombre: viejo, ...JSON.parse(localStorage.getItem(CLAVE) || '{}'), comentario: '' }
  } catch { return { ...VACIO } }
}
const guardarCliente = (c) => {
  try { const { comentario: _c, ...resto } = c; localStorage.setItem(CLAVE, JSON.stringify(resto)) } catch { /* sin storage */ }
}

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
const telOk = (t) => t.replace(/\D/g, '').length >= 8

function validar(c) {
  const e = {}
  if (c.nombre.trim().length < 3) e.nombre = 'Ingresá tu nombre y apellido, al menos 3 caracteres.'
  if (c.email.trim() && !emailOk(c.email)) e.email = 'Revisá el email o dejalo vacío.'
  if (!telOk(c.telefono)) e.telefono = 'Ingresá el código de área y el número, al menos 8 dígitos.'
  if (c.tipo === 'Comercio' && c.razonSocial.trim().length < 2) e.razonSocial = 'Ingresá el nombre del comercio.'
  if (c.entrega === 'Delivery' && !c.direccion.trim()) e.direccion = 'Necesitamos la dirección para el delivery.'
  if (c.entrega === 'Delivery' && !c.localidad.trim()) e.localidad = 'Indicá la localidad o barrio.'
  return e
}

const campo = 'w-full rounded-xl border border-white/10 bg-humo/60 px-3.5 py-3 text-base text-crema outline-none transition placeholder:text-crema/35 focus:border-oro/60 md:text-sm'
const pasos = ['Pedido', 'Datos y entrega', 'Pago']

function Opciones({ valor, opciones, onCambio, etiqueta }) {
  return (
    <div className={`grid gap-2 ${opciones.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`} role="radiogroup" aria-label={etiqueta}>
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
  const [paso, setPaso] = useState(0)
  const cuerpo = useRef(null)

  const set = (k) => (e) => {
    const valor = typeof e === 'string' ? e : e.target.value
    setC((v) => ({ ...v, [k]: valor }))
    setErrores((v) => (v[k] ? { ...v, [k]: undefined } : v))
  }

  const [disponible, setDisponible] = useState(null)
  const [intento, setIntento] = useState(0)
  const titulo = useRef(null)
  const empresarial = items.some(i => i.surtidoCaja || i.modeloCaja)
  const soloCaja = items.length > 0 && !empresarial && items.every(i => i.deCaja)
  const importe = subtotalCaja(items)
  const delivery = c.entrega === 'Delivery'
  const prueba = import.meta.env.VITE_DEPLOY_ENV === 'preview'
  const motivo = empresarial ? 'Las cajas empresariales se cotizan por WhatsApp.'
    : !soloCaja ? 'Hay productos fuera de la caja. Coordiná el pedido completo por WhatsApp.'
    : importe === null ? 'No pudimos confirmar todos los precios. Volvé a cargar la página o consultanos por WhatsApp.'
    : !pagosOnline ? 'Esta versión solo permite simular el pago.'
    : disponible === false ? 'El pago online no está disponible en esta tienda. Tus datos están completos.'
    : ''

  useEffect(() => {
    if (!pagosOnline || !soloCaja) return
    const ctrl = new AbortController()
    const limite = setTimeout(() => { ctrl.abort(); setDisponible(false) }, 8000)
    fetch('/api/checkout', { signal: ctrl.signal, cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (!ctrl.signal.aborted) setDisponible(d?.habilitado === true) })
      .catch(() => { if (!ctrl.signal.aborted) setDisponible(false) })
      .finally(() => clearTimeout(limite))
    return () => { clearTimeout(limite); ctrl.abort() }
  }, [intento, soloCaja])

  useEffect(() => {
    cuerpo.current.scrollTop = 0
    titulo.current.focus({ preventScroll: true })
  }, [paso])

  const revisar = ev => {
    ev.preventDefault()
    const erroresActuales = validar(c)
    setErrores(erroresActuales)
    if (Object.keys(erroresActuales).length) {
      requestAnimationFrame(() => cuerpo.current?.querySelector('[aria-invalid="true"]')?.focus())
      return
    }
    guardarCliente(c)
    setPaso(2)
  }

  const entrada = (k, label, props = {}) => (
    <label className="block text-sm font-medium text-crema">
      {label}
      <input name={k} value={c[k]} onChange={set(k)} aria-invalid={!!errores[k]}
        aria-describedby={errores[k] ? 'error-' + k : undefined}
        className={campo + ' mt-1.5 aria-invalid:border-oro'} {...props} />
      {errores[k] && <span id={'error-' + k} role="alert" className="mt-1 block text-xs text-oro">{errores[k]}</span>}
    </label>
  )
  const principal = 'flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-oro px-4 text-sm font-bold text-humo hover:brightness-110'

  return (
    <motion.div className="fixed inset-0 z-50">
      <motion.div onClick={onCerrar} className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <motion.aside
        initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 260, damping: 32 }}
        data-lenis-prevent role="dialog" aria-modal="true" aria-label="Mi pedido"
        className="absolute top-0 right-0 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-carbon"
      >
        <header className="shrink-0 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            {paso > 0 && <button type="button" aria-label="Volver" onClick={() => setPaso(paso - 1)} className="p-2"><ArrowLeft size={20} /></button>}
            <h2 ref={titulo} tabIndex={-1} className="flex-1 font-display text-2xl outline-none">{['Mi pedido', 'Tus datos', 'Revisá tu pedido'][paso]}</h2>
            <button type="button" onClick={onCerrar} className="rounded-full border border-white/20 p-2" aria-label="Cerrar"><X size={18} /></button>
          </div>
          {!!total && <ol className="mt-3 flex justify-between gap-2">
            {pasos.map((nombre, n) => (
              <li key={nombre} aria-current={paso === n ? 'step' : undefined} className={'flex flex-1 items-center gap-1 whitespace-nowrap border-t-2 pt-2 text-xs ' + (paso >= n ? 'border-oro text-oro' : 'border-white/15 text-crema/60')}>
                {n < paso ? <Check size={14} /> : n + 1} {nombre}
              </li>
            ))}
          </ol>}
        </header>
        <div ref={cuerpo} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
          {!total ? (
            <div className="space-y-5 text-center"><p>Tu pedido está vacío.</p><button className={principal} onClick={onCaja}>Armá tu caja</button></div>
          ) : paso === 0 ? (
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
                        <p className="text-sm text-crema">{i.nombre}</p>
                        {i.presentacion && <p className="text-xs text-crema/45">{i.presentacion}</p>}
                        {i.modeloCaja && <p className="text-xs text-crema/75">{i.modeloCaja}</p>}
                        {i.surtidoCaja && <p className="mt-1 text-xs text-crema/75">{i.surtidoCaja.join(', ')}</p>}
                        {i.deCaja && precioCaja(i.slug) !== null && <p className="text-xs text-oro">{pesos(precioCaja(i.slug))} por unidad · {pesos(precioCaja(i.slug) * i.cantidad)}</p>}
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
              <button className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-oro/40 text-sm text-oro" onClick={onCaja}><Plus size={16}/>Sumar productos</button>
              <button onClick={vaciar} className="flex min-h-11 w-full items-center justify-center gap-2 text-xs text-crema/70"><Trash2 size={14}/>Vaciar pedido</button>
            </>
          ) : paso === 1 ? (
            <form id="datos-pedido" noValidate onSubmit={revisar} className="space-y-4">
              {entrada('nombre', 'Nombre y apellido', { autoComplete: 'name', required: true, maxLength: 80 })}
              {entrada('telefono', 'WhatsApp', { type: 'tel', autoComplete: 'tel', required: true, placeholder: 'Código de área y número', maxLength: 30 })}
              {entrada('email', 'Email para el comprobante (opcional)', { type: 'email', autoComplete: 'email', maxLength: 120 })}
              <p className="pt-2 text-[11px] tracking-[.3em] text-crema/80 uppercase">Tipo de cliente</p>
              <Opciones valor={c.tipo} opciones={['Consumidor final', 'Comercio']} onCambio={set('tipo')} etiqueta="Tipo de cliente" />
              {c.tipo === 'Comercio' && (
                <div className="grid grid-cols-1 gap-2">
                  {entrada("razonSocial", "Nombre del comercio")}
                  {entrada("cuit", "CUIT (opcional)", { inputMode: "numeric" })}
                </div>
              )}

              <p className="pt-2 text-[11px] tracking-[.3em] text-crema/80 uppercase">Entrega</p>
              <Opciones valor={c.entrega} opciones={['Retiro en local', 'Retiro en fábrica', 'Delivery']} onCambio={set('entrega')} etiqueta="Forma de entrega" />
              {c.entrega === 'Retiro en fábrica' && (
                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(marca.fabrica)}`} target="_blank" rel="noreferrer"
                  className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-humo/60 p-3.5 text-sm leading-snug text-crema/85">
                  <MapPin size={18} className="mt-0.5 shrink-0 text-oro" />
                  <span>{marca.fabrica}<span className="mt-1 block font-bold text-oro">Ver en el mapa</span></span>
                </a>
              )}
              {c.entrega === 'Delivery' && (
                <>
                  {entrada("direccion", "Dirección de entrega")}
                  {entrada("localidad", "Barrio o localidad")}
                </>
              )}
              <details className="rounded-xl border border-white/10 p-3">
                <summary className="cursor-pointer text-sm">Horario y comentarios (opcional)</summary>
                <select value={c.horario} onChange={set('horario')} aria-label="Horario preferido" className={campo + ' mt-3'}>
                  <option value="">Sin preferencia</option>
                  <option>Mañana (8 a 12 h)</option><option>Tarde (14 a 18 h)</option>
                </select>
                <textarea value={c.comentario} onChange={set('comentario')} maxLength={400} rows={2} placeholder="Comentarios" aria-label="Comentarios" className={campo + ' mt-2'} />
              </details>
            </form>
          ) : (
            <div className="space-y-5 text-sm">
              {prueba && <p className="rounded-xl bg-oro/10 p-3 text-oro">Tienda de prueba · Usá solo una tarjeta de prueba.</p>}
              <section className="space-y-1 rounded-2xl border border-white/10 bg-roble/40 p-4 break-words">
                <button onClick={() => setPaso(1)} className="float-right text-oro underline">Editar datos</button>
                <p className="font-bold">{c.nombre}</p><p>{c.telefono}</p><p>{c.email}</p>
                {c.tipo === 'Comercio' && <p>{c.razonSocial} {c.cuit}</p>}
                <p className="mt-3 font-bold">{c.entrega}</p>
                <p>{delivery ? [c.direccion, c.localidad].join(', ') : c.entrega === 'Retiro en fábrica' ? marca.fabrica : ''}</p>
                <p>{c.horario}</p><p>{c.comentario}</p>
              </section>
              <button onClick={() => setPaso(0)} className="text-oro underline">Editar productos</button>
              <ul className="divide-y divide-white/10">{items.map(i => (
                <li key={i.id} className="flex justify-between gap-2 py-2">
                  <span>{i.cantidad} × {i.nombre}<small className="block text-crema/70">{i.presentacion}</small></span>
                  {i.deCaja && precioCaja(i.slug) !== null && <strong>{pesos(precioCaja(i.slug) * i.cantidad)}</strong>}
                </li>
              ))}</ul>
              {delivery && <p>El envío se coordina por WhatsApp. El total incluye solo los productos.</p>}
              {!motivo && disponible && <p className="text-crema/75">Vas a elegir cómo pagar en Mercado Pago. Al volver, verás el estado de tu pedido.</p>}
            </div>
          )}
        </div>
        {!!total && (
          <footer className="max-h-[48dvh] shrink-0 space-y-3 overflow-y-auto border-t border-white/10 bg-carbon p-5">
            <div className="flex items-center justify-between gap-2 text-sm" aria-live="polite">
              <span>{total} {total === 1 ? 'unidad' : 'unidades'} · {soloCaja ? 'Total' : 'Presupuesto'}</span>
              <strong className="text-xl text-oro">{soloCaja ? pesos(importe) : 'A consultar'}</strong>
            </div>
            {paso === 0 ? (
              <button className={principal} onClick={() => setPaso(1)}>Continuar con mis datos <ArrowRight size={18}/></button>
            ) : paso === 1 ? (
              <button className={principal} form="datos-pedido" type="submit">Revisar pedido <ArrowRight size={18}/></button>
            ) : (
              <>
                {motivo ? <p role="status" className="text-sm text-oro">{motivo} {soloCaja && disponible === false && <button className="underline" onClick={() => { setDisponible(null); setIntento(v => v + 1) }}>Reintentar</button>}</p>
                  : disponible === null ? <p role="status">Verificando Mercado Pago…</p>
                  : <PagarMercadoPago items={items} cliente={c} importe={importe} />}
                {!pagosOnline && soloCaja && <MercadoPagoDemo concepto="Caja armada Nuevo Munich" importe={importe} alcance="Solo productos de la caja." />}
                <a href={linkWhatsApp(mensajePedido(items, c), marca.whatsappBot)} target="_blank" rel="noreferrer"
                  className={'flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-bold ' + (motivo ? 'bg-[#25D366] text-humo' : 'text-crema/80 underline')}>
                  <MessageCircle size={17}/>Enviar pedido por WhatsApp
                </a>
              </>
            )}
          </footer>
        )}
      </motion.aside>
    </motion.div>
  )
}
