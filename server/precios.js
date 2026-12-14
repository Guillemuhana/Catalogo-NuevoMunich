import { preciosCatalogo } from '../src/data/preciosCatalogo.js'

// Cotiza un carrito con los precios del servidor. Nunca usa importes que vengan del navegador.

export class ErrorCarrito extends Error {
  constructor(mensaje, codigo = 400) { super(mensaje); this.codigo = codigo }
}

const SLUG = /^[a-z0-9-]{1,80}$/

export function normalizarItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw new ErrorCarrito('El pedido está vacío.')
  if (items.length > 40) throw new ErrorCarrito('El pedido tiene demasiados productos.')
  const porSlug = new Map()
  for (const it of items) {
    const slug = String(it?.slug ?? '')
    const cantidad = Number(it?.cantidad)
    if (!SLUG.test(slug)) throw new ErrorCarrito('Producto inválido.')
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 50) throw new ErrorCarrito('Cantidad inválida.')
    porSlug.set(slug, (porSlug.get(slug) ?? 0) + cantidad)
  }
  for (const [slug, cantidad] of porSlug) if (cantidad > 50) throw new ErrorCarrito(`Cantidad inválida para ${slug}.`)
  return [...porSlug].map(([slug, cantidad]) => ({ slug, cantidad }))
}

// precios: filas de tienda_precios; nombres: Map slug -> nombre visible
export function cotizar(items, precios, nombres = new Map()) {
  const tabla = new Map(precios.filter((p) => p.activo !== false).map((p) => [p.slug, p]))
  const faltan = items.filter((i) => !tabla.has(i.slug)).map((i) => i.slug)
  if (faltan.length) throw new ErrorCarrito(`Sin precio cargado: ${faltan.join(', ')}`, 409)

  let centavos = 0
  const lineas = items.map((i) => {
    const p = tabla.get(i.slug)
    const unit = Math.round(Number(p.precio) * 100)
    if (!Number.isFinite(unit) || unit <= 0) throw new ErrorCarrito(`Precio inválido: ${i.slug}`, 409)
    centavos += unit * i.cantidad
    return {
      slug: i.slug,
      nombre: (nombres.get(i.slug) || i.slug).slice(0, 120),
      cantidad: i.cantidad,
      precio_unitario: (unit / 100).toFixed(2),
      alicuota_iva: p.alicuota_iva ?? null,
    }
  })
  return { lineas, total: (centavos / 100).toFixed(2) }
}

export function verificarPreciosCatalogo(filas) {
  for (const { slug, precio } of filas) {
    if (!preciosCatalogo.has(slug) || preciosCatalogo.get(slug) !== Number(precio)) {
      throw new ErrorCarrito('El precio cambió. Consultanos por WhatsApp antes de pagar.', 409)
    }
  }
}
