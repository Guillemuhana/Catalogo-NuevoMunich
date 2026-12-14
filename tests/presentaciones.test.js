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
