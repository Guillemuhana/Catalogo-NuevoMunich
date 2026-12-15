import { createHash } from 'node:crypto'
import { MINIMO_COMPRA, normalizarCP, plazoEntrega, precioCaja, esCarritoProductoPrueba } from '../src/lib/preciosCaja.js'
import { presentacionesDeVenta, PRODUCTO_PRUEBA_PAGO } from '../src/data/venta.js'
import {
  pagosConfigurados, sitio, basePedidos, checkoutHabilitado, productoPruebaHabilitado,
  puedeProcesarPedido, lineaPedidoProductoPrueba, esOrdenMP, esReferencia, mercadoPago,
} from '../server/pedidos.js'

const texto = (obj, clave, max) => typeof obj[clave] === 'string' ? obj[clave].trim().slice(0, max) : ''
const dinero = (centavos) => (centavos / 100).toFixed(2)

function datosCliente(obj = {}) {
  if (!obj || typeof obj !== 'object') return null
  const cliente = {
    nombre: texto(obj, 'nombre', 120),
    email: texto(obj, 'email', 254),
    telefono: texto(obj, 'telefono', 40),
    tipo: 'Consumidor final',
    entrega: texto(obj, 'entrega', 30),
    horario: texto(obj, 'horario', 80),
    comentario: texto(obj, 'comentario', 500),
  }
  if (cliente.nombre.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cliente.email) ||
      cliente.telefono.replace(/\D/g, '').length < 8) return null
  if (cliente.entrega === 'Retiro en fábrica') return cliente
  if (cliente.entrega !== 'Delivery') return null
  cliente.direccion = texto(obj, 'direccion', 200)
  cliente.localidad = texto(obj, 'localidad', 120)
  cliente.codigoPostal = normalizarCP(texto(obj, 'codigoPostal', 30))
  if (!/^(?:\d{4}|[A-Z]\d{4}[A-Z]{3})$/.test(cliente.codigoPostal)) return null
  cliente.plazo = plazoEntrega(cliente.codigoPostal)
  return cliente.direccion && cliente.localidad && cliente.plazo ? cliente : null
}

