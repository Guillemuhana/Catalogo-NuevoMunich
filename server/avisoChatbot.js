import { pesos } from '../src/lib/preciosCaja.js'
import { mostrarPresentacion } from '../src/lib/presentaciones.js'

export function avisoConfigurado() {
  try {
    const url = new URL(process.env.CHATBOT_WEBHOOK_URL)
    return url.protocol === 'https:' && !url.username && !url.password && Boolean(process.env.CHATBOT_WEBHOOK_TOKEN)
  } catch {
    return false
  }
}

function crearEvento(pedido, fechaPago) {
  const { cliente, items } = pedido
  const lineas = items.map(({ nombre, presentacion, cantidad, precioCentavos }) => {
    const producto = [nombre, mostrarPresentacion(presentacion ?? '')].filter(Boolean).join(' · ')
    return `• ${cantidad} × ${producto} | ${pesos(precioCentavos / 100)} c/u | ${pesos(precioCentavos * cantidad / 100)}`
  })
  const contacto = [
    `Cliente: ${cliente.nombre}`,
    `Tipo de cliente: ${cliente.tipo}`,
    cliente.razonSocial && `Comercio: ${cliente.razonSocial}`,
    cliente.cuit && `CUIT: ${cliente.cuit}`,
    `WhatsApp: ${cliente.telefono}`,
    `Email: ${cliente.email}`,
  ].filter(Boolean)
  const entrega = [
    cliente.entrega === 'Delivery' ? 'Entrega: envío gratis' : 'Entrega: retiro en fábrica a convenir',
    cliente.entrega === 'Delivery' && `Dirección: ${cliente.direccion}, ${cliente.localidad} (CP ${cliente.codigoPostal})`,
    cliente.plazo && `Plazo estimado: ${cliente.plazo}`,
    cliente.horario && `Horario preferido: ${cliente.horario}`,
    cliente.comentario && `Comentarios: ${cliente.comentario}`,
  ].filter(Boolean)
  const fecha = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date(fechaPago))

  return {
    evento: 'pedido.pagado',
    eventoId: `pedido.pagado:${pedido.id}`,
    canal: 'venta_online',
    pedido: {
      id: pedido.id,
      cliente,
      items,
      pago: {
        proveedor: 'Mercado Pago',
        referencia: pedido.mp_id,
        moneda: 'ARS',
        totalCentavos: pedido.total_centavos,
        fecha: fechaPago,
      },
    },
    mensaje: [
      '🛒 NUEVA COMPRA ONLINE · PAGO ACREDITADO',
      `Pedido: ${pedido.id}`,
      `Mercado Pago: ${pedido.mp_id} · ${fecha}`,
      '',
      ...contacto,
      '',
      ...lineas,
      `Total pagado: ${pesos(pedido.total_centavos / 100)} ARS`,
      '',
      ...entrega,
    ].join('\n'),
  }
}

export async function avisarPedidoPagado(db, id) {
  const reserva = new Date().toISOString()
  const vencida = new Date(Date.now() - 60000).toISOString()
  const { data: pedido, error } = await db.from('pedidos_online')
    .update({ aviso_chatbot_reservado_en: reserva })
    .eq('id', id).eq('estado', 'pagado').is('aviso_chatbot_en', null)
    .or(`aviso_chatbot_reservado_en.is.null,aviso_chatbot_reservado_en.lt.${vencida}`)
    .select('id,cliente,items,total_centavos,mp_id,mp_actualizado_en').maybeSingle()
  if (error) throw new Error(error.code)
  if (!pedido) {
    const actual = await db.from('pedidos_online').select('estado,aviso_chatbot_en').eq('id', id).single()
    if (actual.error) throw new Error(actual.error.code)
    return actual.data.estado !== 'pagado' || Boolean(actual.data.aviso_chatbot_en)
  }

  try {
    if (!avisoConfigurado()) throw new Error('Falta configurar el webhook del chatbot')
    const evento = crearEvento(pedido, pedido.mp_actualizado_en)
    const respuesta = await fetch(process.env.CHATBOT_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.CHATBOT_WEBHOOK_TOKEN}`,
        'Idempotency-Key': evento.eventoId,
      },
      body: JSON.stringify(evento),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    })
    if (!respuesta.ok) throw new Error(`Chatbot HTTP ${respuesta.status}`)
    const entrega = await db.from('pedidos_online')
      .update({ aviso_chatbot_en: new Date().toISOString(), aviso_chatbot_reservado_en: null })
      .eq('id', id).eq('aviso_chatbot_reservado_en', reserva)
    if (entrega.error) throw new Error(entrega.error.code)
    return true
  } catch (error) {
    const liberar = await db.from('pedidos_online').update({ aviso_chatbot_reservado_en: null })
      .eq('id', id).eq('aviso_chatbot_reservado_en', reserva)
    if (liberar.error) console.error('[aviso-chatbot] No se liberó la reserva', liberar.error.code)
    throw error
  }
}
