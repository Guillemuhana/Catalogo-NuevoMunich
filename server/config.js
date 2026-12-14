import { productos } from '../src/data/seed.js'
import { crearRepoSupabase } from './repo.js'
import { crearClienteMP } from './mercadoPago.js'
import { avisarChatbot } from './avisoChatbot.js'
import { enviarComprobante } from './comprobanteEmail.js'

const env = process.env

export const nombres = new Map(productos.map((p) => [p.slug, p.nombre]))

export function config() {
  return {
    cobrosHabilitados: env.TIENDA_COBROS_HABILITADOS === '1',
    sitioUrl: env.SITIO_URL || 'http://localhost:5173',
    webhookUrl: env.MP_WEBHOOK_URL || '',
    webhookSecreto: env.MP_WEBHOOK_SECRET || '',
    collectorId: env.MP_COLLECTOR_ID || '',
    descriptor: env.MP_STATEMENT_DESCRIPTOR || '',
  }
}

let cache
export function dependencias() {
  cache ??= {
    repo: crearRepoSupabase({ url: env.SUPABASE_URL, serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY }),
    mp: crearClienteMP({ accessToken: env.MP_ACCESS_TOKEN }),
    avisar: (p) => avisarChatbot(p, { url: env.N8N_PEDIDOS_WEBHOOK_URL, secreto: env.N8N_PEDIDOS_SECRETO }),
    enviarMail: (p) => enviarComprobante(p, { apiKey: env.RESEND_API_KEY, remitente: env.EMAIL_REMITENTE }),
  }
  return { ...cache, config: config(), nombres }
}
