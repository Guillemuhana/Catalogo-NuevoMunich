import { crearCheckout } from '../server/pedidos.js'
import { config, dependencias } from '../server/config.js'
import { ErrorCarrito } from '../server/precios.js'

// POST /api/checkout  { intento_id, items: [{ slug, cantidad }], cliente }
export default async function handler(req, res) {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(200).json({ habilitado: config().cobrosHabilitados })
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' })
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
    res.status(200).json(await crearCheckout(body, dependencias()))
  } catch (e) {
    if (e instanceof ErrorCarrito) {
      if (e.diagnostico) console.error('[checkout]', e.diagnostico)
      return res.status(e.codigo).json({
        error: e.message,
        ...(process.env.VERCEL_ENV === 'preview' && e.diagnostico ? { diagnostico: e.diagnostico } : {}),
      })
    }
    console.error('[checkout]', e.name)
    res.status(500).json({ error: 'Error inesperado. Probá de nuevo.' })
  }
}
