import { procesarNotificacion } from '../server/pedidos.js'
import { dependencias } from '../server/config.js'

// POST /api/mercado-pago-webhook  (configurar en Mercado Pago > Webhooks, evento "Order")
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  let body = req.body
  if (typeof body === 'string') { try { body = JSON.parse(body) } catch { body = {} } }
  const { status, cuerpo } = await procesarNotificacion({ query: req.query, headers: req.headers, body }, dependencias())
  res.status(status).json(cuerpo)
}
