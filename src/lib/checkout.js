// Pagos online con Mercado Pago. El precio lo calcula el servidor; acá solo mandamos qué y cuánto.
export const pagosOnline = import.meta.env.VITE_PAGOS_ONLINE === '1'

const CLAVE = 'nm-intento-pago'

// Mismo carrito = mismo intento: un doble clic o recargar no crea un pedido nuevo.
function intentoPara(firma) {
  try {
    const guardado = JSON.parse(sessionStorage.getItem(CLAVE) || 'null')
    if (guardado?.firma === firma) return guardado.id
    const id = crypto.randomUUID()
    sessionStorage.setItem(CLAVE, JSON.stringify({ firma, id }))
    return id
  } catch { return crypto.randomUUID() }
}

export const olvidarIntento = () => { try { sessionStorage.removeItem(CLAVE) } catch { /* sin storage */ } }

export async function iniciarPago(items, cliente) {
  const lista = items.filter((i) => i.deCaja).map((i) => ({ slug: i.slug, cantidad: i.cantidad }))
  const datos = { nombre: cliente.nombre, email: cliente.email, telefono: cliente.telefono, entrega: cliente.entrega, direccion: cliente.entrega === 'Delivery' ? cliente.direccion : '', localidad: cliente.entrega === 'Delivery' ? cliente.localidad : '', horario: cliente.horario, comentario: cliente.comentario }
  if (cliente.tipo === 'Comercio') {
    datos.tipo = cliente.tipo
    datos.razonSocial = cliente.razonSocial
    datos.cuit = cliente.cuit
  }
  const intento_id = intentoPara(JSON.stringify([lista, datos]))
  const r = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ intento_id, items: lista, cliente: datos }),
  })
  const json = await r.json().catch(() => ({}))
  if (!r.ok || !json.checkout_url) throw new Error(json.error || 'No pudimos iniciar el pago.')
  return json
}

export async function consultarPedido(id) {
  const r = await fetch(`/api/estado-pedido?id=${encodeURIComponent(id)}`)
  const json = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(json.error || 'No pudimos consultar el pedido.')
  return json
}
