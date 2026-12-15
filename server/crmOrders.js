import { createHmac } from 'node:crypto'
import { mostrarPresentacion } from '../src/lib/presentaciones.js'

const money = (centavos) => Number((centavos / 100).toFixed(2))

function configuracion() {
  const rawUrl = process.env.CRM_ORDERS_WEBHOOK_URL
  const secret = process.env.CRM_ORDERS_WEBHOOK_SECRET
  if (!rawUrl && !secret) return null
  if (!rawUrl || !secret) throw new Error('crm_webhook_configuration_incomplete')

  let url
  try {
    url = new URL(rawUrl)
  } catch {
    throw new Error('crm_webhook_url_invalid')
  }
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('crm_webhook_url_invalid')
  }
  return { url: url.href, secret }
}

function paymentStatus(status) {
  return {
    pagado: 'approved',
    pendiente: 'pending',
    rechazado: 'rejected',
    cancelado: 'cancelled',
    reembolsado: 'refunded',
    revision: 'review',
  }[status] ?? 'unknown'
}

export function crearEventoCRM(event) {
  const pedido = event.snapshot
  const cliente = pedido.cliente ?? {}
  let subtotalCentavos = 0
  const items = (Array.isArray(pedido.items) ? pedido.items : []).map((item) => {
    const cantidad = Number(item.cantidad)
    const unitarioCentavos = Number(item.precioCentavos)
    if (!Number.isSafeInteger(cantidad) || cantidad <= 0 ||
        !Number.isSafeInteger(unitarioCentavos) || unitarioCentavos < 0) {
      throw new Error('crm_order_items_invalid')
    }
    subtotalCentavos += cantidad * unitarioCentavos
    const presentacion = mostrarPresentacion(item.presentacion ?? '')
    return {
      product_id: item.slug ?? null,
      description: [item.nombre, presentacion].filter(Boolean).join(' · '),
      quantity: cantidad,
      unit_price: money(unitarioCentavos),
      line_total: money(unitarioCentavos * cantidad),
    }
  })

  const entrega = cliente.entrega === 'Delivery'
    ? {
        type: 'delivery',
        address: {
          street: cliente.direccion ?? null,
          locality: cliente.localidad ?? null,
          postal_code: cliente.codigoPostal ?? null,
        },
        preferred_time: cliente.horario ?? null,
      }
    : { type: cliente.entrega === 'Retiro en fábrica' ? 'pickup' : null }
  if (cliente.plazo) entrega.estimated_delivery = cliente.plazo

  return {
    event_id: event.event_id,
    event_type: event.event_type,
    event_created_at: event.created_at,
    order: {
      id: pedido.id,
      created_at: pedido.creado_en,
      updated_at: pedido.actualizado_en,
      status: pedido.estado,
      customer: {
        name: cliente.nombre ?? null,
        phone: cliente.telefono ?? null,
        email: cliente.email ?? null,
      },
      items,
      amounts: {
        subtotal: money(subtotalCentavos),
        total: money(Number(pedido.total_centavos)),
        currency: 'ARS',
      },
      payment: {
        method: 'mercado_pago',
        status: paymentStatus(pedido.estado),
      },
      delivery: entrega,
      notes: cliente.comentario ?? null,
    },
  }
}

export function prepararSolicitudCRM(event, secret) {
  const payload = crearEventoCRM(event)
  const body = JSON.stringify(payload)
  const digest = createHmac('sha256', secret).update(body).digest('hex')
  return {
    body,
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': event.event_id,
      'X-CRM-Signature': `sha256=${digest}`,
    },
  }
}

function codigoError(error) {
  if (typeof error.message === 'string' && /^http_\d{3}$/.test(error.message)) return error.message
  if (error.name === 'AbortError' || error.name === 'TimeoutError') return 'request_timeout'
  if (error.message === 'crm_order_items_invalid') return error.message
  return 'delivery_failed'
}

export async function procesarEventosCRM(db, { fetcher = fetch } = {}) {
  const config = configuracion()
  if (!config) return { configured: false, claimed: 0, delivered: 0, failed: 0 }

  const claimed = await db.rpc('claim_crm_orders_outbox', { p_limit: 10 })
  if (claimed.error) throw new Error(`crm_outbox_claim_failed:${claimed.error.code}`)

  let delivered = 0
  let failed = 0
  await Promise.all((claimed.data ?? []).map(async (event) => {
    try {
      const request = prepararSolicitudCRM(event, config.secret)
      const response = await fetcher(config.url, {
        method: 'POST',
        headers: request.headers,
        body: request.body,
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) throw new Error(`http_${response.status}`)

      const marked = await db.rpc('mark_crm_orders_outbox_delivered', {
        p_event_id: event.event_id,
        p_lease_id: event.lease_id,
      })
      if (marked.error) throw new Error(`crm_outbox_mark_failed:${marked.error.code}`)
      if (marked.data !== true) throw new Error('crm_outbox_lease_lost')
      delivered += 1
    } catch (error) {
      const reason = codigoError(error)
      const retry = await db.rpc('retry_crm_orders_outbox', {
        p_event_id: event.event_id,
        p_lease_id: event.lease_id,
        p_error: reason,
      })
      if (retry.error) {
        console.error('[crm-orders] retry_record_failed', event.event_id, retry.error.code)
      } else if (retry.data !== true) {
        console.error('[crm-orders] retry_lease_lost', event.event_id)
      }
      console.error('[crm-orders] delivery_failed', event.event_id, reason)
      failed += 1
    }
  }))

  return { configured: true, claimed: claimed.data?.length ?? 0, delivered, failed }
}
