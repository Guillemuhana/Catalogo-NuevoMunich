// Precios por slug. Con pagos online se cargan desde el servidor (/api/precios);
// si no, cada unidad muestra $1 como valor provisorio.
const preciosCaja = new Map()

export const precioCaja = (slug) => preciosCaja.get(slug) ?? 1

export async function cargarPreciosCaja() {
  const r = await fetch('/api/precios')
  if (!r.ok) throw new Error('No se pudieron cargar los precios')
  const datos = await r.json()
  preciosCaja.clear()
  for (const [slug, precio] of Object.entries(datos)) preciosCaja.set(slug, Number(precio))
  return preciosCaja.size
}

const moneda = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
export const pesos = (importe) => `$${moneda.format(importe)}`

export const subtotalCaja = (items) => items.reduce(
  (total, item) => item.deCaja ? total + precioCaja(item.slug) * item.cantidad : total, 0,
)