async function iniciar(req, res, db) {
  const { referencia, items, cliente: entrada } = req.body ?? {}
  if (!esReferencia(referencia) || !Array.isArray(items) || !items.length || items.length > 100 ||
      !items.every((i) => i && typeof i.slug === 'string' && /^[a-z0-9-]{1,100}$/.test(i.slug) &&
        typeof i.presentacion === 'string' && i.presentacion.length <= 160 &&
        Number.isInteger(i.cantidad) && i.cantidad > 0 && i.cantidad <= 999)) {
    return res.status(400).json({ error: 'Revisá los productos de tu pedido.' })
  }
  const cliente = datosCliente(entrada)
  if (!cliente) return res.status(400).json({ error: 'Revisá el email, los datos de contacto y la cobertura de entrega.' })
  const lineas = items.map(({ slug, presentacion, cantidad }) => ({ slug, presentacion, cantidad }))
  const pedidoPrueba = esCarritoProductoPrueba(lineas)
  const incluyePrueba = lineas.some((linea) => linea.slug === PRODUCTO_PRUEBA_PAGO.slug)
  if (incluyePrueba && (!productoPruebaHabilitado() || !pedidoPrueba)) {
    return res.status(422).json({ error: 'El artículo de prueba se compra solo, una unidad por pedido.' })
  }
  const huella = createHash('sha256').update(JSON.stringify({ cliente, lineas })).digest('hex')

  let { data: pedido, error } = await db.from('pedidos_online').select('*').eq('id', referencia).maybeSingle()
  if (error) throw new Error(error.code)
  if (!pedido) {
    const detalle = []
    let total = 0
    if (pedidoPrueba) {
      const precio = precioCaja(lineas[0].slug, lineas[0].presentacion)
      if (precio !== PRODUCTO_PRUEBA_PAGO.precio) {
        return res.status(422).json({ error: 'El precio del artículo de prueba cambió.' })
      }
      total = Math.round(precio * 100)
      detalle.push(lineaPedidoProductoPrueba())
    } else {
    const catalogo = await db.from('productos').select('slug,nombre,presentaciones').eq('activo', true)
      .in('slug', [...new Set(lineas.map((i) => i.slug))])
    if (catalogo.error) throw new Error(catalogo.error.code)
    const porSlug = new Map(catalogo.data.map((p) => [p.slug, p]))
    for (const linea of lineas) {
      const producto = porSlug.get(linea.slug)
      const presentaciones = producto ? presentacionesDeVenta(producto) : []
      const precio = precioCaja(linea.slug, linea.presentacion)
      if (!producto || !(presentaciones.length ? presentaciones : ['']).includes(linea.presentacion) || precio === null) {
        return res.status(422).json({ error: 'Algún producto cambió o requiere cotización por WhatsApp.' })
      }
      const precioCentavos = Math.round(precio * 100)
      total += precioCentavos * linea.cantidad
      detalle.push({ ...linea, nombre: producto.nombre, precioCentavos })
    }
    }
    if (!Number.isSafeInteger(total) || (!pedidoPrueba && total < MINIMO_COMPRA * 100)) {
      return res.status(422).json({ error: 'El pedido debe alcanzar la compra mínima de $50.000.' })
    }
    const insert = await db.from('pedidos_online').upsert({
      id: referencia, huella, cliente, items: detalle, total_centavos: total,
    }, { onConflict: 'id', ignoreDuplicates: true })
    if (insert.error) throw new Error(insert.error.code)
    const creado = await db.from('pedidos_online').select('*').eq('id', referencia).single()
    if (creado.error) throw new Error(creado.error.code)
    pedido = creado.data
  }
  if (pedido.huella !== huella || pedido.estado !== 'pendiente') {
    return res.status(409).json({ error: 'Este intento ya corresponde a otro pedido o fue procesado.' })
  }
  if (pedido.checkout_url) return res.json({ checkoutUrl: pedido.checkout_url })

  const retorno = new URL('/', sitio())
  retorno.searchParams.set('pedido', referencia)
  const orden = await mercadoPago('', {
    idempotencia: referencia,
    body: {
      type: 'online', processing_mode: 'manual', expiration_time: 'P1D',
      total_amount: dinero(pedido.total_centavos), external_reference: referencia,
      payer: { email: pedido.cliente.email },
      items: pedido.items.map((i) => ({
        title: [i.nombre, i.presentacion].filter(Boolean).join(' · '),
        quantity: i.cantidad, unit_price: dinero(i.precioCentavos),
      })),
      config: { online: {
        auto_return: 'all', success_url: retorno.href, failure_url: retorno.href, pending_url: retorno.href,
      } },
    },
  })
  const url = new URL(orden.checkout_url)
  if (url.origin !== 'https://www.mercadopago.com.ar' || orden.currency !== 'ARS' || !esOrdenMP(orden.id)) {
    throw new Error('Respuesta inesperada de Mercado Pago')
  }
  const update = await db.from('pedidos_online').update({ mp_id: orden.id, checkout_url: url.href }).eq('id', referencia)
  if (update.error) throw new Error(update.error.code)
  return res.status(201).json({ checkoutUrl: url.href })
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'GET' && !req.query.pedido) {
    return res.json({
      habilitado: checkoutHabilitado(),
      productoPruebaHabilitado: pagosConfigurados() && productoPruebaHabilitado(),
    })
  }
  if (!pagosConfigurados() || (req.method === 'POST' && !puedeProcesarPedido(req.body?.items))) {
    return res.status(503).json({ error: 'El pago online todavía no está disponible.' })
  }
  try {
    const db = basePedidos()
    if (req.method === 'POST') return await iniciar(req, res, db)
    if (req.method === 'GET' && esReferencia(req.query.pedido)) {
      const { data, error } = await db.from('pedidos_online')
        .select('estado,total_centavos,comprobante_email_en')
        .eq('id', req.query.pedido).maybeSingle()
      if (error) throw new Error(error.code)
      if (!data) return res.status(404).json({ error: 'No encontramos ese pedido.' })
      return res.json({
        estado: data.estado,
        total: data.total_centavos / 100,
        comprobanteEnviado: Boolean(data.comprobante_email_en),
      })
    }
    return res.status(400).json({ error: 'Solicitud inválida.' })
  } catch (error) {
    console.error('[checkout]', error.message)
    return res.status(502).json({ error: 'No pudimos comunicarnos con el servicio de pagos. Volvé a intentar.' })
  }
}
