import test from 'node:test'
import assert from 'node:assert/strict'
import checkout from '../api/checkout.js'

test('GET checkout solo informa disponibilidad y no inicia una compra', async t => {
  const valores = {
    MP_ACCESS_TOKEN: 'test', MP_WEBHOOK_SECRET: 'test', SUPABASE_URL: 'https://db.test',
    SUPABASE_SERVICE_ROLE_KEY: 'test', SITIO_URL: 'https://tienda.test',
    MP_COLLECTOR_ID: '123', TIENDA_COBROS_HABILITADOS: '1',
  }
  for (const [k, valor] of Object.entries(valores)) {
    const anterior = process.env[k]
    t.after(() => { if (anterior === undefined) delete process.env[k]; else process.env[k] = anterior })
    process.env[k] = valor
  }
  const res = {
    setHeader(k, v) { assert.equal(k, 'Cache-Control'); assert.equal(v, 'no-store') },
    status(codigo) { assert.equal(codigo, 200); return this },
    json(datos) { return datos },
  }
  assert.deepEqual(await checkout({ method: 'GET' }, res), { habilitado: true })
  for (const k of Object.keys(valores)) {
    delete process.env[k]
    assert.deepEqual(await checkout({ method: 'GET' }, res), { habilitado: false })
    process.env[k] = valores[k]
  }
})
