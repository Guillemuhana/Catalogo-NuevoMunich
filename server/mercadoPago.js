import crypto from 'node:crypto'

const API = 'https://api.mercadopago.com'

// Cliente mínimo de la API de Orders (Checkout Pro). Recibe fetch inyectable para las pruebas.
export function crearClienteMP({ accessToken, fetchImpl = fetch, timeoutMs = 10000 }) {
  if (!accessToken) throw new Error('Falta MP_ACCESS_TOKEN')

  async function llamar(ruta, { method = 'GET', body, idempotencia } = {}) {
    const headers = { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    if (idempotencia) headers['X-Idempotency-Key'] = idempotencia
    const r = await fetchImpl(`${API}${ruta}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    })
    const texto = await r.text()
    let datos = null
    try { datos = texto ? JSON.parse(texto) : null } catch { datos = { raw: texto.slice(0, 500) } }
    if (!r.ok) {
      const e = new Error(`Mercado Pago respondió ${r.status}`)
      e.status = r.status
      e.detalle = datos
      throw e
    }
    return datos
  }

  return {
    crearOrden: (cuerpo, idempotencia) => llamar('/v1/orders', { method: 'POST', body: cuerpo, idempotencia }),
    obtenerOrden: (id) => llamar(`/v1/orders/${encodeURIComponent(id)}`),
    // Sin body = reembolso total. Parcial: { transactions: [{ id, amount }] }
    reembolsar: (id, body, idempotencia) =>
      llamar(`/v1/orders/${encodeURIComponent(id)}/refund`, { method: 'POST', body: body ?? undefined, idempotencia }),
  }
}

// Validación del header x-signature, igual que WebhookSignatureValidator del SDK oficial (mercadopago v3.7).
export function firmaValida({ xSignature, xRequestId, dataId, secreto, toleranciaSeg = null, ahora = Date.now() }) {
  if (!xSignature || !secreto) return false
  let ts, v1
  for (const parte of String(xSignature).split(',')) {
    const i = parte.indexOf('=')
    if (i === -1) continue
    const k = parte.slice(0, i).trim().toLowerCase()
    const v = parte.slice(i + 1).trim()
    if (k === 'ts') ts = v
    else if (k === 'v1') v1 = v
  }
  if (!ts || !/^\d+$/.test(ts) || !v1) return false
  const partes = []
  if (dataId) partes.push(`id:${dataId}`)
  if (xRequestId) partes.push(`request-id:${xRequestId}`)
  partes.push(`ts:${ts}`)
  const esperado = crypto.createHmac('sha256', secreto).update(partes.join(';') + ';').digest('hex')
  if (Buffer.byteLength(esperado) !== Buffer.byteLength(v1)) return false
  if (!crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(v1))) return false
  // Sin tolerancia por defecto (igual que el SDK): los reintentos de MP pueden llegar horas después.
  // Reprocesar es inofensivo porque el estado se lee siempre de la API.
  return toleranciaSeg == null || Math.abs(ahora - Number(ts) * 1000) / 1000 <= toleranciaSeg
}

// Traduce el estado de la orden de Mercado Pago al estado interno del pedido.
export function estadoDesdeOrden(orden) {
  const s = orden?.status
  const d = orden?.status_detail
  if (s === 'processed') return d === 'partially_refunded' ? 'reembolsado_parcial' : 'aprobado'
  if (s === 'refunded') return 'reembolsado'
  if (s === 'failed') return 'rechazado'
  if (s === 'canceled' || s === 'cancelled' || s === 'expired') return 'cancelado'
  if (s === 'processing' || s === 'action_required') return 'en_proceso'
  if (s === 'created') return 'pendiente'
  return 'revision'
}
