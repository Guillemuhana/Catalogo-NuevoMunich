import assert from 'node:assert/strict'
import test from 'node:test'
import { MINIMO_COMPRA, plazoEntrega, precioCaja, subtotalCaja } from '../src/lib/preciosCaja.js'

test('returns the configured price for each empresarial box option', () => {
  assert.equal(precioCaja('caja-empresarial-standard'), 40000)
  assert.equal(precioCaja('caja-empresarial-premium'), 60000)
  assert.equal(precioCaja('caja-empresarial-madera-feteados-bondiola'), 50000)
  assert.equal(precioCaja('caja-empresarial-madera-feteados-lomo-horneado-y-ahumado-a-las-finas-hierbas'), 50000)
})

test('keeps the existing minimum and includes box prices in checkout totals', () => {
  assert.equal(MINIMO_COMPRA, 50000)
  assert.equal(subtotalCaja([
    { slug: 'caja-empresarial-standard', cantidad: 1 },
    { slug: 'caja-empresarial-madera-feteados-bondiola', cantidad: 1 },
  ]), 90000)
})

test('enables only the confirmed Córdoba Capital and Punilla postal codes', () => {
  assert.equal(plazoEntrega('5000'), '72 horas')
  assert.equal(plazoEntrega('5022'), '72 horas')
  assert.equal(plazoEntrega('X5022ABC'), '72 horas')
  assert.equal(plazoEntrega('5023'), null)

  for (const cp of [
    '5105', '5145', '5151', '5152', '5153', '5155', '5158', '5162', '5164',
    '5166', '5168', '5172', '5174', '5176', '5178', '5182', '5184', '5225', '5282',
  ]) {
    assert.equal(plazoEntrega(cp), 'Hasta 15 días, según día de reparto')
  }
  assert.equal(plazoEntrega('5110'), null)
})
