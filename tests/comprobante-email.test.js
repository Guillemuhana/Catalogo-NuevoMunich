import assert from 'node:assert/strict'
import test from 'node:test'
import { enviarComprobantePagado, prepararComprobante } from '../server/comprobanteEmail.js'

function dbConPedido(pedido) {
  return {
    from() {
      const consulta = {
        select() { return consulta },
        eq() { return consulta },
        async maybeSingle() { return { data: pedido, error: null } },
      }
      return consulta
    },
  }
}

test('requires email configuration for paid orders but not for unpaid orders', async () => {
  const keys = ['RESEND_API_KEY', 'COMPROBANTE_EMAIL_DESDE']
  const anteriores = Object.fromEntries(keys.map((key) => [key, process.env[key]]))
  keys.forEach((key) => { delete process.env[key] })

  try {
    await assert.rejects(
      enviarComprobantePagado(dbConPedido({ estado: 'pagado', comprobante_email_en: null }), 'NM-TEST'),
      /Falta configurar el envío de comprobantes/,
    )
    assert.equal(
      await enviarComprobantePagado(dbConPedido({ estado: 'pendiente', comprobante_email_en: null }), 'NM-TEST'),
      true,
    )
  } finally {
    for (const key of keys) {
      if (anteriores[key] === undefined) delete process.env[key]
      else process.env[key] = anteriores[key]
    }
  }
})

test('prepares a branded receipt with item, delivery, and the non-fiscal notice', () => {
  const comprobante = prepararComprobante({
    id: 'NM-TEST',
    cliente: {
      nombre: 'Cliente de prueba',
      entrega: 'Delivery',
      direccion: 'Calle 123',
      localidad: 'Córdoba',
      codigoPostal: '5000',
      plazo: '72 horas',
    },
    items: [{
      slug: 'feteados-bondiola',
      nombre: 'Bondiola',
      presentacion: '100 g aprox.',
      cantidad: 2,
      precioCentavos: 100000,
    }],
    total_centavos: 200000,
    mp_id: '1234567890',
    mp_actualizado_en: '2025-01-01T10:00:00.000Z',
  }, 'https://www.tienda-nuevomunich.com')

  assert.match(comprobante.subject, /Nuevo Munich/)
  assert.match(comprobante.html, /Bondiola/)
  assert.match(comprobante.html, /Envío gratis/)
  assert.match(comprobante.text, /Comprobante de compra sin validez fiscal/)
  assert.doesNotMatch(comprobante.html, /Supabase/i)
})
