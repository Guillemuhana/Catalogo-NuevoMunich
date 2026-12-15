import assert from 'node:assert/strict'
import test from 'node:test'
import { mercadoPago } from '../server/pedidos.js'

test('Mercado Pago errors include safe diagnostics but redact secrets and personal data', async () => {
  const originalFetch = globalThis.fetch
  const originalToken = process.env.MERCADO_PAGO_ACCESS_TOKEN
  process.env.MERCADO_PAGO_ACCESS_TOKEN = 'APP_USR-secret-token-value'
  globalThis.fetch = async () => new Response(JSON.stringify({
    error: 'forbidden',
    code: 'PA_UNAUTHORIZED_RESULT_FROM_POLICIES',
    message: 'Denied for user customer@example.com, Bearer APP_USR-secret-token-value',
    cause: [{
      code: 'PA_UNAUTHORIZED_RESULT_FROM_POLICIES',
      description: 'Access denied for customer@example.com using APP_USR-secret-token-value',
    }],
  }), { status: 403, headers: { 'Content-Type': 'application/json' } })

  try {
    await assert.rejects(
      mercadoPago('', { body: { type: 'online' }, idempotencia: 'test-reference' }),
      (error) => {
        assert.match(error.message, /Mercado Pago HTTP 403/)
        assert.match(error.message, /PA_UNAUTHORIZED_RESULT_FROM_POLICIES/)
        assert.match(error.message, /\[redacted-email\]/)
        assert.doesNotMatch(error.message, /APP_USR-secret-token-value|customer@example\.com/)
        return true
      },
    )
  } finally {
    globalThis.fetch = originalFetch
    if (originalToken === undefined) delete process.env.MERCADO_PAGO_ACCESS_TOKEN
    else process.env.MERCADO_PAGO_ACCESS_TOKEN = originalToken
  }
})
