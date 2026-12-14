import { ErrorCarrito, cotizar, normalizarItems, verificarPreciosCatalogo } from './precios.js'
import { estadoDesdeOrden, firmaValida } from './mercadoPago.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const txt = (v, max = 120) => String(v ?? '').trim().slice(0, max)
const ENTREGAS = ['Retiro en local', 'Retiro en fábrica', 'Delivery']

function limpiarCliente(c = {}) {
  const cliente = {
    nombre: txt(c.nombre, 80),
    email: txt(c.email, 120).toLowerCase(),
    telefono: txt(c.telefono, 30),
    entrega: ENTREGAS.includes(c.entrega) ? c.entrega : 'Retiro en local',
    direccion: txt(c.direccion, 160),
    localidad: txt(c.localidad, 80),
    horario: txt(c.horario, 40),
    comentario: txt(c.comentario, 400),
  }
  if (c.tipo === 'Comercio') {
    cliente.tipo = 'Comercio'
    cliente.razonSocial = txt(c.razonSocial)
    cliente.cuit = txt(c.cuit, 20)
    if (cliente.razonSocial.length < 2) throw new ErrorCarrito('Ingresá el nombre del comercio.')
  }
  if (cliente.nombre.length < 3) throw new ErrorCarrito('Ingresá tu nombre y apellido.')
  if (cliente.telefono.replace(/\D/g, '').length < 8) throw new ErrorCarrito('Ingresá un WhatsApp con código de área.')
  if (cliente.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cliente.email)) throw new ErrorCarrito('Revisá el email.')
  if (cliente.entrega === 'Delivery' && (!cliente.direccion || !cliente.localidad)) throw new ErrorCarrito('Falta la dirección de entrega.')
  return cliente
}

/**
 * Crea el pedido y la orden de Checkout Pro.
 * deps: { repo, mp, config: { cobrosHabilitados, sitioUrl }, nombres: Map }
 */
export async function crearCheckout(body, { repo, mp, config, nombres }) {
  if (!config.cobrosHabilitados) throw new ErrorCarrito('Los pagos online todavía no están habilitados.', 503)
  if (!UUID.test(String(body?.intento_id ?? ''))) throw new ErrorCarrito('Falta el identificador del intento.')

  const items = normalizarItems(body.items)
  const cliente = limpiarCliente(body.cliente)
  const precios = await repo.preciosPorSlugs(items.map((i) => i.slug))
  if (config.produccion) verificarPreciosCatalogo(precios)
  const { lineas, total } = cotizar(items, precios, nombres)

  const { pedido, duplicado } = await repo.insertarPedido(
    { intento_id: body.intento_id, total, cliente, estado_pago: 'creado' },
    lineas,
  )
  if (duplicado) {
    if (Number(pedido.total) !== Number(total)) throw new ErrorCarrito('El pedido cambió. Volvé a intentar el pago.', 409)
    if (pedido.mp_checkout_url && ['creado', 'pendiente'].includes(pedido.estado_pago))
      return { pedido_id: pedido.id, checkout_url: pedido.mp_checkout_url, total: pedido.total }
    if (pedido.estado_pago !== 'creado' && pedido.estado_pago !== 'error')
      throw new ErrorCarrito('Este pedido ya fue procesado. Empezá uno nuevo.', 409)
    // 'creado' sin URL o 'error': se reintenta con la misma clave de idempotencia (no duplica la orden en MP)
  }

  const base = config.sitioUrl.replace(/\/$/, '')
  const volver = (r) => `${base}/?pedido=${pedido.id}&resultado=${r}`
  const orden = {
    type: 'online',
    processing_mode: 'manual',
    total_amount: total,
    external_reference: pedido.id,
    description: 'Pedido web Nuevo Munich',
    ...(cliente.email ? { payer: { email: cliente.email } } : {}),
    items: lineas.map((l) => ({ title: l.nombre, quantity: l.cantidad, unit_price: l.precio_unitario })),
    expiration_time: 'P1D',
    config: {
      online: {
        success_url: volver('aprobado'),
        pending_url: volver('pendiente'),
        failure_url: volver('rechazado'),
        auto_return: 'approved',
      },
    },
  }

  let etapa = 'orden'
  try {
    const r = await mp.crearOrden(orden, pedido.id)
    etapa = 'enlace'
    if (!r?.checkout_url || !r?.id) throw new Error('Mercado Pago no devolvió checkout_url')
    etapa = 'registro'
    await repo.actualizarPedido(pedido.id, { mp_order_id: r.id, mp_checkout_url: r.checkout_url, estado_pago: 'pendiente', error: null })
    return { pedido_id: pedido.id, checkout_url: r.checkout_url, total }
  } catch (e) {
    // No registrar cuerpos completos, datos personales ni credenciales.
    const detalle = JSON.stringify(e.detalle ?? {})
    const campos = ['external_reference', 'external_code', 'quantity', 'unit_price', 'title', 'items',
      'total_amount', 'expiration_time', 'auto_return', 'success_url', 'failure_url', 'pending_url',
      'payer', 'email', 'processing_mode', 'access_token', 'idempotency', 'invalid_properties',
      'unsupported_properties', 'invalid_credentials', 'unauthorized', 'forbidden', 'invalid_users_involved',
      'test_user', 'collector', 'application', 'not_allowed', 'live_mode', 'scope', 'blocked']
    const motivo = campos.filter(k => detalle.toLowerCase().includes(k)).join(',')
    const estado = Number.isInteger(e.status) ? e.status : e.name === 'TimeoutError' ? 'timeout' : 'sin-respuesta'
    const codigo = [etapa, estado, motivo].filter(Boolean).join('-')
    await repo.actualizarPedido(pedido.id, { estado_pago: 'error', error: codigo })
    const mensaje = [401, 403].includes(e.status)
      ? 'Mercado Pago no autorizó la conexión de la tienda. No hace falta volver a completar tus datos.'
      : etapa === 'registro' ? 'No pudimos guardar el enlace de pago. Conservá este pedido.'
        : 'No pudimos iniciar el pago. Tu pedido sigue guardado.'
    const error = new ErrorCarrito(mensaje, 502)
    error.diagnostico = codigo
    throw error
  }
}

