import assert from 'node:assert/strict'
import test from 'node:test'
import { MINIMO_COMPRA, esCarritoProductoPrueba, precioCaja } from '../src/lib/preciosCaja.js'
import { PRODUCTO_PRUEBA_PAGO } from '../src/data/venta.js'
import {
  checkoutHabilitado, compraHabilitada, lineaPedidoProductoPrueba, puedeProcesarPedido,
} from '../server/pedidos.js'

const envKeys = [
  'MERCADO_PAGO_ACCESS_TOKEN',
  'MERCADO_PAGO_WEBHOOK_SECRET',
  'MP_ACCESS_TOKEN',
  'MP_WEBHOOK_SECRET',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_URL',
  'VITE_SUPABASE_URL',
  'TIENDA_URL',
  'SITIO_URL',
  'TIENDA_COBROS_HABILITADOS',
  'VITE_PAGOS_ONLINE',
  'TIENDA_PRODUCTO_PRUEBA_HABILITADO',
]

function withEnv(values, run) {
  const previous = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]))
  for (const key of envKeys) delete process.env[key]
  Object.assign(process.env, values)
  try {
    run()
  } finally {
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    }
  }
}

const configuracionPagos = {
  MERCADO_PAGO_ACCESS_TOKEN: 'test-token',
  MERCADO_PAGO_WEBHOOK_SECRET: 'test-webhook-secret',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
  SUPABASE_URL: 'https://supabase.example',
  TIENDA_URL: 'https://shop.example',
  VITE_PAGOS_ONLINE: 'true',
  TIENDA_COBROS_HABILITADOS: 'false',
}

const carritoPrueba = [{
  slug: PRODUCTO_PRUEBA_PAGO.slug,
  presentacion: PRODUCTO_PRUEBA_PAGO.presentacion,
  cantidad: 1,
}]

const carritoNormal = [{ slug: 'feteados-bondiola', presentacion: '100 g aprox. · al vacío', cantidad: 1 }]

test('el modo de prueba habilita solo una unidad por $100, sin activar ventas normales', () => {
  withEnv({ ...configuracionPagos, TIENDA_PRODUCTO_PRUEBA_HABILITADO: 'true' }, () => {
    assert.equal(compraHabilitada(), false)
    assert.equal(checkoutHabilitado(), true)
    assert.equal(puedeProcesarPedido(carritoPrueba), true)
    assert.equal(puedeProcesarPedido(carritoNormal), false)
    assert.equal(precioCaja(PRODUCTO_PRUEBA_PAGO.slug, PRODUCTO_PRUEBA_PAGO.presentacion), 100)
    assert.equal(MINIMO_COMPRA, 50000)
    assert.deepEqual(lineaPedidoProductoPrueba(), {
      slug: 'producto-prueba-100',
      presentacion: 'Unidad de prueba',
      cantidad: 1,
      nombre: 'TEST - Producto de prueba ($100)',
      precioCentavos: 10000,
    })
  })
})

test('el modo de prueba rechaza cantidades, presentaciones y carritos mezclados', () => {
  withEnv({ ...configuracionPagos, TIENDA_PRODUCTO_PRUEBA_HABILITADO: 'true' }, () => {
    assert.equal(esCarritoProductoPrueba([...carritoPrueba, ...carritoNormal]), false)
    assert.equal(puedeProcesarPedido([{ ...carritoPrueba[0], cantidad: 2 }]), false)
    assert.equal(puedeProcesarPedido([{ ...carritoPrueba[0], presentacion: 'Otra' }]), false)
    assert.equal(puedeProcesarPedido([...carritoPrueba, ...carritoNormal]), false)
  })
})

test('sin la bandera temporal solo se procesa checkout general si ya estaba habilitado', () => {
  withEnv({ ...configuracionPagos, TIENDA_COBROS_HABILITADOS: 'true' }, () => {
    assert.equal(checkoutHabilitado(), true)
    assert.equal(puedeProcesarPedido(carritoNormal), true)
    assert.equal(puedeProcesarPedido(carritoPrueba), false)
  })
})

test('no habilita pagos de prueba si falta configuración de proveedor', () => {
  withEnv({ TIENDA_PRODUCTO_PRUEBA_HABILITADO: 'true' }, () => {
    assert.equal(checkoutHabilitado(), false)
    assert.equal(puedeProcesarPedido(carritoPrueba), false)
  })
})
