import { preciosCatalogo } from '../src/data/preciosCatalogo.js'
import { verificarPreciosCatalogo } from '../server/precios.js'
import { dependencias } from '../server/config.js'

// GET /api/precios → { "slug": 1234.5, ... } (solo precios activos; son públicos)
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  try {
    const { repo, config } = dependencias()
    const filas = await repo.preciosActivos()
    if (config.produccion) verificarPreciosCatalogo(filas)
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300')
    res.status(200).json(Object.fromEntries(filas.map((p) => [p.slug, Number(p.precio)])))
  } catch (e) {
    console.error('[precios]', e)
    if (process.env.VERCEL_ENV === 'production') {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('X-Precios-Origen', 'catalogo')
      return res.status(200).json(Object.fromEntries(preciosCatalogo))
    }
    res.status(500).json({ error: 'No se pudieron cargar los precios.' })
  }
}