/**
 * Procesa una notificación de Mercado Pago. Devuelve { status, cuerpo }.
 * deps: { repo, mp, config: { webhookSecreto, collectorId }, avisar, enviarMail, log }
 */
export async function procesarNotificacion({ query = {}, headers = {}, body = {} }, deps) {
  const { repo, mp, config, avisar, enviarMail, log = console } = deps
  const dataId = String(query['data.id'] ?? body?.data?.id ?? '')
  const tipo = String(query.type ?? body?.type ?? '')
  const requestId = String(headers['x-request-id'] ?? '')

  if (!firmaValida({ xSignature: headers['x-signature'], xRequestId: requestId, dataId: query['data.id'] ?? dataId, secreto: config.webhookSecreto }))
    return { status: 401, cuerpo: { ok: false, motivo: 'firma inválida' } }
  if (tipo !== 'order' || !dataId) return { status: 200, cuerpo: { ok: true, ignorado: tipo || 'sin tipo' } }

  const claveEvento = requestId || `${dataId}:${body?.action ?? ''}:${body?.date_created ?? ''}`
  const { yaProcesado } = await repo.registrarEvento({ request_id: claveEvento, order_id: dataId, accion: body?.action ?? null })
  if (yaProcesado) return { status: 200, cuerpo: { ok: true, duplicado: true } }

  try {
    const orden = await mp.obtenerOrden(dataId) // la fuente de verdad es la API, no el cuerpo del webhook
    const pedido = await repo.pedidoPorOrden(orden.id) ??
      (orden.external_reference && UUID.test(orden.external_reference) ? await repo.pedidoPorId(orden.external_reference) : null)
    if (!pedido) {
      await repo.marcarEvento(claveEvento, { procesado_at: new Date().toISOString(), error: 'orden sin pedido' })
      return { status: 200, cuerpo: { ok: true, ignorado: 'orden sin pedido' } }
    }

    let estado = estadoDesdeOrden(orden)
    const problemas = []
    if (!config.collectorId || String(orden.user_id ?? '') !== String(config.collectorId)) problemas.push(`cuenta receptora ${orden.user_id}`)
    if (orden.external_reference !== pedido.id) problemas.push('external_reference no coincide')
    if (Number(orden.total_amount) !== Number(pedido.total)) problemas.push(`importe ${orden.total_amount} ≠ ${pedido.total}`)
    if (problemas.length) {
      estado = 'revision'
      log.error?.('[mp-webhook] pedido en revisión', pedido.id, problemas)
    }

    const actualizado = await repo.actualizarPedido(pedido.id, {
      estado_pago: estado,
      estado_detalle: orden.status_detail ?? null,
      mp_order_id: orden.id,
      mp_pagado: orden.total_paid_amount ?? null,
      error: problemas.length ? problemas.join('; ') : null,
    })

    if (estado === 'aprobado' && await repo.reclamarAviso(pedido.id)) {
      const completo = { ...actualizado, items: pedido.items }
      // En paralelo y sin bloquear el resultado: si fallan, queda en el log
      const [bot, mail] = await Promise.all([avisar(completo), enviarMail(completo)])
      if (!bot.enviado) log.warn?.('[mp-webhook] aviso al chatbot no enviado', pedido.id, bot)
      if (!mail.enviado) log.warn?.('[mp-webhook] comprobante no enviado', pedido.id, mail)
    }

    await repo.marcarEvento(claveEvento, { procesado_at: new Date().toISOString(), error: null })
    return { status: 200, cuerpo: { ok: true, estado } }
  } catch (e) {
    await repo.marcarEvento(claveEvento, { error: txt(e.message, 500) }).catch(() => {})
    log.error?.('[mp-webhook] error', e)
    return { status: 500, cuerpo: { ok: false } } // MP reintenta
  }
}

export async function estadoPedido(id, { repo }) {
  if (!UUID.test(String(id ?? ''))) throw new ErrorCarrito('Pedido inválido.', 404)
  const p = await repo.pedidoPorId(id)
  if (!p) throw new ErrorCarrito('No encontramos el pedido.', 404)
  return {
    id: p.id,
    estado: p.estado_pago,
    total: p.total,
    entrega: p.cliente?.entrega,
    items: (p.items ?? []).map(({ nombre, cantidad }) => ({ nombre, cantidad })),
    checkout_url: ['pendiente', 'creado'].includes(p.estado_pago) ? p.mp_checkout_url : null,
  }
}
