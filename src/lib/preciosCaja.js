// Precios por slug. Mientras llega la lista, cada unidad cuesta $1.
const preciosCaja = new Map()

export const precioCaja = (slug) => preciosCaja.get(slug) ?? 1

const moneda = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
export const pesos = (importe) => `$${moneda.format(importe)}`

export const subtotalCaja = (items) => items.reduce(
  (total, item) => item.deCaja ? total + precioCaja(item.slug) * item.cantidad : total, 0,
)
