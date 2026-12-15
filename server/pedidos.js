import { createClient } from '@supabase/supabase-js'
import { PRODUCTO_PRUEBA_PAGO } from '../src/data/venta.js'
import { esCarritoProductoPrueba } from '../src/lib/preciosCaja.js'

export const esReferencia = (id) => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)
export const esOrdenMP = (id) => typeof id === 'string' && /^[a-z0-9]{8,64}$/i.test(id)

const tokenMP = () => process.env.MERCADO_PAGO_ACCESS_TOKEN || process.env.MP_ACCESS_TOKEN
export const secretoMP = () => process.env.MERCADO_PAGO_WEBHOOK_SECRET || process.env.MP_WEBHOOK_SECRET
export const sitio = () => process.env.TIENDA_URL || process.env.SITIO_URL
const urlBase = () => process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL

export const pagosConfigurados = () => Boolean(
  tokenMP() && secretoMP() && process.env.SUPABASE_SERVICE_ROLE_KEY &&
  urlBase()?.startsWith('https://') && sitio()?.startsWith('https://'),
)

// Al pausar ventas, seguir procesando pagos ya iniciados.
export const compraHabilitada = () => pagosConfigurados() &&
  process.env.TIENDA_COBROS_HABILITADOS === 'true' &&
  (process.env.VITE_PAGOS_ONLINE ?? 'true') === 'true'

export const productoPruebaHabilitado = () => process.env.TIENDA_PRODUCTO_PRUEBA_HABILITADO === 'true'
export const checkoutHabilitado = () => compraHabilitada() ||
  (pagosConfigurados() && productoPruebaHabilitado())
export const lineaPedidoProductoPrueba = () => ({
  slug: PRODUCTO_PRUEBA_PAGO.slug,
  presentacion: PRODUCTO_PRUEBA_PAGO.presentacion,
  cantidad: 1,
  nombre: PRODUCTO_PRUEBA_PAGO.nombre,
  precioCentavos: PRODUCTO_PRUEBA_PAGO.precio * 100,
})
export function puedeProcesarPedido(items) {
  if (!pagosConfigurados()) return false
  const incluyePrueba = Array.isArray(items) && items.some((item) => item?.slug === PRODUCTO_PRUEBA_PAGO.slug)
  if (incluyePrueba) return productoPruebaHabilitado() && esCarritoProductoPrueba(items)
  return compraHabilitada()
}

export const basePedidos = () => createClient(urlBase(), process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const textoSeguroMP = (value) => typeof value === 'string'
  ? value
    .replace(/\bBearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/\b(?:APP_USR|TEST)-[A-Za-z0-9_-]+\b/g, '[redacted-token]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted-email]')
    .replace(/\b\d{8,}\b/g, '[redacted-number]')
    .slice(0, 240)
  : undefined

const codigoSeguroMP = (value) => {
  if (typeof value === 'number' && Number.isSafeInteger(value)) return value
  return textoSeguroMP(value)?.slice(0, 80)
}

function detalleErrorMP(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return ''
  const causes = Array.isArray(body.cause)
    ? body.cause.slice(0, 5).map((cause) => ({
      code: codigoSeguroMP(cause?.code),
      description: textoSeguroMP(cause?.description),
    }))
    : []
  const detalle = {
    error: textoSeguroMP(body.error),
    code: codigoSeguroMP(body.code),
    message: textoSeguroMP(body.message),
    causes: causes.filter((cause) => cause.code !== undefined || cause.description !== undefined),
  }
  const campos = Object.fromEntries(Object.entries(detalle).filter(([, value]) =>
    value !== undefined && (!Array.isArray(value) || value.length > 0)))
  return Object.keys(campos).length ? ` ${JSON.stringify(campos)}` : ''
}

export async function mercadoPago(path, { body, idempotencia } = {}) {
  const headers = { Authorization: `Bearer ${tokenMP()}`, Accept: 'application/json' }
  if (body) {
    headers['Content-Type'] = 'application/json'
    headers['X-Idempotency-Key'] = idempotencia
  }
  const respuesta = await fetch(`https://api.mercadopago.com/v1/orders${path}`, {
    method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  })
  const textoRespuesta = await respuesta.text()
  let respuestaJson
  if (textoRespuesta) {
    try {
      respuestaJson = JSON.parse(textoRespuesta)
    } catch {
      if (!respuesta.ok) throw new Error(`Mercado Pago HTTP ${respuesta.status} (respuesta no JSON)`)
      throw new Error(`Mercado Pago devolvió una respuesta inválida (HTTP ${respuesta.status})`)
    }
  }
  if (!respuesta.ok) {
    throw new Error(`Mercado Pago HTTP ${respuesta.status}${detalleErrorMP(respuestaJson)}`)
  }
  if (respuestaJson === undefined) throw new Error(`Mercado Pago devolvió una respuesta vacía (HTTP ${respuesta.status})`)
  return respuestaJson
}
