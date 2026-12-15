import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import { crearEventoCRM, prepararSolicitudCRM, procesarEventosCRM } from '../server/crmOrders.js'

const event = {
  event_id: 'a0c42d52-9f35-4ae3-830f-c41be122043d',
  event_type: 'pedido.confirmado',
  created_at: '2026-12-14T12:00:00.000Z',
  lease_id: '045ccb15-aec2-4c48-bf78-4246f19d9bf5',
  snapshot: {
    id: '36a7f646-418b-4c21-991d-2f2c5bdbe373',
    creado_en: '2026-12-14T11:59:00.000Z',
    actualizado_en: '2026-12-14T12:00:00.000Z',
    estado: 'pagado',
    total_centavos: 250000,
    mp_id: 'must-not-be-sent',
    cliente: {
      nombre: 'Cliente de prueba',
      telefono: '3510000000',
      email: 'cliente@example.test',
      entrega: 'Delivery',
      direccion: 'Calle de prueba 123',
      localidad: 'Córdoba',
      codigoPostal: '5000',
      comentario: 'Entrega de prueba',
      cuit: 'must-not-be-sent',
    },
    items: [{
      slug: 'salame-milan',
      nombre: 'Salame milán',
      presentacion: '',
      cantidad: 2,
      precioCentavos: 125000,
    }],
  },
}

test('builds a CRM order event with available fields only', () => {
  const payload = crearEventoCRM(event)

  assert.equal(payload.event_type, 'pedido.confirmado')
  assert.equal(payload.order.id, event.snapshot.id)
  assert.equal(payload.order.amounts.subtotal, 2500)
  assert.equal(payload.order.amounts.total, 2500)
  assert.equal(payload.order.payment.status, 'approved')
  assert.deepEqual(payload.order.delivery.address, {
    street: 'Calle de prueba 123',
    locality: 'Córdoba',
    postal_code: '5000',
  })
  assert.equal(JSON.stringify(payload).includes('must-not-be-sent'), false)
  assert.equal('shipping' in payload.order.amounts, false)
  assert.equal('discounts' in payload.order.amounts, false)
})

test('signs the exact JSON body with the CRM contract headers', () => {
  const secret = 'test-secret-only'
  const request = prepararSolicitudCRM(event, secret)
  const expected = createHmac('sha256', secret)
    .update(request.body)
    .digest('hex')

  assert.equal(request.headers['Idempotency-Key'], event.event_id)
  assert.equal(request.headers['X-CRM-Signature'], `sha256=${expected}`)
  assert.deepEqual(Object.keys(request.headers).sort(), [
    'Content-Type',
    'Idempotency-Key',
    'X-CRM-Signature',
  ].sort())
})

test('leaves queued events untouched until the CRM endpoint is configured', async () => {
  const originalUrl = process.env.CRM_ORDERS_WEBHOOK_URL
  const originalSecret = process.env.CRM_ORDERS_WEBHOOK_SECRET
  delete process.env.CRM_ORDERS_WEBHOOK_URL
  delete process.env.CRM_ORDERS_WEBHOOK_SECRET
  let claimed = false

  try {
    const result = await procesarEventosCRM({
      async rpc() {
        claimed = true
        return { data: [], error: null }
      },
    })
    assert.deepEqual(result, { configured: false, claimed: 0, delivered: 0, failed: 0 })
    assert.equal(claimed, false)
  } finally {
    if (originalUrl !== undefined) process.env.CRM_ORDERS_WEBHOOK_URL = originalUrl
    if (originalSecret !== undefined) process.env.CRM_ORDERS_WEBHOOK_SECRET = originalSecret
  }
})

test('marks an event delivered only after the CRM accepts it', async () => {
  const originalUrl = process.env.CRM_ORDERS_WEBHOOK_URL
  const originalSecret = process.env.CRM_ORDERS_WEBHOOK_SECRET
  process.env.CRM_ORDERS_WEBHOOK_URL = 'https://crm.example.test/webhook'
  process.env.CRM_ORDERS_WEBHOOK_SECRET = 'test-secret-only'

  const calls = []
  const db = {
    async rpc(name, args) {
      calls.push({ name, args })
      if (name === 'claim_crm_orders_outbox') return { data: [event], error: null }
      return { data: true, error: null }
    },
  }

  try {
    const result = await procesarEventosCRM(db, {
      fetcher: async (url, request) => {
        assert.equal(url, process.env.CRM_ORDERS_WEBHOOK_URL)
        assert.equal(request.headers['Idempotency-Key'], event.event_id)
        return { ok: true, status: 200 }
      },
    })
    assert.deepEqual(result, { configured: true, claimed: 1, delivered: 1, failed: 0 })
    assert.equal(calls[1].name, 'mark_crm_orders_outbox_delivered')
    assert.equal(calls[1].args.p_event_id, event.event_id)
  } finally {
    if (originalUrl === undefined) delete process.env.CRM_ORDERS_WEBHOOK_URL
    else process.env.CRM_ORDERS_WEBHOOK_URL = originalUrl
    if (originalSecret === undefined) delete process.env.CRM_ORDERS_WEBHOOK_SECRET
    else process.env.CRM_ORDERS_WEBHOOK_SECRET = originalSecret
  }
})

test('records a failed delivery for retry without throwing', async () => {
  const originalUrl = process.env.CRM_ORDERS_WEBHOOK_URL
  const originalSecret = process.env.CRM_ORDERS_WEBHOOK_SECRET
  process.env.CRM_ORDERS_WEBHOOK_URL = 'https://crm.example.test/webhook'
  process.env.CRM_ORDERS_WEBHOOK_SECRET = 'test-secret-only'

  const calls = []
  const db = {
    async rpc(name, args) {
      calls.push({ name, args })
      if (name === 'claim_crm_orders_outbox') return { data: [event], error: null }
      return { data: true, error: null }
    },
  }

  try {
    const result = await procesarEventosCRM(db, {
      now: () => 1797250000000,
      fetcher: async () => ({ ok: false, status: 503 }),
    })
    assert.deepEqual(result, { configured: true, claimed: 1, delivered: 0, failed: 1 })
    assert.equal(calls[1].name, 'retry_crm_orders_outbox')
    assert.equal(calls[1].args.p_event_id, event.event_id)
    assert.equal(calls[1].args.p_error, 'http_503')
  } finally {
    if (originalUrl === undefined) delete process.env.CRM_ORDERS_WEBHOOK_URL
    else process.env.CRM_ORDERS_WEBHOOK_URL = originalUrl
    if (originalSecret === undefined) delete process.env.CRM_ORDERS_WEBHOOK_SECRET
    else process.env.CRM_ORDERS_WEBHOOK_SECRET = originalSecret
  }
})
