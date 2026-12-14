// Pruebas sin red: Mercado Pago, Supabase, n8n y Resend están simulados.
// Correr con: npm test
import { test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { cotizar, normalizarItems } from '../server/precios.js'
import { crearClienteMP, estadoDesdeOrden, firmaValida } from '../server/mercadoPago.js'
import { crearCheckout, estadoPedido, procesarNotificacion } from '../server/pedidos.js'
import { armarComprobante } from '../server/comprobanteEmail.js'
import { avisarChatbot } from '../server/avisoChatbot.js'

const SECRETO = 'secreto-de-prueba'
const COLLECTOR = '123456'

function repoMemoria(precios) {
  const pedidos = new Map(); const items = new Map(); const eventos = new Map()
  return {
    pedidos, eventos,
    preciosPorSlugs: async (slugs) => precios.filter((p) => slugs.includes(p.slug)),
    async insertarPedido(p, lineas) {
      const previo = [...pedidos.values()].find((x) => x.intento_id === p.intento_id)
      if (previo) return { pedido: { ...previo }, duplicado: true }
      const nuevo = { id: crypto.randomUUID(), aviso_aprobado_at: null, mp_order_id: null, mp_checkout_url: null, ...p }
      pedidos.set(nuevo.id, nuevo); items.set(nuevo.id, lineas)
      return { pedido: { ...nuevo }, duplicado: false }
    },
    async actualizarPedido(id, c) { Object.assign(pedidos.get(id), c); return { ...pedidos.get(id) } },
    pedidoPorId: async (id) => (pedidos.has(id) ? { ...pedidos.get(id), items: items.get(id) } : null),
    async pedidoPorOrden(oid) { const p = [...pedidos.values()].find((x) => x.mp_order_id === oid); return p ? { ...p, items: items.get(p.id) } : null },
    async reclamarAviso(id) { const p = pedidos.get(id); if (p.aviso_aprobado_at) return false; p.aviso_aprobado_at = 'ya'; return true },
    async registrarEvento(ev) { if (eventos.has(ev.request_id)) return { yaProcesado: !!eventos.get(ev.request_id).procesado_at }; eventos.set(ev.request_id, { ...ev }); return { yaProcesado: false } },
    async marcarEvento(rid, c) { Object.assign(eventos.get(rid), c) },
  }
}

function mpFalso() {
  const ordenes = new Map(); const llamadas = { crear: 0, claves: [] }
  return {
    ordenes, llamadas,
    async crearOrden(cuerpo, clave) {
      llamadas.crear++; llamadas.claves.push(clave)
      const id = `ORD${clave.slice(0, 8).toUpperCase()}`
      if (!ordenes.has(id)) ordenes.set(id, { id, status: 'created', status_detail: 'created', user_id: COLLECTOR, external_reference: cuerpo.external_reference, total_amount: cuerpo.total_amount, cuerpo })
      return { id, checkout_url: `https://www.mercadopago.com.ar/checkout/v1/redirect?order_id=${id}`, status: 'created' }
    },
    async obtenerOrden(id) { const o = ordenes.get(id); if (!o) throw Object.assign(new Error('404'), { status: 404 }); return o },
  }
}

const precios = [
  { slug: 'salchichas-frankfurt', precio: '3500.50', alicuota_iva: null, activo: true },
  { slug: 'bondiola', precio: '12000', alicuota_iva: null, activo: true },
  { slug: 'sin-stock', precio: '100', activo: false },
]
const cliente = { nombre: 'Juana Pérez', telefono: '351 555-1234', email: 'juana@example.com', entrega: 'Retiro en local' }
const cfg = { cobrosHabilitados: true, sitioUrl: 'https://tienda.test', webhookSecreto: SECRETO, collectorId: COLLECTOR }

function entorno() {
  const repo = repoMemoria(precios); const mp = mpFalso()
  const avisos = []; const mails = []
  const deps = {
    repo, mp, config: cfg, nombres: new Map([['bondiola', 'Bondiola']]),
    avisar: async (p) => { avisos.push(p.id); return { enviado: true } },
    enviarMail: async (p) => { mails.push(p.id); return { enviado: true } },
    log: { error() {}, warn() {} },
  }
  return { repo, mp, deps, avisos, mails }
}

function notificacion(orderId, { requestId = crypto.randomUUID(), secreto = SECRETO, ts = Math.floor(Date.now() / 1000) } = {}) {
  const v1 = crypto.createHmac('sha256', secreto).update(`id:${orderId};request-id:${requestId};ts:${ts};`).digest('hex')
  return {
    query: { 'data.id': orderId, type: 'order' },
    headers: { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': requestId },
    body: { action: 'order.processed', type: 'order', data: { id: orderId } },
  }
}

async function pedidoPagable(e, items = [{ slug: 'bondiola', cantidad: 2 }]) {
  const r = await crearCheckout({ intento_id: crypto.randomUUID(), items, cliente }, e.deps)
  return { ...r, orderId: e.repo.pedidos.get(r.pedido_id).mp_order_id }
}

test('precios: el servidor calcula el total e ignora importes del navegador', () => {
  const items = normalizarItems([{ slug: 'bondiola', cantidad: 2, precio: 1 }, { slug: 'salchichas-frankfurt', cantidad: 3 }, { slug: 'bondiola', cantidad: 1 }])
  const { total, lineas } = cotizar(items, precios)
  assert.equal(total, '46501.50') // 3×12000 + 3×3500.50
  assert.equal(lineas.length, 2)
})

test('precios: rechaza productos sin precio, inactivos o cantidades raras', () => {
  assert.throws(() => cotizar(normalizarItems([{ slug: 'no-existe', cantidad: 1 }]), precios), /Sin precio/)
  assert.throws(() => cotizar(normalizarItems([{ slug: 'sin-stock', cantidad: 1 }]), precios), /Sin precio/)
  for (const cantidad of [0, -1, 1.5, 51, '2; drop']) assert.throws(() => normalizarItems([{ slug: 'bondiola', cantidad }]))
  assert.throws(() => normalizarItems([{ slug: '../x', cantidad: 1 }]))
  assert.throws(() => normalizarItems([]))
})

test('firma: igual al validador del SDK oficial y rechaza alteraciones', () => {
  const n = notificacion('ORD01ABC')
  const ok = { xSignature: n.headers['x-signature'], xRequestId: n.headers['x-request-id'], dataId: 'ORD01ABC', secreto: SECRETO }
  assert.equal(firmaValida(ok), true)
  assert.equal(firmaValida({ ...ok, dataId: 'ORD01XYZ' }), false)
  assert.equal(firmaValida({ ...ok, secreto: 'otro' }), false)
  assert.equal(firmaValida({ ...ok, xSignature: 'ts=1' }), false)
  assert.equal(firmaValida({ ...ok, xSignature: undefined }), false)
})

test('cobros apagados: no se crea nada', async () => {
  const e = entorno()
  await assert.rejects(crearCheckout({ intento_id: crypto.randomUUID(), items: [{ slug: 'bondiola', cantidad: 1 }], cliente }, { ...e.deps, config: { ...cfg, cobrosHabilitados: false } }), /no están habilitados/)
  assert.equal(e.repo.pedidos.size, 0)
})

test('checkout: crea pedido y orden de Checkout Pro en pesos con precio del servidor', async () => {
  const e = entorno()
  const r = await pedidoPagable(e)
  assert.match(r.checkout_url, /^https:\/\/www\.mercadopago\.com\.ar\//)
  assert.equal(r.total, '24000.00')
  const orden = e.mp.ordenes.get(r.orderId).cuerpo
  assert.equal(orden.type, 'online'); assert.equal(orden.processing_mode, 'manual')
  assert.equal(orden.total_amount, '24000.00'); assert.equal(orden.external_reference, r.pedido_id)
  assert.equal(orden.items[0].unit_price, '12000.00')
  assert.equal(orden.config.online.success_url, `https://tienda.test/?pedido=${r.pedido_id}&resultado=aprobado`)
  assert.equal(e.repo.pedidos.get(r.pedido_id).estado_pago, 'pendiente')
})

test('checkout: doble clic con el mismo intento no duplica pedido ni orden', async () => {
  const e = entorno(); const intento_id = crypto.randomUUID()
  const body = { intento_id, items: [{ slug: 'bondiola', cantidad: 1 }], cliente }
  const [a, b] = [await crearCheckout(body, e.deps), await crearCheckout(body, e.deps)]
  assert.equal(a.pedido_id, b.pedido_id); assert.equal(a.checkout_url, b.checkout_url)
  assert.equal(e.repo.pedidos.size, 1); assert.equal(e.mp.llamadas.crear, 1)
  await assert.rejects(crearCheckout({ ...body, items: [{ slug: 'bondiola', cantidad: 5 }] }, e.deps), /cambió/)
})

test('checkout: si Mercado Pago falla, queda en error y el reintento usa la misma clave', async () => {
  const e = entorno(); const intento_id = crypto.randomUUID()
  const body = { intento_id, items: [{ slug: 'bondiola', cantidad: 1 }], cliente }
  const original = e.mp.crearOrden; let falla = true
  e.mp.crearOrden = async (...a) => { if (falla) { falla = false; throw Object.assign(new Error('timeout'), { status: 500 }) } return original(...a) }
  await assert.rejects(crearCheckout(body, e.deps), /No pudimos iniciar el pago/)
  const id = [...e.repo.pedidos.keys()][0]
  assert.equal(e.repo.pedidos.get(id).estado_pago, 'error')
  const r = await crearCheckout(body, e.deps)
  assert.equal(r.pedido_id, id); assert.equal(e.mp.llamadas.claves.at(-1), id)
})

test('webhook: pago aprobado actualiza el pedido, avisa al chatbot y manda comprobante una sola vez', async () => {
  const e = entorno(); const { pedido_id, orderId } = await pedidoPagable(e)
  Object.assign(e.mp.ordenes.get(orderId), { status: 'processed', status_detail: 'accredited', total_paid_amount: '24000.00' })
  const r = await procesarNotificacion(notificacion(orderId), e.deps)
  assert.equal(r.status, 200); assert.equal(r.cuerpo.estado, 'aprobado')
  assert.equal(e.repo.pedidos.get(pedido_id).estado_pago, 'aprobado')
  // MP reenvía la misma notificación y además llega otra distinta de la misma orden
  const n = notificacion(orderId)
  await procesarNotificacion(n, e.deps); await procesarNotificacion(n, e.deps)
  assert.deepEqual(e.avisos, [pedido_id]); assert.deepEqual(e.mails, [pedido_id])
})

test('webhook: rechazado, pendiente, cancelado y reembolsos', async () => {
  const casos = [
    [{ status: 'failed', status_detail: 'rejected_by_issuer' }, 'rechazado'],
    [{ status: 'processing', status_detail: 'in_process' }, 'en_proceso'],
    [{ status: 'created', status_detail: 'created' }, 'pendiente'],
    [{ status: 'canceled', status_detail: 'canceled' }, 'cancelado'],
    [{ status: 'refunded', status_detail: 'refunded' }, 'reembolsado'],
    [{ status: 'processed', status_detail: 'partially_refunded' }, 'reembolsado_parcial'],
  ]
  for (const [estadoMP, esperado] of casos) {
    const e = entorno(); const { pedido_id, orderId } = await pedidoPagable(e)
    Object.assign(e.mp.ordenes.get(orderId), estadoMP)
    await procesarNotificacion(notificacion(orderId), e.deps)
    assert.equal(e.repo.pedidos.get(pedido_id).estado_pago, esperado, JSON.stringify(estadoMP))
    assert.equal(e.avisos.length, 0)
  }
})

test('webhook: firma inválida no toca nada', async () => {
  const e = entorno(); const { pedido_id, orderId } = await pedidoPagable(e)
  Object.assign(e.mp.ordenes.get(orderId), { status: 'processed', status_detail: 'accredited' })
  const r = await procesarNotificacion(notificacion(orderId, { secreto: 'falso' }), e.deps)
  assert.equal(r.status, 401); assert.equal(e.repo.pedidos.get(pedido_id).estado_pago, 'pendiente')
})

test('webhook: si la plata va a otra cuenta o el importe no coincide, queda en revisión y no se entrega', async () => {
  for (const cambio of [{ user_id: '999' }, { total_amount: '1.00' }]) {
    const e = entorno(); const { pedido_id, orderId } = await pedidoPagable(e)
    Object.assign(e.mp.ordenes.get(orderId), { status: 'processed', status_detail: 'accredited', ...cambio })
    await procesarNotificacion(notificacion(orderId), e.deps)
    assert.equal(e.repo.pedidos.get(pedido_id).estado_pago, 'revision')
    assert.equal(e.avisos.length, 0)
  }
})

test('webhook: si consultar la orden falla responde 500 para que MP reintente, y el reintento funciona', async () => {
  const e = entorno(); const { pedido_id, orderId } = await pedidoPagable(e)
  Object.assign(e.mp.ordenes.get(orderId), { status: 'processed', status_detail: 'accredited' })
  const original = e.mp.obtenerOrden; e.mp.obtenerOrden = async () => { throw new Error('red') }
  const n = notificacion(orderId)
  assert.equal((await procesarNotificacion(n, e.deps)).status, 500)
  e.mp.obtenerOrden = original
  assert.equal((await procesarNotificacion(n, e.deps)).status, 200)
  assert.equal(e.repo.pedidos.get(pedido_id).estado_pago, 'aprobado')
})

test('webhook: chatbot caído no frena el pago', async () => {
  const e = entorno(); const { pedido_id, orderId } = await pedidoPagable(e)
  e.deps.avisar = (p) => avisarChatbot(p, { url: 'https://n8n.invalid/hook', fetchImpl: async () => { throw new Error('ECONNREFUSED') } })
  Object.assign(e.mp.ordenes.get(orderId), { status: 'processed', status_detail: 'accredited' })
  const r = await procesarNotificacion(notificacion(orderId), e.deps)
  assert.equal(r.status, 200); assert.equal(e.repo.pedidos.get(pedido_id).estado_pago, 'aprobado')
})

test('estado público: no expone datos personales', async () => {
  const e = entorno(); const { pedido_id } = await pedidoPagable(e)
  const s = await estadoPedido(pedido_id, e.deps)
  assert.equal(s.estado, 'pendiente'); assert.equal(s.items[0].nombre, 'Bondiola')
  assert.equal(JSON.stringify(s).includes('juana'), false)
  await assert.rejects(estadoPedido('no-es-uuid', e.deps))
})

test('cliente MP: manda X-Idempotency-Key y token solo en headers', async () => {
  let visto
  const mp = crearClienteMP({ accessToken: 'TEST-xyz', fetchImpl: async (url, init) => { visto = { url, init }; return new Response(JSON.stringify({ id: 'ORD1', checkout_url: 'u' }), { status: 201 }) } })
  await mp.crearOrden({ a: 1 }, 'clave-1')
  assert.equal(visto.url, 'https://api.mercadopago.com/v1/orders')
  assert.equal(visto.init.headers['X-Idempotency-Key'], 'clave-1')
  assert.equal(visto.url.includes('TEST-xyz'), false)
  await mp.reembolsar('ORD1', undefined, 'r-1')
  assert.equal(visto.url, 'https://api.mercadopago.com/v1/orders/ORD1/refund'); assert.equal(visto.init.body, undefined)
})

test('estados de MP mapeados', () => {
  assert.equal(estadoDesdeOrden({ status: 'algo_nuevo' }), 'revision')
})

test('comprobante: escapa HTML del nombre', () => {
  const { html } = armarComprobante({ id: crypto.randomUUID(), total: '10', cliente: { nombre: '<script>' }, items: [] })
  assert.equal(html.includes('<script>'), false)
})

test('webhook: sin identificador del vendedor no se aprueba una orden sin cuenta', async () => {
  const e = entorno()
  const { pedido_id, orderId } = await pedidoPagable(e)
  Object.assign(e.mp.ordenes.get(orderId), { status: 'processed', status_detail: 'accredited', user_id: null })
  await procesarNotificacion(notificacion(orderId), { ...e.deps, config: { ...cfg, collectorId: '' } })
  assert.equal(e.repo.pedidos.get(pedido_id).estado_pago, 'revision')
  assert.equal(e.avisos.length, 0)
})

test('checkout: distingue errores de autorización sin guardar el contenido de Mercado Pago', async () => {
  const e = entorno()
  e.mp.crearOrden = async () => {
    throw Object.assign(new Error('privado'), { status: 401, detalle: { message: 'invalid_credentials', email: cliente.email } })
  }
  await assert.rejects(pedidoPagable(e), /no autorizó/)
  const pedido = [...e.repo.pedidos.values()][0]
  assert.equal(pedido.error, 'orden-401-email,invalid_credentials')
})

test('producción rechaza precios de prueba antes de guardar o pedir una orden', async () => {
  const e = entorno()
  const deps = { ...e.deps, config: { ...cfg, produccion: true } }
  const slug = 'salchichas-salchicha-tipo-frankfurt'
  deps.repo.preciosPorSlugs = async () => [{ slug, precio: 1500, activo: true }]
  const body = { intento_id: crypto.randomUUID(), items: [{ slug, cantidad: 1 }], cliente }
  await assert.rejects(crearCheckout(body, deps), /precio cambió/)
  assert.equal(e.repo.pedidos.size, 0)
  assert.equal(e.mp.llamadas.crear, 0)
  deps.repo.preciosPorSlugs = async () => [{ slug, precio: '13000.00', activo: true }]
  assert.equal((await crearCheckout(body, deps)).total, '13000.00')
})
