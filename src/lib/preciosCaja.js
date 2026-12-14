import { pagosOnline } from './checkout'

import { preciosCatalogo } from '../data/preciosCatalogo'

// En producción mantenemos las consultas por WhatsApp si falla la lista online.
const preciosCaja = pagosOnline && import.meta.env.VITE_DEPLOY_ENV !== 'production'
  ? new Map() : new Map(preciosCatalogo)

export const precioCaja = (slug) => preciosCaja.get(slug) ?? null

export async function cargarPreciosCaja() {
  const r = await fetch('/api/precios')
  if (!r.ok) throw new Error('No se pudieron cargar los precios')
  const datos = await r.json()
  preciosCaja.clear()
  for (const [slug, precio] of Object.entries(datos)) {
    const valor = Number(precio)
    if (Number.isFinite(valor) && valor > 0) preciosCaja.set(slug, valor)
  }
  return preciosCaja.size
}

const moneda = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
export const pesos = (importe) => importe === null ? 'A consultar' : `$${moneda.format(importe)}`

export const subtotalCaja = (items) => items.some(i => i.deCaja && precioCaja(i.slug) === null) ? null : items.reduce(
  (total, item) => item.deCaja ? total + precioCaja(item.slug) * item.cantidad : total, 0,
)
