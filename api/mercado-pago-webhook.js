import { createHmac, timingSafeEqual } from 'node:crypto'
import { basePedidos, pagosConfigurados, secretoMP, esOrdenMP, esReferencia, mercadoPago } from '../server/pedidos.js'
import { avisoConfigurado, avisarPedidoPagado } from '../server/avisoChatbot.js'
import { enviarComprobantePagado } from '../server/comprobanteEmail.js'
import { procesarEventosCRM } from '../server/crmOrders.js'

function firmaValida(req, id) {
  const requestId = req.headers['x-request-id']
  const signature = req.headers['x-signature']
  const secreto = (secretoMP() ?? '').trim()
  if (typeof signature !== 'string' || !secreto) {
    console.warn('[mp-webhook] firma', { paso: 'sin_signature_o_secreto' })
    return false
  }
  const partes = Object.fromEntries(signature.split(',').map((s) => s.trim().split('=', 2)))
  if (!/^\d{10,13}$/.test(partes.ts) || !/^[a-f0-9]{64}$/i.test(partes.v1)) {
    console.warn('[mp-webhook] firma', { paso: 'formato_signature' })
    return false
  }
  const recibida = Buffer.from(partes.v1, 'hex')
  const rid = typeof requestId === 'string' ? `request-id:${requestId};` : ''
  const variantes = {
    id_minuscula: `id:${id.toLowerCase()};${rid}ts:${partes.ts};`,
    id_original: `id:${id};${rid}ts:${partes.ts};`,
    id_minuscula_sin_rid: `id:${id.toLowerCase()};ts:${partes.ts};`,
    id_original_sin_rid: `id:${id};ts:${partes.ts};`,
  }
  for (const [nombre, manifiesto] of Object.entries(variantes)) {
    const esperado = createHmac('sha256', secreto).update(manifiesto).digest()
    if (timingSafeEqual(esperado, recibida)) {
      console.info('[mp-webhook] firma ok', { variante: nombre })
      return true
    }
  }
  console.warn('[mp-webhook] firma', { paso: 'ninguna_variante_coincide', largoSecreto: secreto.length })
  return false
}

function estadoConfirmado(orden, pedido) {
  if (orden.currency !== 'ARS' || Math.round(Number(orden.total_amount) * 100) !== pedido.total_centavos) return 'revision'
  if (orden.status === 'processed') {
    return orden.status_detail === 'accredited' && Math.round(Number(orden.total_paid_amount) * 100) === pedido.total_centavos
      ? 'pagado' : 'revision'
  }
  return { canceled: 'cancelado', failed: 'rechazado', refunded: 'reembolsado' }[orden.status] ?? 'pendiente'
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  if (!pagosConfigurados()) return res.status(503).end()
  if (req.body?.type && req.body.type !== 'order') return res.status(200).end()
  const id = req.query['data.id']
  if (!esOrdenMP(id) || !firmaValida(req, id)) return res.status(401).end()

  try {
    const orden = await mercadoPago(`/${id}`)
    if (orden.id !== id || !esReferencia(orden.external_reference)) return res.status(200).end()
    const fecha = new Date(orden.last_updated_date)
    if (Number.isNaN(+fecha)) return res.status(502).end()
    const db = basePedidos()
    const { data: pedido, error } = await db.from('pedidos_online').select('id,mp_id,total_centavos')
      .eq('id', orden.external_reference).maybeSingle()
    if (error) throw new Error(error.code)
    if (!pedido) return res.status(200).end()
    if (!pedido.mp_id) return res.status(503).end()
    if (pedido.mp_id !== id) return res.status(200).end()
    const actualizado = fecha.toISOString()
    const update = await db.from('pedidos_online')
      .update({ estado: estadoConfirmado(orden, pedido), mp_actualizado_en: actualizado })
      .eq('id', pedido.id).or(`mp_actualizado_en.is.null,mp_actualizado_en.lt.${actualizado}`)
    if (update.error) throw new Error(update.error.code)
    try {
      await procesarEventosCRM(db)
    } catch (error) {
      console.error('[crm-orders] outbox_processing_failed', error.message)
    }
    const avisos = await Promise.allSettled([
      avisoConfigurado() ? avisarPedidoPagado(db, pedido.id) : true,
      enviarComprobantePagado(db, pedido.id),
    ])
    for (const aviso of avisos) {
      if (aviso.status === 'rejected') console.error('[pedido-pagado]', aviso.reason.message)
    }
    if (avisos.some((aviso) => aviso.status === 'rejected' || !aviso.value)) return res.status(503).end()
    return res.status(200).end()
  } catch (error) {
    console.error('[mercado-pago-webhook]', error.message)
    return res.status(502).end()
  }
}
