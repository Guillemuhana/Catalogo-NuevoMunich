import { plazosEntrega, precios, PRODUCTO_PRUEBA_PAGO } from '../data/venta.js'

export const MINIMO_COMPRA = 50000

export function esCarritoProductoPrueba(items) {
  return Array.isArray(items) && items.length === 1 &&
    items[0]?.slug === PRODUCTO_PRUEBA_PAGO.slug &&
    items[0]?.presentacion === PRODUCTO_PRUEBA_PAGO.presentacion &&
    items[0]?.cantidad === 1
}

// Los productos sin precio publicado se cotizan por WhatsApp.
export function precioCaja(slug, presentacion = '') {
  const variantes = Object.hasOwn(precios, slug) ? precios[slug] : null
  if (!variantes || !Object.hasOwn(variantes, presentacion)) return null
  const precio = variantes[presentacion]
  return Number.isSafeInteger(Math.round(precio * 100)) && precio > 0 ? precio : null
}

export const normalizarCP = (cp) => cp.trim().toUpperCase()
export const plazoEntrega = (cp) => {
  const codigo = normalizarCP(cp)
  const base = codigo.length === 8 ? codigo.slice(1, 5) : codigo
  if (Object.hasOwn(plazosEntrega, codigo)) return plazosEntrega[codigo]
  return Object.hasOwn(plazosEntrega, base) ? plazosEntrega[base] : null
}

const moneda = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
export const pesos = (importe) => `$${moneda.format(importe)}`

export function subtotalCaja(items) {
  let total = 0
  for (const item of items) {
    const precio = precioCaja(item.slug, item.presentacion)
    if (precio === null) return null
    total += Math.round(precio * 100) * item.cantidad
  }
  return total / 100
}
