import { preciosCatalogo } from '../data/preciosCatalogo'

// El catálogo conserva sus importes aunque la consulta falle o llegue incompleta.
const preciosCaja = new Map(preciosCatalogo)

export const precioCaja = (slug) => preciosCaja.get(slug) ?? null

export async function cargarPreciosCaja() {
  const r = await fetch('/api/precios')
  if (!r.ok) throw new Error('No se pudieron cargar los precios')
  const datos = await r.json()
  const prueba = import.meta.env.VITE_DEPLOY_ENV === 'preview'
  for (const [slug, precio] of Object.entries(datos)) {
    const valor = Number(precio)
    if (Number.isFinite(valor) && valor > 0 && (prueba || preciosCatalogo.get(slug) === valor)) {
      preciosCaja.set(slug, valor)
    }
  }
  return preciosCaja.size
}

const moneda = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
export const pesos = (importe) => importe === null ? 'A consultar' : `$${moneda.format(importe)}`

export const subtotalCaja = (items) => items.some(i => i.deCaja && precioCaja(i.slug) === null) ? null : items.reduce(
  (total, item) => item.deCaja ? total + precioCaja(item.slug) * item.cantidad : total, 0,
)
