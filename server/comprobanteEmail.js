import { pesos } from '../src/lib/preciosCaja.js'
import { mostrarPresentacion } from '../src/lib/presentaciones.js'
import { marca, productos } from '../src/data/seed.js'

const fotosPorSlug = new Map(productos.map(({ slug, imagen_url }) => [slug, imagen_url]))

const escapar = (valor) => String(valor ?? '').replace(/[&<>"']/g, (caracter) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[caracter])

const fechaArgentina = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Argentina/Buenos_Aires',
})

export function prepararComprobante(pedido, origen) {
  const { cliente, items } = pedido
  const fecha = fechaArgentina.format(new Date(pedido.mp_actualizado_en))
  const total = pesos(pedido.total_centavos / 100)
  const lineas = items.map(({ slug, nombre, presentacion, cantidad, precioCentavos }) => ({
    nombre,
    presentacion: mostrarPresentacion(presentacion ?? ''),
    foto: fotosPorSlug.get(slug),
    cantidad,
    unitario: pesos(precioCentavos / 100),
    subtotal: pesos(precioCentavos * cantidad / 100),
  }))
  const entrega = cliente.entrega === 'Delivery'
    ? ['Envío gratis', [cliente.direccion, cliente.localidad, cliente.codigoPostal].filter(Boolean).join(', '), cliente.plazo]
    : ['Retiro en fábrica']
  const pedidoUrl = new URL('/', origen)
  pedidoUrl.searchParams.set('pedido', pedido.id)
  const cabecera = new URL('/img/marca/comprobante-header-nuevo-munich.jpg', origen)
  const whatsapp = `https://wa.me/${marca.whatsappBot}`
  const telefono = `+54 9 351 ${marca.whatsappBot.slice(-7, -4)}-${marca.whatsappBot.slice(-4)}`
  const sitio = new URL('/', origen)
  const asunto = 'Nuevo Munich · Comprobante de compra'
  const leyenda = 'Comprobante de compra sin validez fiscal.'
  const seguimiento = 'Consultá el estado de tu compra en nuestro chatbot de WhatsApp con tu número de pedido.'
  const texto = [
    asunto, '', `Hola, ${cliente.nombre}. Recibimos tu pago.`,
    `Pedido ${pedido.id}`, `Mercado Pago · ${pedido.mp_id} · ${fecha}`, '',
    ...lineas.map((l) => `${l.cantidad} × ${[l.nombre, l.presentacion].filter(Boolean).join(' · ')} | ${l.unitario} c/u | ${l.subtotal}`),
    `Total pagado: ${total} ARS`, '', ...entrega.filter(Boolean),
    '', `Ver pedido: ${pedidoUrl.href}`, leyenda, '',
    'Gracias por tu compra en nuestra tienda. ¡Te esperamos nuevamente pronto!',
    seguimiento,
    `WhatsApp · ${telefono} · ${whatsapp}`,
    `Instagram · ${marca.instagramUsuario} · ${marca.instagram}`,
    `Tienda online · ${sitio.href}`,
  ].join('\n')
  const filas = lineas.map((l) => `<tr>
    <td style="padding:12px 4px;border-bottom:1px solid #e7dfd2">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>
        ${l.foto ? `<td width="62" style="padding-right:10px"><img src="${escapar(new URL('/' + l.foto, origen).href)}" alt="" width="62" style="display:block;width:62px;height:auto;border-radius:6px"></td>` : ''}
        <td style="font-size:13px;line-height:1.45">
          <strong>${escapar(l.nombre)}</strong>
          ${l.presentacion ? `<br><span style="color:#625a50">${escapar(l.presentacion)}</span>` : ''}
          <br><span style="color:#625a50">${l.cantidad} × ${l.unitario} c/u</span>
        </td>
      </tr></table>
    </td>
    <td align="right" style="padding:12px 8px;border-bottom:1px solid #e7dfd2;white-space:nowrap"><strong>${l.subtotal}</strong></td>
  </tr>`).join('')
  const html = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
  <body style="margin:0;background:#f2ede3;color:#25251f;font-family:Arial,sans-serif">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed"><tr><td align="center" style="padding:16px 8px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;max-width:600px;background:#fffdf8">
        <tr><td align="center" style="background:#111;border-bottom:3px solid #a52134">
          <img src="${escapar(cabecera.href)}" alt="Nuevo Munich · Sabores que encantan con calidad y tradición" width="600" style="display:block;width:100%;max-width:600px;height:auto;color:#fff">
        </td></tr>
        <tr><td style="padding:24px 20px">
          <h1 style="font-family:Georgia,serif;font-size:29px;line-height:1.12;color:#402a25;margin:0 0 12px">Comprobante de compra</h1>
          <p>Hola, ${escapar(cliente.nombre)}. Recibimos tu pago.</p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background:#faf5eb;border-left:3px solid #a52134">
            <tr><td style="padding:10px 12px;font-size:13px;line-height:1.6;color:#625a50;overflow-wrap:anywhere">
              <strong style="color:#58342e">Pedido ${escapar(pedido.id)}</strong><br>
              Mercado Pago · ${escapar(pedido.mp_id)} · ${escapar(fecha)}
            </td></tr>
          </table>
          <table aria-label="Detalle de compra" width="100%" cellspacing="0" cellpadding="0" style="font-size:13px">
            <thead><tr style="background:#f5eee2;color:#58342e">
              <th scope="col" align="left" style="padding:8px">Producto</th>
              <th scope="col" align="right" style="padding:8px">Subtotal</th>
            </tr></thead><tbody>${filas}</tbody>
          </table>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:14px;background:#f6e9e5;color:#762733">
            <tr><td style="padding:13px 10px;font-weight:bold">Total pagado</td>
            <td align="right" style="padding:13px 10px;font-size:19px;white-space:nowrap"><strong>${total} ARS</strong></td></tr>
          </table>
          <h2 style="font-size:16px;margin-bottom:6px">Entrega</h2>
          <p style="line-height:1.5;margin-top:0">${entrega.filter(Boolean).map(escapar).join('<br>')}</p>
          <p style="margin:24px 0"><a href="${escapar(pedidoUrl.href)}" style="background:#a52134;color:#fff;padding:12px 18px;text-decoration:none;border-radius:5px">Ver mi pedido</a></p>
          <p style="font-size:12px;color:#696358">${leyenda}</p>
        </td></tr>
        <tr><td align="center" style="background:#f5eee2;border-top:1px solid #e7dfd2;color:#58342e;padding:19px 14px;font-size:13px;line-height:1.5">
          <h2 style="font-family:Georgia,serif;font-size:21px;line-height:1.2;margin:0 0 5px">Gracias por tu compra en nuestra tienda</h2>
          <p style="margin:0 0 9px">¡Te esperamos nuevamente pronto!</p>
          <p style="margin:0 0 9px">${seguimiento}</p>
          <p style="margin:0 0 10px"><a href="${escapar(whatsapp)}" style="display:inline-block;background:#762733;color:#fffdf8;border-radius:5px;padding:7px 12px;text-decoration:none;font-weight:bold">WhatsApp · ${escapar(telefono)}</a></p>
          <a href="${escapar(marca.instagram)}" style="color:#762733;display:inline-block;margin:0 6px">Instagram ${escapar(marca.instagramUsuario)}</a>
          <a href="${escapar(sitio.href)}" style="color:#762733;display:inline-block;margin:0 6px">Tienda online</a>
        </td></tr>
      </table>
    </td></tr></table>
  </body></html>`
  return { subject: asunto, text: texto, html }
}

export async function enviarComprobantePagado(db, id) {
  const { RESEND_API_KEY, COMPROBANTE_EMAIL_DESDE, TIENDA_URL } = process.env
  if (!RESEND_API_KEY || !COMPROBANTE_EMAIL_DESDE) {
    const { data: actual, error } = await db.from('pedidos_online')
      .select('estado,comprobante_email_en').eq('id', id).maybeSingle()
    if (error) throw new Error(error.code)
    if (actual?.estado === 'pagado' && !actual.comprobante_email_en) {
      throw new Error('Falta configurar el envío de comprobantes en el servidor.')
    }
    return true
  }

  const reserva = new Date().toISOString()
  const vencida = new Date(Date.now() - 60000).toISOString()
  const { data: pedido, error } = await db.from('pedidos_online')
    .update({ comprobante_email_reservado_en: reserva })
    .eq('id', id).eq('estado', 'pagado').is('comprobante_email_en', null)
    .or(`comprobante_email_reservado_en.is.null,comprobante_email_reservado_en.lt.${vencida}`)
    .select('id,cliente,items,total_centavos,mp_id,mp_actualizado_en').maybeSingle()
  if (error) throw new Error(error.code)
  if (!pedido) {
    const actual = await db.from('pedidos_online').select('estado,comprobante_email_en').eq('id', id).single()
    if (actual.error) throw new Error(actual.error.code)
    return actual.data.estado !== 'pagado' || Boolean(actual.data.comprobante_email_en)
  }

  try {
    if (!TIENDA_URL) throw new Error('Falta configurar TIENDA_URL para enviar el comprobante.')
    const respuesta = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Idempotency-Key': `comprobante-pedido/${id}`,
      },
      body: JSON.stringify({
        from: COMPROBANTE_EMAIL_DESDE,
        to: [pedido.cliente.email],
        ...prepararComprobante(pedido, TIENDA_URL),
      }),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    })
    if (!respuesta.ok) throw new Error(`Comprobante HTTP ${respuesta.status}`)
    const entrega = await db.from('pedidos_online')
      .update({ comprobante_email_en: new Date().toISOString(), comprobante_email_reservado_en: null })
      .eq('id', id).eq('comprobante_email_reservado_en', reserva)
    if (entrega.error) throw new Error(entrega.error.code)
    return true
  } catch (error) {
    const liberar = await db.from('pedidos_online').update({ comprobante_email_reservado_en: null })
      .eq('id', id).eq('comprobante_email_reservado_en', reserva)
    if (liberar.error) console.error('[comprobante-email] No se liberó la reserva', liberar.error.code)
    throw error
  }
}
