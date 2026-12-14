import { preciosCatalogo } from '../src/data/preciosCatalogo.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { productos } from '../src/data/seed.js'
import { presentacionesCaja } from '../src/data/presentacionesCaja.js'

test('la caja solo muestra los cinco pesos declarados, siempre aproximados', () => {
  assert.deepEqual(new Set(presentacionesCaja.keys()), new Set(productos.map(p => p.slug)))
  const pesos = [...presentacionesCaja.values()].filter(p => /\d+ k?g/.test(p))
  assert.equal(pesos.length, 5)
  assert.ok(pesos.every(p => p.endsWith('aprox.')))
  assert.equal(presentacionesCaja.get('salchichas-salchicha-tipo-frankfurt'), '3 unidades')
})

test('el catálogo sin cobros conserva los 39 precios y no muestra importes de prueba', () => {
  assert.deepEqual(new Set(preciosCatalogo.keys()), new Set(presentacionesCaja.keys()))
  assert.equal(preciosCatalogo.get('salchichas-salchicha-tipo-frankfurt'), 13000)
  assert.equal([...preciosCatalogo.values()].reduce((a, b) => a + b, 0), 885000)
})

test('si no hay conexión en producción, la lista pública conserva el precio de los 39 productos', async t => {
  const { default: handler } = await import('../api/precios.js')
  const prev = process.env.VERCEL_ENV
  const url = process.env.SUPABASE_URL
  t.after(() => {
    if (prev === undefined) delete process.env.VERCEL_ENV
    else process.env.VERCEL_ENV = prev
    if (url !== undefined) process.env.SUPABASE_URL = url
  })
  process.env.VERCEL_ENV = 'production'
  delete process.env.SUPABASE_URL
  t.mock.method(console, 'error', () => {})
  const respuesta = await handler({ method: 'GET' }, {
    setHeader() {}, status(code) { assert.equal(code, 200); return this }, json(obj) { return obj },
  })
  assert.deepEqual(respuesta, Object.fromEntries(preciosCatalogo))
  assert.equal(respuesta['feteados-lomo-horneado-y-ahumado-a-las-finas-hierbas'], 12000)
})
