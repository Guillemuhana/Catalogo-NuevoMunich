import { estadoPedido } from '../server/pedidos.js'
import { dependencias } from '../server/config.js'
import { ErrorCarrito } from '../server/precios.js'

// GET /api/estado-pedido?id=<uuid>
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  try {
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json(await estadoPedido(req.query.id, dependencias()))
  } catch (e) {
    if (e instanceof ErrorCarrito) return res.status(e.codigo).json({ error: e.message })
    console.error('[estado-pedido]', e)
    res.status(500).json({ error: 'Error inesperado.' })
  }
}
