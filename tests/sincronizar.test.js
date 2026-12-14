import test from 'node:test'
import assert from 'node:assert/strict'
import { sincronizar } from '../scripts/sincronizar-precios.mjs'
import { preciosCatalogo } from '../src/data/preciosCatalogo.js'

test('solo actualiza los precios de prueba y no sobrescribe cambios posteriores', async () => {
  const filas = [...preciosCatalogo.keys()].map(slug => ({ slug, precio: 1500 }))
  const db = { from(tabla) {
    assert.equal(tabla, 'tienda_precios')
    return {
      select: () => ({ in: () => ({ data: filas }) }),
      update: cambios => ({ eq: (campo, valor) => ({ in: (columna, slugs) => ({ select() {
        assert.equal(campo, 'precio')
        assert.equal(valor, 1500)
        assert.equal(columna, 'slug')
        assert.deepEqual(Object.keys(cambios), ['precio'])
        const data = filas.filter(f => slugs.includes(f.slug) && f.precio === valor)
        for (const fila of data) fila.precio = cambios.precio
        return { data }
      } }) }) }),
    }
  } }
  assert.equal(await sincronizar(db), 39)
  filas[38].precio = 2001
  await assert.rejects(sincronizar(db, true), /inesperado/)
  assert.equal(filas[0].precio, 1500)
  filas[38].precio = 1500
  assert.equal(await sincronizar(db, true), 39)
  assert.equal(await sincronizar(db, true), 0)
})
