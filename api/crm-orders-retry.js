import { timingSafeEqual } from 'node:crypto'
import { basePedidos } from '../server/pedidos.js'
import { procesarEventosCRM } from '../server/crmOrders.js'

function cronAutorizado(req) {
  const esperado = process.env.CRON_SECRET
  const recibido = req.headers.authorization
  if (!esperado || typeof recibido !== 'string') return false
  const valor = Buffer.from(recibido)
  const secreto = Buffer.from(`Bearer ${esperado}`)
  return valor.length === secreto.length && timingSafeEqual(valor, secreto)
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'GET') return res.status(405).end()
  if (!cronAutorizado(req)) return res.status(401).end()

  try {
    const resultado = await procesarEventosCRM(basePedidos())
    return res.status(200).json(resultado)
  } catch (error) {
    console.error('[crm-orders-retry]', error.message)
    return res.status(503).json({ error: 'No se pudieron procesar los reintentos.' })
  }
}
